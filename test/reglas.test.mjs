import {test} from 'node:test';
import assert from 'node:assert/strict';
import {intervalo,cruza,cabe,cancelar} from '../src/reglas.ts';
const t='2030-01-01T10:00:00Z', u='2030-01-01T11:00:00Z', hoy=Date.UTC(2026,0,1);
for(const [name,i,f,ok] of [
 ['UTC válido',t,u,true],['milisegundos',t,'2030-01-01T10:00:00.001Z',true],
 ['duración cero',t,t,false],['invertido',u,t,false],['pasado','2020-01-01T10:00:00Z',u,false],
 ['sin zona',t.slice(0,-1),u,false],['fecha inexistente','2029-02-29T10:00:00Z',u,false],
 ['texto libre','ayer',u,false]])test(name,()=>assert.equal(intervalo(i,f,hoy),ok));
for(const [name,c,d,ok] of [['igual',10,11,true],['antes',9,10,false],['después',11,12,false],
 ['parcial izquierda',9,10.5,true],['parcial derecha',10.5,12,true],['envuelve',9,12,true],
 ['contenido',10.1,10.9,true]])test(name,()=>assert.equal(cruza(10,11,c,d),ok));
test('comparación exhaustiva con conjuntos de minutos',()=>{
 let pares=0;
 for(let a=0;a<12;a++)for(let b=a+1;b<=12;b++)for(let c=0;c<12;c++)for(let d=c+1;d<=12;d++){
  const minutos=Array.from({length:b-a},(_,i)=>a+i);
  assert.equal(cruza(a,b,c,d),minutos.some(m=>m>=c&&m<d));pares++;
 }
 assert.equal(pares,6084);
});
test('capacidad',()=>assert.deepEqual([0,1,4,5,2.2].map(x=>cabe(x,4)),[false,true,true,false,false]));
test('propiedad y administrador',()=>assert.deepEqual([cancelar(true,false),cancelar(false,false),cancelar(false,true)],[true,false,true]));
