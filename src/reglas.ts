export function intervalo(inicio: string, fin: string, ahora=Date.now()) {
  const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
  function valido(s: string) {
    return utc.test(s) && Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString()===(s.includes('.')?s:s.slice(0,-1)+'.000Z');
  }
  return valido(inicio) && valido(fin) && Date.parse(inicio)>ahora && Date.parse(fin)>Date.parse(inicio);
}
export function cruza(a:number,b:number,c:number,d:number){return a<d && b>c}
export function cancelar(propio:boolean,admin:boolean){return propio || admin}
export function cabe(personas:number,aforo:number){return Number.isInteger(personas)&&personas>0&&personas<=aforo}
