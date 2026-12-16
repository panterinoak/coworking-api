import {chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {parseEnv} from 'node:util';
const password=()=> 'Ax9_'+randomBytes(24).toString('hex');
mkdirSync('local',{recursive:true,mode:0o700});
if(!existsSync('.env')){
 const data=readFileSync('.env.example','utf8').replace(/^(\w+)=\r?$/gm,(_,key)=>key+'='+password());
 writeFileSync('.env',data,{flag:'wx',mode:0o600});
}
const env=parseEnv(readFileSync('.env','utf8'));
for(const [k,v] of Object.entries(env)) if(!v) throw Error('Falta '+k+' en .env');
const audience={name:'destino',protocol:'openid-connect',protocolMapper:'oidc-audience-mapper',
 config:{'included.custom.audience':env.AUDIENCE,'access.token.claim':'true','id.token.claim':'false'}};
const accounts=['alfa','beta','admin'];
const clients=accounts.map(id=>({clientId:id,enabled:true,protocol:'openid-connect',publicClient:false,
 secret:'${'+id.toUpperCase()+'_SECRET}',serviceAccountsEnabled:true,standardFlowEnabled:false,
 directAccessGrantsEnabled:false,protocolMappers:[audience]}));
clients.push({clientId:'escritorio',publicClient:true,enabled:true,protocol:'openid-connect',standardFlowEnabled:true,
 directAccessGrantsEnabled:false,attributes:{'pkce.code.challenge.method':'S256'},
 redirectUris:['http://127.0.0.1:3219/callback'],protocolMappers:[audience]});
const realm={realm:'coworking',enabled:true,registrationAllowed:true,accessTokenLifespan:600,clients};
writeFileSync('local/realm.json',JSON.stringify(realm,null,2),{mode:0o644});
// La plantilla pública contiene referencias a variables, sin valores secretos.
if(process.platform!=='win32')chmodSync('local/realm.json',0o644);
console.log('Configuración local lista. No publique .env ni local/.');
