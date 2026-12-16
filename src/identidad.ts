import {CanActivate,ExecutionContext,Injectable,UnauthorizedException,ForbiddenException,createParamDecorator} from '@nestjs/common';
import {createRemoteJWKSet,jwtVerify} from 'jose';
export type Actor={sub:string; admin:boolean; exp:number};
export const Yo=createParamDecorator((_:unknown,c:ExecutionContext):Actor=>c.switchToHttp().getRequest().actor);
@Injectable()
export class Identidad implements CanActivate {
 private readonly keys=createRemoteJWKSet(new URL(process.env.ISSUER+'/protocol/openid-connect/certs'));
 async canActivate(c:ExecutionContext){
  const req=c.switchToHttp().getRequest();
  const token=/^Bearer (\S+)$/i.exec(req.headers.authorization??'')?.[1];
  if(!token) throw new UnauthorizedException('Falta el token de acceso.');
  try {
   const {payload:p}=await jwtVerify(token,this.keys,{algorithms:['RS256'],issuer:process.env.ISSUER,
    audience:process.env.AUDIENCE,requiredClaims:['sub','exp','iat']});
   if(p.typ!=='Bearer'||!p.sub||p.sub.length>255||!['alfa','beta','admin','escritorio'].includes(String(p.azp))) throw Error();
   req.actor={sub:p.sub,admin:p.azp==='admin',exp:p.exp};
   return true;
  }catch{throw new UnauthorizedException('Token inválido o vencido.')}
 }
}
export function exigirAdmin(a:Actor){if(!a.admin)throw new ForbiddenException('Se requiere un administrador.')}
