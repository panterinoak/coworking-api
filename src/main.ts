import 'reflect-metadata';
import {ArgumentsHost,Catch,ExceptionFilter,HttpException,Module,ValidationPipe} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {Request,Response,NextFunction} from 'express';
import {randomUUID} from 'node:crypto';
import {Agenda,Api} from './agenda';
import {Datos,Repositorio} from './datos';
import {Identidad} from './identidad';
@Module({providers:[Datos,Repositorio],exports:[Datos,Repositorio]})
class Infraestructura {}
@Module({imports:[Infraestructura],controllers:[Api],providers:[Agenda,Identidad]})
class Aplicacion {}
@Catch()
class Problemas implements ExceptionFilter{
 catch(e:any,h:ArgumentsHost){
  const r=h.switchToHttp().getResponse<Response>();
  const estados:Record<number,number>={51000:400,51003:403,51004:404,51005:503,51009:409,2627:409,2601:409};
  const status=e instanceof HttpException?e.getStatus():estados[e?.number]??500;
  const detalle=e instanceof HttpException?e.getResponse():undefined;
  const mensajes:Record<number,string>={400:'Datos o aforo inválidos',401:'Autenticación requerida',403:'Acceso denegado',404:'Recurso no disponible',409:'Conflicto de horario o nombre',503:'Intente de nuevo'};
  if(status===401)r.setHeader('WWW-Authenticate','Bearer');
  r.status(status).type('application/problem+json').json({type:'about:blank',status,
   title:mensajes[status]??'Error interno',detail:detalle?JSON.stringify(detalle):undefined,instance:'urn:uuid:'+r.locals.id});
 }
}
async function inicio(){
 for(const k of ['PORT','SQL_HOST','SQL_PORT','SQL_DB','SQL_USER','SQL_PASSWORD','REDIS_PASSWORD','REDIS_PORT','ISSUER','AUDIENCE'])
  if(!process.env[k])throw Error('Falta '+k);
 const app=await NestFactory.create(Aplicacion);
 app.use((req:Request,res:Response,next:NextFunction)=>{
  const t=Date.now();res.locals.id=randomUUID();res.setHeader('X-Request-Id',res.locals.id);
  res.setHeader('Cache-Control','no-store');
  res.on('finish',()=>console.log(JSON.stringify({id:res.locals.id,metodo:req.method,ruta:req.route?.path??'otra',estado:res.statusCode,ms:Date.now()-t})));
  next();
 });
 app.useGlobalPipes(new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true}));
 app.useGlobalFilters(new Problemas());app.enableShutdownHooks();
 await app.listen(Number(process.env.PORT),'127.0.0.1');
}
void inicio();
