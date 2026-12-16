import sql from 'mssql';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
const e=process.env;
if (e.SQL_DB!=='Coworking'||e.SQL_USER!=='coworking_local'||e.SQL_HOST!=='127.0.0.1'||!/^Ax9_[a-f0-9]{48}$/.test(e.SQL_PASSWORD||'')) throw Error('Instalador exclusivo para los valores locales de npm run preparar.');
async function wait(fn,label){
 for(let n=0;n<90;n++){
  try {return await fn()} catch(err){if(n===89)throw Error(label+' no disponible. Revise docker compose logs. '+(err.code||''));await delay(2000)}
 }
}
const config={server:e.SQL_HOST,user:'sa',password:e.MSSQL_SA_PASSWORD,port:Number(e.SQL_PORT),
 database:'master',options:{encrypt:true,trustServerCertificate:true},connectionTimeout:3500};
const files=['ddl/01-tablas.sql','ddl/02-indices.sql','ddl/03-registrar.sql','dml/04-inicial.sql'];
const batches=files.map(f=>readFileSync('../coworking-db/'+f,'utf8'));
const master=await wait(()=>new sql.ConnectionPool(config).connect(),'SQL Server');
try{
 await master.request().batch("IF DB_ID('Coworking') IS NULL CREATE DATABASE Coworking;");
 await master.request().batch("IF SUSER_ID('coworking_local') IS NULL CREATE LOGIN coworking_local WITH PASSWORD='"+e.SQL_PASSWORD+"';");
}finally{await master.close()}
console.log('Base local creada.');
const db=await new sql.ConnectionPool({...config,database:e.SQL_DB}).connect();
try{
 for(const batch of batches) await db.request().batch(batch);
 await db.request().batch(`IF USER_ID('coworking_local') IS NULL CREATE USER coworking_local FOR LOGIN coworking_local;
 GRANT SELECT, INSERT ON OBJECT::dbo.Usuario TO coworking_local;
 GRANT UPDATE ON OBJECT::dbo.Usuario (nombre,activo) TO coworking_local;
 GRANT SELECT, INSERT ON OBJECT::dbo.Sala TO coworking_local;
 GRANT UPDATE ON OBJECT::dbo.Sala (activa) TO coworking_local;
 GRANT SELECT ON OBJECT::dbo.Reserva TO coworking_local;
 GRANT UPDATE ON OBJECT::dbo.Reserva (cancelada) TO coworking_local;
 GRANT EXECUTE ON OBJECT::dbo.RegistrarReserva TO coworking_local;`);
}finally{await db.close()}
console.log('Esquema y permisos verificados. Esperando a Keycloak.');
await wait(async()=>{const r=await fetch(e.ISSUER+'/.well-known/openid-configuration');if(!r.ok)throw Error()},'Keycloak');
console.log('SQL y Keycloak disponibles. Ejecute npm start.');
