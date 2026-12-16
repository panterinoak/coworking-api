import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import Redis from 'ioredis';
import sql from 'mssql';
const e=process.env,base='http://127.0.0.1:'+e.PORT,pruebas=[];
async function token(id){
 const r=await fetch(e.ISSUER+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({
 client_id:id,grant_type:'client_credentials',client_secret:e[id.toUpperCase()+'_SECRET']})});
 assert.equal(r.status,200,'Keycloak '+id);return (await r.json()).access_token;
}
const [a,b,admin]=await Promise.all(['alfa','beta','admin'].map(token));
async function call(t,method,path,status,body){
 const start=performance.now();
 const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},
 body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 const json=await r.json();
 pruebas.push({method,path,estado:r.status,ms:Math.round(performance.now()-start),id:r.headers.get('x-request-id')});
 if(status)assert.equal(r.status,status,method+' '+path+' '+JSON.stringify(json));
 return {status:r.status,json};
}
const uid=[];
for(const [t,nombre] of [[a,'Alfa'],[b,'Beta'],[admin,'Gestor']])uid.push((await call(t,'PUT','/usuarios/me',200,{nombre})).json.id);
await call(null,'GET','/salas',401);
await call(a,'GET','/usuarios',403);
await call(admin,'GET','/usuarios',200);
await call(a,'GET','/usuarios/me',200);
const sala=(await call(admin,'POST','/salas',201,{nombre:'Ensayo '+Date.now(),aforo:4})).json.id;
await call(a,'GET','/salas',200);
const redis=new Redis({host:'127.0.0.1',port:+e.REDIS_PORT,password:e.REDIS_PASSWORD,maxRetriesPerRequest:1});
try{assert.ok(JSON.parse(await redis.get('salas:v1')).some(s=>s.id===sala))}finally{redis.disconnect()}
const fecha=n=>new Date(inicioBase+3600000*n).toISOString(),inicioBase=Date.now()+86400000;
const x={salaId:sala,inicio:fecha(0),fin:fecha(1),personas:4};
const libres=async()=> (await call(a,'GET','/salas/libres?inicio='+x.inicio+'&fin='+x.fin,200)).json.some(s=>s.id===sala);
assert.ok(await libres());
await call(a,'POST','/reservas',400,{...x,personas:5});
await call(a,'POST','/reservas',400,{...x,fin:x.inicio});
await call(a,'POST','/reservas',400,{...x,usuarioId:1});
const stop=new AbortController();
const stream=await fetch(base+'/eventos',{headers:{Authorization:'Bearer '+a},signal:AbortSignal.any([stop.signal,AbortSignal.timeout(18000)])});
assert.equal(stream.status,200);
const lectura=(async()=>{let message='';for await(const chunk of stream.body){
 message+=Buffer.from(chunk).toString();if(message.includes('"alta"'))return true;
}return false})();
const results=await Promise.all([a,b].map(t=>call(t,'POST','/reservas',0,x)));
assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
assert.equal(await lectura,true);stop.abort();
const i=results[0].status===201?0:1, id=results[i].json.id;
assert.equal(await libres(),false);
await call([a,b][1-i],'DELETE','/reservas/'+id,404);
await call(a,'POST','/reservas',409,{...x,inicio:fecha(0.5),fin:fecha(1.5)});
const adyacente=await call(a,'POST','/reservas',201,{...x,inicio:x.fin,fin:fecha(2)});
await call(a,'GET','/reservas',200);
await call([a,b][i],'DELETE','/reservas/'+id,200);
assert.ok(await libres());
await call(a,'DELETE','/reservas/'+adyacente.json.id,200);
await call(admin,'PATCH','/salas/'+sala,200,{activo:false});
await call(a,'POST','/reservas',404,x);
try{
 await call(admin,'PATCH','/usuarios/'+uid[1],200,{activo:false});
 await call(b,'GET','/salas',403);
}finally{await call(admin,'PATCH','/usuarios/'+uid[1],200,{activo:true})}
const db=await new sql.ConnectionPool({server:e.SQL_HOST,port:+e.SQL_PORT,user:e.SQL_USER,password:e.SQL_PASSWORD,
 database:e.SQL_DB,options:{encrypt:true,trustServerCertificate:true}}).connect();
try{
 const r=await db.request().input('s',sql.Int,sala).query('SELECT COUNT(*) n,COUNT(cancelada) c FROM dbo.Reserva WHERE salaId=@s');
 assert.equal(r.recordset[0].n,2);assert.equal(r.recordset[0].c,2);
}finally{await db.close()}
const informe={fecha:new Date().toISOString(),sala,concurrencia:results.map(r=>r.status),eventos:true,cache:true,filas:2,pruebas};
writeFileSync('local/evidencia.json',JSON.stringify(informe,null,2));
console.log('Integración correcta. Informe en local/evidencia.json',pruebas.length,'solicitudes registradas.');
