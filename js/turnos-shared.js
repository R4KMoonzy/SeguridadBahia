/* Utilidades compartidas para turnos/arrestos */
(function(){
  function nowLocalTime(){
    const d=new Date();
    return d.toLocaleTimeString('es-CR',{hour:'2-digit',minute:'2-digit',hour12:false});
  }
  function nowLocalDateTimeISO(){ return new Date().toISOString(); }
  function fmtDur(ms){
    if(ms==null || isNaN(ms) || ms<0) return '—';
    const totalMin = Math.floor(ms/60000);
    const h = Math.floor(totalMin/60);
    const m = totalMin%60;
    if(h<=0) return `${m} min`;
    return `${h} h ${m} min`;
  }
  function diffMs(startIso, endIso){
    const a=new Date(startIso).getTime();
    const b=new Date(endIso).getTime();
    if(isNaN(a)||isNaN(b)) return null;
    return b-a;
  }
  function getLocalDatetimeValue(date=new Date()){
    const pad=n=>String(n).padStart(2,'0');
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  function normalizeName(s){ return String(s||'').trim().replace(/\s+/g,' '); }
  function arrestCodeFromNumber(n){
    const year = new Date().getFullYear();
    return `REG-${year}-${String(n).padStart(4,'0')}`;
  }
  async function nextArrestNumber(){
    const all = await DB.getAll('arrestos');
    let max = 0;
    for(const a of all){
      const m = String(a.codigo||'').match(/(\d+)$/);
      if(m){ const v=parseInt(m[1],10); if(v>max) max=v; }
      if(a.numero && a.numero>max) max=a.numero;
    }
    return max+1;
  }
  function divisionSigla(div){
    if(!div) return 'FP';
    if(div.includes('Dirección General')) return 'DG';
    if(div.startsWith('GAO')) return 'GAO';
    if(div.startsWith('SVA')) return 'SVA';
    if(div.startsWith('UMT')) return 'UMT';
    if(div.startsWith('UEA')) return 'UEA';
    if(div.startsWith('DIAC')) return 'DIAC';
    return 'FP';
  }
  window.TurnoShared = { nowLocalTime, nowLocalDateTimeISO, fmtDur, diffMs, getLocalDatetimeValue, normalizeName, arrestCodeFromNumber, nextArrestNumber, divisionSigla };
})();
