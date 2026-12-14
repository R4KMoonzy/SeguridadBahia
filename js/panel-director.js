(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage:'../index.html' });
  if(!user) return;
  if(!(Auth.isDireccion(user) || Auth.isMinistro(user) || Auth.isJefeDivision(user))){
    window.location.href='dashboard.html';
    return;
  }

  const [funcionarios, turnos, arrestos] = await Promise.all([DB.getAll('funcionarios'), DB.getAll('turnos'), DB.getAll('arrestos')]);
  const scopeDiv = (Auth.isJefeDivision(user) && !Auth.canSeeAll(user)) ? user.division : null;

  const fAll = scopeDiv ? funcionarios.filter(f=>f.division===scopeDiv) : funcionarios;
  const tAll = scopeDiv ? turnos.filter(t=>t.division===scopeDiv) : turnos;
  const aAll = scopeDiv ? arrestos.filter(a=>a.division===scopeDiv) : arrestos;
  const activos = tAll.filter(t=>t.estado==='activo');
  const fin = tAll.filter(t=>t.estado==='finalizado');
  const totalMs = fin.reduce((s,t)=>s+(t.duracionMs||0),0);

  const divs = Auth.DIVISIONS.filter(d=> !scopeDiv || d===scopeDiv).map(d=>{
    const enServicio = turnos.filter(t=>t.estado==='activo' && t.division===d).length;
    const tDiv = turnos.filter(t=>t.division===d);
    const horas = tDiv.filter(t=>t.estado==='finalizado').reduce((s,t)=>s+(t.duracionMs||0),0);
    const arr = arrestos.filter(a=>a.division===d).length;
    return { d, sigla: TurnoShared.divisionSigla(d), enServicio, turnos: tDiv.length, horas, arr };
  });

  const recientes = aAll.slice().sort((a,b)=>(b.fechaHora||'').localeCompare(a.fechaHora||'')).slice(0,6);

  const content = `
    <div class="page-header">
      <div>
        <h2>Panel del director</h2>
        <p>${scopeDiv ? `Supervisión operativa de ${Auth.escapeHtml(App.fmtDivisionShort(scopeDiv))}.` : 'Supervisión general operativa de la Fuerza Pública.'}</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-outline" id="btnExport">Exportar reporte</button>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card"><div><span class="stat-label">Funcionarios en servicio</span><span class="stat-value">${activos.length}</span><span class="stat-meta">Turnos activos ahora</span></div><div class="stat-icon green">${App.icon('clock')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Turnos registrados</span><span class="stat-value">${tAll.length}</span><span class="stat-meta">${Auth.escapeHtml(TurnoShared.fmtDur(totalMs))} acumuladas</span></div><div class="stat-icon navy">${App.icon('history')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Arrestos registrados</span><span class="stat-value">${aAll.length}</span><span class="stat-meta">Registros centralizados</span></div><div class="stat-icon gold">${App.icon('arrest')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Divisiones activas</span><span class="stat-value">${divs.filter(x=>x.enServicio>0 || x.turnos>0 || x.arr>0).length}</span><span class="stat-meta">Con actividad registrada</span></div><div class="stat-icon navy">${App.icon('shield')}</div></div>
    </div>

    <div class="grid-2-1 mb-24">
      <div class="card">
        <div class="card-header"><div><h3>Registros por división</h3><p>Resumen operativo por unidad.</p></div></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>División</th><th>En servicio</th><th>Turnos</th><th>Horas</th><th>Arrestos</th></tr></thead>
            <tbody>
              ${divs.map(x=>`
                <tr>
                  <td><span class="cell-main">${Auth.escapeHtml(x.sigla)}</span><span class="cell-sub">${Auth.escapeHtml(x.d)}</span></td>
                  <td style="font-weight:700; color:var(--navy);">${x.enServicio}</td>
                  <td>${x.turnos}</td>
                  <td>${Auth.escapeHtml(TurnoShared.fmtDur(x.horas))}</td>
                  <td>${x.arr}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div><h3>Arrestos recientes</h3><p>Últimos registros.</p></div><a class="btn btn-ghost btn-sm" href="arrestos.html">Ver historial</a></div>
        <div class="card-body">
          ${recientes.length ? `<ul class="record-list">${recientes.map(a=>`
            <li class="record-item">
              <span class="record-dot navy"></span>
              <div class="record-body">
                <p class="record-title">${Auth.escapeHtml(a.codigo||'Registro')} — ${Auth.escapeHtml(a.persona||'')}</p>
                <p class="record-meta">${Auth.escapeHtml(a.motivo||'')} · ${Auth.escapeHtml(Auth.fmtDateTime(a.fechaHora))}</p>
              </div>
            </li>`).join('')}</ul>` : `<p class="muted small">No hay arrestos registrados.</p>`}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><div><h3>Funcionarios en servicio</h3><p>Personal con turno activo en tiempo real.</p></div></div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Funcionario</th><th>División</th><th>Inicio</th><th>Duración</th></tr></thead>
          <tbody>
            ${activos.length ? activos.sort((a,b)=>(b.inicio||'').localeCompare(a.inicio||'')).map(t=>`
              <tr>
                <td><span class="cell-main">${Auth.escapeHtml(t.nombre)}</span><span class="cell-sub">${Auth.escapeHtml(t.placa)} · ${Auth.escapeHtml(t.rango||'')}</span></td>
                <td>${Auth.escapeHtml(App.fmtDivisionShort(t.division))}</td>
                <td>${Auth.escapeHtml(Auth.fmtDateTime(t.inicio))}</td>
                <td style="font-weight:600;color:var(--navy);">${Auth.escapeHtml(TurnoShared.fmtDur(TurnoShared.diffMs(t.inicio, new Date().toISOString())))}</td>
              </tr>`).join('') : `<tr><td colspan="4"><div class="table-empty"><p>No hay funcionarios en servicio.</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;

  App.mountShell(user,{title:'Panel del director', subtitle:'Supervisión operativa', content});

  document.getElementById('btnExport').addEventListener('click', ()=>{
    const rows = divs.map(x=>[x.sigla, x.d, x.enServicio, x.turnos, TurnoShared.fmtDur(x.horas), x.arr]);
    const header = ['Sigla','Division','EnServicio','Turnos','Horas','Arrestos'];
    const esc = v => '"' + String(v??'').replace(/"/g,'""') + '"';
    const csv = [header.join(',')].concat(rows.map(r=>r.map(esc).join(','))).join('\n');
    const blob = new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'reporte_direccion_fuerza_publica.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
