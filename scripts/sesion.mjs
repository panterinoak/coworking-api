import {randomBytes,createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {writeFileSync} from 'node:fs';
const base=process.env.ISSUER+'/protocol/openid-connect/';
const verifier=randomBytes(48).toString('base64url'),state=randomBytes(24).toString('hex');
const params={client_id:'escritorio',redirect_uri:'http://127.0.0.1:3219/callback'};
const link=base+'auth?'+new URLSearchParams({...params,state,scope:'openid',response_type:'code',
 code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')});
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:3219');
 res.setHeader('Cache-Control','no-store');
 if(url.pathname!=='/callback'||url.searchParams.get('state')!==state||!url.searchParams.get('code')){
  res.writeHead(400).end('Solicitud no valida.');return;
 }
 try{
  const response=await fetch(base+'token',{method:'POST',body:new URLSearchParams({...params,
   grant_type:'authorization_code',code:url.searchParams.get('code'),code_verifier:verifier})});
  if(!response.ok)throw Error();
  const token=(await response.json()).access_token;
  writeFileSync('local/token.txt',token,{mode:0o600});
  res.end('Sesion lista. Regrese a REST Client.');console.log('Token temporal listo para request.http.');
 }catch{res.writeHead(502).end('Error en el intercambio. Repita el inicio de sesion.')}
 finally{server.close();clearTimeout(timeout)}
});
const timeout=setTimeout(()=>server.close(),180000);
server.listen(3219,'127.0.0.1',()=>console.log('Abra en su navegador antes de 3 minutos:\n'+link));
