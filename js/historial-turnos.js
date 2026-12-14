(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage:'../index.html' });
  if(!user) return;

  let turnos = await DB.getAll('turnos');

  function scoped(){
    if(Auth.canSeeAll(user)) return turnos;
    if(Auth.isJefeDivision(user)) return turnos.filter(t=>t.division===user.division);
    return turnos.filter(t=>t.funcionarioId===user.id || t.division===user.division);
  }

  const content = `
    <div class="page-header">
      <div>
        <h2>Historial de turnos</h2>
        <p>Registro completo de entradas y salidas de todos los oficiales.</p>
      </div>
    </div>

    <div class="stats-grid" style="margin-bottom:22px;">
      <div class="stat-card"><div><span class="stat-label">Turnos registrados</span><span class="stat-value" id="stTotal">0</span><span class="stat-meta">Total de registros</span></div><div class="stat-icon navy">${App.icon('history')}</div></div>
      <div class="stat-card"><div><span class="stat-label">En servicio</span><span class="stat-value" id="stActivos">0</span><span class="stat-meta">Turnos activos ahora</span></div><div class="stat-icon green">${App.icon('clock')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Horas acumuladas</span><span class="stat-value" id="stHoras" style="font-size:26px;">0 min</span><span class="stat-meta">Suma de turnos finalizados</span></div><div class="stat-icon gold">${App.icon('report')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Promedio por turno</span><span class="stat-value" id="stProm" style="font-size:26px;">0 min</span><span class="stat-meta">Duración promedio</span></div><div class="stat-icon navy">${App.icon('clock')}</div></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h3>Registros de turno</h3><p>Historial de entradas y salidas.</p></div>
        <div class="small muted" id="countLabel"></div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search"><label for="q">Buscar</label><input type="search" id="q" placeholder="Funcionario o placa"></div>
            <div class="filter-group"><label for="fDivision">División</label><select id="fDivision"><option value="">Todas las divisiones</option>${Auth.DIVISIONS.map(d=>`<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(d)}</option>`).join('')}</select></div>
            <div class="filter-group"><label for="fFecha">Fecha</label><input type="date" id="fFecha"></div>
            <div class="filter-group"><label for="fEstado">Estado</label><select id="fEstado"><option value="">Todos los estados</option><option value="activo">En servicio</option><option value="finalizado">Fuera de servicio</option></select></div>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Funcionario</th><th>División</th><th>Inicio</th><th>Finalización</th><th>Duración</th><th>Estado</th></tr></thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="empty" class="table-empty hidden"><p>No hay registros con los filtros aplicados.</p></div>
    </div>`;

  App.mountShell(user,{title:'Historial de turnos', subtitle:'Entradas y salidas registradas', content});
  const $ = (s)=>document.querySelector(s);
  if(!Auth.canSeeAll(user)){ $('#fDivision').value = user.division; $('#fDivision').disabled = true; }

  function getRows(){
    const term=$('#q').value.trim().toLowerCase();
    const div=$('#fDivision').value; const fecha=$('#fFecha').value; const estado=$('#fEstado').value;
    let rows=scoped();
    if(div) rows=rows.filter(t=>t.division===div);
    if(estado) rows=rows.filter(t=>t.estado===estado);
    if(fecha) rows=rows.filter(t=>(t.inicio||'').slice(0,10)===fecha);
    if(term) rows=rows.filter(t=>`${t.nombre||''} ${t.placa||''}`.toLowerCase().includes(term));
    rows.sort((a,b)=>(b.inicio||'').localeCompare(a.inicio||''));
    return rows;
  }

  function render(){
    const all=scoped();
    const rows=getRows();
    const finalizados = all.filter(t=>t.estado==='finalizado' && typeof t.duracionMs==='number');
    const totalMs = finalizados.reduce((s,t)=>s+(t.duracionMs||0),0);
    const avg = finalizados.length ? Math.round(totalMs/finalizados.length) : 0;
    $('#stTotal').textContent = all.length;
    $('#stActivos').textContent = all.filter(t=>t.estado==='activo').length;
    $('#stHoras').textContent = TurnoShared.fmtDur(totalMs);
    $('#stProm').textContent = TurnoShared.fmtDur(avg);
    $('#countLabel').textContent = `${rows.length} registro(s) visibles`;

    const tbody=$('#tbody');
    if(!rows.length){ tbody.innerHTML=''; $('#empty').classList.remove('hidden'); return; }
    $('#empty').classList.add('hidden');
    tbody.innerHTML = rows.map(t=>`
      <tr>
        <td><span class="cell-main">${Auth.escapeHtml(t.nombre||'—')}</span><span class="cell-sub">${Auth.escapeHtml(t.placa||'')} · ${Auth.escapeHtml(t.rango||'')}</span></td>
        <td><span class="badge badge-neutral">${Auth.escapeHtml(TurnoShared.divisionSigla(t.division))}</span> <span class="small muted">${Auth.escapeHtml(App.fmtDivisionShort(t.division))}</span></td>
        <td>${Auth.escapeHtml(Auth.fmtDateTime(t.inicio))}</td>
        <td>${t.fin ? Auth.escapeHtml(Auth.fmtDateTime(t.fin)) : '<span class="muted">—</span>'}</td>
        <td style="font-weight:600;color:var(--navy);">${Auth.escapeHtml(t.duracionTexto || (t.estado==='activo' ? TurnoShared.fmtDur(TurnoShared.diffMs(t.inicio,new Date().toISOString())) : TurnoShared.fmtDur(t.duracionMs)))}</td>
        <td>${t.estado==='activo' ? '<span class="badge badge-success">En servicio</span>' : '<span class="badge badge-neutral">Fuera de servicio</span>'}</td>
      </tr>`).join('');
  }

  ['q','fDivision','fFecha','fEstado'].forEach(id=>$('#'+id).addEventListener('input', render));
  $('#fDivision').addEventListener('change', render);
  $('#fEstado').addEventListener('change', render);
  render();
  setInterval(render, 30000);
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
