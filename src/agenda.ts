import {BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Injectable,
 NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query, Sse, UseGuards} from '@nestjs/common';
import {interval,map,merge,takeUntil,timer} from 'rxjs';
import {Datos,Repositorio} from './datos';
import {Estado, Nombre, Periodo, Reserva, Sala} from './dto';
import {Actor,exigirAdmin,Identidad,Yo} from './identidad';
import {cancelar,intervalo} from './reglas';

@Injectable()
export class Agenda {
 constructor(readonly repo:Repositorio,readonly datos:Datos){}
 async activo(a:Actor){
  const user=await this.repo.perfil(a.sub);
  if(!user?.activo)throw new ForbiddenException('Registre o habilite su perfil.');
  return user;
 }
 async guardar(a:Actor,x:Nombre){
  const nombre=x.nombre.trim();
  if(nombre.length<2)throw new BadRequestException('Nombre incompleto.');
  const u=await this.repo.guardar(a.sub,nombre);
  if(!u.activo)throw new ForbiddenException('Perfil desactivado.');
  return u;
 }
 validar(x:Periodo){if(!intervalo(x.inicio,x.fin))throw new BadRequestException('Use UTC futuro con Z y un fin posterior al inicio.')}
 async estado(a:Actor,t:'Usuario'|'Sala',id:number,x:Estado){
  exigirAdmin(a);
  const yo=await this.activo(a);
  if(t==='Usuario'&&yo.id===id)throw new BadRequestException('No puede cambiar su propio estado.');
  const r=await this.repo.estado(t,id,x.activo);
  if(!r)throw new NotFoundException();
  if(t==='Sala'){await this.repo.invalidar();await this.datos.cambio(id,'estado')}
  return {...r,activo:x.activo};
 }
 async crearSala(a:Actor,x:Sala){
  exigirAdmin(a);await this.activo(a);
  if(x.nombre.trim().length<2)throw new BadRequestException();
  const r=await this.repo.nueva(x);
  await this.repo.invalidar();await this.datos.cambio(r.id,'sala');return r;
 }
 async reservar(a:Actor,x:Reserva){
  this.validar(x);
  const r=await this.repo.registrar(a.sub,x);
  await this.datos.cambio(r.salaId,'alta');return r;
 }
 async anular(a:Actor,id:number){
  const u=await this.activo(a), r=await this.repo.titular(id);
  if(!r||!cancelar(u.id===r.usuarioId,a.admin))throw new NotFoundException();
  const result=await this.repo.cancelar(id,u.id,a.admin);
  if(!result)throw new ConflictException('La reserva ya empezó o fue cancelada.');
  await this.datos.cambio(result.salaId,'baja');return result;
 }
}
@UseGuards(Identidad)
@Controller()
export class Api {
 constructor(private s:Agenda){}
 @Put('usuarios/me') guardar(@Yo() a:Actor,@Body() x:Nombre){return this.s.guardar(a,x)}
 @Get('usuarios/me') perfil(@Yo() a:Actor){return this.s.activo(a)}
 @Get('usuarios') async usuarios(@Yo() a:Actor){exigirAdmin(a);await this.s.activo(a);return this.s.repo.usuarios()}
 @Patch('usuarios/:id') usuario(@Yo() a:Actor,@Param('id',ParseIntPipe) id:number,@Body() x:Estado){return this.s.estado(a,'Usuario',id,x)}
 @Post('salas') sala(@Yo() a:Actor,@Body() x:Sala){return this.s.crearSala(a,x)}
 @Get('salas') async salas(@Yo() a:Actor){await this.s.activo(a);return this.s.repo.salas()}
 @Patch('salas/:id') cambiar(@Yo() a:Actor,@Param('id',ParseIntPipe) id:number,@Body() x:Estado){return this.s.estado(a,'Sala',id,x)}
 @Get('salas/libres') async libres(@Yo() a:Actor,@Query() x:Periodo){
  await this.s.activo(a);this.s.validar(x);return this.s.repo.libres(x.inicio,x.fin)
 }
 @Post('reservas') reservar(@Yo() a:Actor,@Body() x:Reserva){return this.s.reservar(a,x)}
 @Get('reservas') async historial(@Yo() a:Actor){return this.s.repo.historial((await this.s.activo(a)).id)}
 @Delete('reservas/:id') cancelar(@Yo() a:Actor,@Param('id',ParseIntPipe) id:number){return this.s.anular(a,id)}
 @Sse('eventos') async eventos(@Yo() a:Actor){
  await this.s.activo(a);
  return merge(this.s.datos.eventos,interval(15000).pipe(map(()=>({data:'ping'}))))
   .pipe(takeUntil(timer(Math.max(0,a.exp*1000-Date.now()))));
 }
}
