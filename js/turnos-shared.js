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
  const DELITOS = [
    'Abandono de la Escena de un Accidente',
    'Abandono de la Escena de un Crimen',
    'Acoso',
    'Agresión',
    'Agresión a un Oficial',
    'Agresión con Arma',
    'Allanamiento de Morada',
    'Alteración del Orden Público',
    'Amenazas con Arma de Fuego',
    'Amenazas Criminales',
    'Amenazas de Muerte',
    'Atropello Intencional',
    'Ayudar a un Prófugo',
    'Carreras Ilegales',
    'Coacción',
    'Conducción Criminal',
    'Conducción Temeraria',
    'Conspiración Criminal',
    'Corrupción de Funcionario Público',
    'Cultivo de Sustancias Ilícitas',
    'Daños a Vehículo',
    'Daños a la Propiedad',
    'Delito Informático',
    'Destrucción de Evidencia',
    'Disparo en Zona Pública',
    'Distribución de Sustancias Ilícitas',
    'Encubrimiento de un Delito',
    'Extorsión',
    'Fabricación de Sustancias Ilícitas',
    'Falsa Demanda',
    'Falsificación de Dinero',
    'Falsificación de Documentos',
    'Falsificación de Identidad',
    'Falso Testimonio',
    'Fraude',
    'Fraude Bancario',
    'Fuga de Prisión',
    'Homicidio',
    'Hurto Menor',
    'Incendio Provocado',
    'Intento de Allanamiento',
    'Intento de Atropello',
    'Intento de Homicidio',
    'Intento de Robo de Vehículo',
    'Interferencia con una Investigación',
    'Manipulación de Evidencia',
    'Obstrucción de la Justicia',
    'Pertenencia a Organización Criminal',
    'Perturbación del Orden Público',
    'Portación Ilegal de Armas',
    'Portación de Arma de Fuego Ilegal',
    'Posesión de Bienes Robados',
    'Posesión de Sustancias Controladas',
    'Posesión de Sustancias Ilícitas',
    'Privación Ilegítima de Libertad',
    'Resistencia al Arresto',
    'Robo Agravado',
    'Robo a Banco',
    'Robo a Comercio',
    'Robo a Institución Pública',
    'Robo a Mano Armada',
    'Robo de Propiedad Privada',
    'Robo de Vehículo',
    'Secuestro',
    'Secuestro de Vehículo',
    'Soborno a un Funcionario',
    'Suplantación de Identidad',
    'Terrorismo',
    'Toma de Rehenes',
    'Transporte de Sustancias Ilícitas',
    'Tráfico de Armas',
    'Tráfico de Municiones',
    'Tráfico de Sustancias Ilícitas',
    'Uso Ilegal de Arma de Fuego',
    'Uso Ilegal de Explosivos',
    'Uso de Documentos Falsos',
    'Uso de Identidad Falsa',
    'Vandalismo',
    'Venta Ilegal de Armas',
    'Venta de Sustancias Ilícitas'
  ];

  window.TurnoShared = { nowLocalTime, nowLocalDateTimeISO, fmtDur, diffMs, getLocalDatetimeValue, normalizeName, arrestCodeFromNumber, nextArrestNumber, divisionSigla, DELITOS };
})();
