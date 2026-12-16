import {Injectable,OnModuleDestroy,OnModuleInit,Logger} from '@nestjs/common';
import sql from 'mssql';
import Redis from 'ioredis';
import {Subject} from 'rxjs';
import {Reserva,Sala} from './dto';
export const conexiones={
 sql:()=>new sql.ConnectionPool({server:process.env.SQL_HOST!,port:Number(process.env.SQL_PORT),
 database:process.env.SQL_DB,user:process.env.SQL_USER,password:process.env.SQL_PASSWORD,
 options:{encrypt:true,trustServerCertificate:process.env.SQL_HOST==='127.0.0.1',useUTC:true}}),
 redis:()=>new Redis({host:'127.0.0.1',port:Number(process.env.REDIS_PORT),password:process.env.REDIS_PASSWORD,
 maxRetriesPerRequest:1,commandTimeout:1500,enableOfflineQueue:false})
};
@Injectable()
export class Datos implements OnModuleInit, OnModuleDestroy {
 readonly db=conexiones.sql();
 readonly cache=conexiones.redis();
 readonly sub=conexiones.redis();
 readonly eventos=new Subject<{data:string}>();
 async onModuleInit(){
  if(this.sub.status==='ready')await this.sub.subscribe('agenda');
  this.db.on('error',()=>Logger.error('Conexión SQL interrumpida'));
  for(const r of [this.cache,this.sub])r.on('error',()=>Logger.warn('Redis sin conexión'));
  this.sub.on('ready',()=>{void this.sub.subscribe('agenda').catch(()=>Logger.warn('Suscripción interrumpida'))});
  this.sub.on('message',(_,data)=>this.eventos.next({data}));
  await this.db.connect();
 }
 async cambio(salaId:number,accion:string){
  const msg=JSON.stringify({salaId,accion});
  try{await this.cache.publish('agenda',msg)}catch{this.eventos.next({data:msg})}
 }
 async onModuleDestroy(){this.cache.disconnect();this.sub.disconnect();this.eventos.complete();await this.db.close()}
}
@Injectable()
export class Repositorio{
 constructor(private datos:Datos){}
 private q(){return this.datos.db.request()}
 async perfil(sub:string){
  return (await this.q().input('s',sql.NVarChar(255),sub).query('SELECT id,nombre,activo FROM dbo.Usuario WHERE sujeto=@s')).recordset[0];
 }
 async guardar(sub:string,nombre:string){
  return (await this.q().input('s',sql.NVarChar(255),sub).input('n',sql.NVarChar(80),nombre)
  .query(`SET XACT_ABORT ON; BEGIN TRAN;
  IF EXISTS(SELECT 1 FROM dbo.Usuario WITH(UPDLOCK,HOLDLOCK) WHERE sujeto=@s)
    UPDATE dbo.Usuario SET nombre=@n WHERE sujeto=@s AND activo=1;
  ELSE INSERT dbo.Usuario(sujeto,nombre) VALUES(@s,@n);
  COMMIT; SELECT id,nombre,activo FROM dbo.Usuario WHERE sujeto=@s;`)).recordset[0];
 }
 async usuarios(){return (await this.q().query('SELECT id,nombre,activo FROM dbo.Usuario ORDER BY id')).recordset}
 async estado(tipo:'Sala'|'Usuario',id:number,activo:boolean){
  const query=tipo==='Sala'?'UPDATE dbo.Sala SET activa=@a OUTPUT inserted.id WHERE id=@id':
    'UPDATE dbo.Usuario SET activo=@a OUTPUT inserted.id WHERE id=@id';
  return (await this.q().input('id',sql.Int,id).input('a',sql.Bit,activo).query(query)).recordset[0];
 }
 async salas(){
  const dato=await this.datos.cache.get('salas:v1').catch(()=>null);
  if(dato)return JSON.parse(dato);
  const rows=(await this.q().query('SELECT id,nombre,aforo,activa FROM dbo.Sala ORDER BY id')).recordset;
  await this.datos.cache.set('salas:v1',JSON.stringify(rows),'EX',30).catch(()=>null);
  return rows;
 }
 async invalidar(){await this.datos.cache.del('salas:v1').catch(()=>null)}
 async nueva(x:Sala){
  return (await this.q().input('n',sql.NVarChar(80),x.nombre.trim()).input('a',sql.Int,x.aforo)
    .query('INSERT dbo.Sala(nombre,aforo) OUTPUT inserted.id,inserted.nombre,inserted.aforo VALUES(@n,@a)')).recordset[0];
 }
 async libres(inicio:string,fin:string){
  return (await this.q().input('i',sql.DateTime2(3),new Date(inicio)).input('f',sql.DateTime2(3),new Date(fin))
   .query(`SELECT id,nombre,aforo FROM dbo.Sala s WHERE activa=1 AND NOT EXISTS(
    SELECT 1 FROM dbo.Reserva r WHERE r.salaId=s.id AND r.cancelada IS NULL AND r.inicio<@f AND r.fin>@i) ORDER BY id`)).recordset;
 }
 async registrar(sub:string,x:Reserva){
  return (await this.q().input('sujeto',sql.NVarChar(255),sub).input('salaId',sql.Int,x.salaId)
   .input('inicio',sql.DateTime2(3),new Date(x.inicio)).input('fin',sql.DateTime2(3),new Date(x.fin))
   .input('personas',sql.Int,x.personas).execute('dbo.RegistrarReserva')).recordset[0];
 }
 async historial(uid:number){
  return (await this.q().input('uid',sql.Int,uid).query(`SELECT id,salaId,inicio,fin,personas,cancelada
    FROM dbo.Reserva WHERE usuarioId=@uid ORDER BY inicio DESC`)).recordset;
 }
 async titular(id:number){
  return (await this.q().input('id',sql.Int,id).query('SELECT usuarioId FROM dbo.Reserva WHERE id=@id')).recordset[0];
 }
 async cancelar(id:number,uid:number,admin:boolean){
  return (await this.q().input('id',sql.Int,id).input('uid',sql.Int,uid).input('admin',sql.Bit,admin)
    .query(`UPDATE dbo.Reserva SET cancelada=SYSUTCDATETIME() OUTPUT inserted.id,inserted.salaId,inserted.cancelada
      WHERE id=@id AND (usuarioId=@uid OR @admin=1) AND cancelada IS NULL AND inicio>SYSUTCDATETIME()`)).recordset[0];
 }
}
