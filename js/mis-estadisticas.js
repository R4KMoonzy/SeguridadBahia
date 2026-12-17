/**
 * Mis estadísticas: personal / división / departamento.
 */
(async function () {
  try {
    if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
    const user = await Auth.requireAuth({ loginPage: '../index.html' });
    if (!user) return;

    const [turnos, arrestos] = await Promise.all([DB.getAll('turnos'), DB.getAll('arrestos')]);
    const esc = (s) => Auth.escapeHtml(s);
    const nowIso = new Date().toISOString();
    const durMs = (t) => {
      if (t.duracionMs) return Number(t.duracionMs) || 0;
      if (t.estado === 'activo' && t.inicio) return TurnoShared.diffMs(t.inicio, nowIso);
      if (t.inicio && t.fin) return TurnoShared.diffMs(t.inicio, t.fin);
      return 0;
    };
    const fmtMs = (ms) => TurnoShared.fmtDur(ms);

    // Personal
    const myTurnos = turnos.filter(t => t.funcionarioId === user.id);
    const myArrestos = arrestos.filter(a => a.oficialId === user.id);
    const myActive = myTurnos.find(t => t.estado === 'activo');
    const myServiceMs = myTurnos.reduce((s,t)=>s+durMs(t),0);
    const myFinalizados = myTurnos.filter(t=>t.estado==='finalizado');
    const myAvgMs = myFinalizados.length ? Math.round(myFinalizados.reduce((s,t)=>s+durMs(t),0) / myFinalizados.length) : 0;
    const myLastTurno = [...myTurnos].sort((a,b)=>(b.inicio||'').localeCompare(a.inicio||''))[0];
    const myLastArrest = [...myArrestos].sort((a,b)=>(b.fechaHora||b.createdAt||'').localeCompare(a.fechaHora||a.createdAt||''))[0];

    // División
    const myDivision = user.division || '';
    const divTurnos = turnos.filter(t => t.division === myDivision);
    const divArrestos = arrestos.filter(a => a.division === myDivision);
    const divActivos = divTurnos.filter(t => t.estado === 'activo');
    const divServiceMs = divTurnos.reduce((s,t)=>s+durMs(t),0);

    // Departamento (todo el sistema)
    const deptTurnos = turnos;
    const deptArrestos = arrestos;
    const deptActivos = turnos.filter(t => t.estado === 'activo');
    const deptServiceMs = turnos.reduce((s,t)=>s+durMs(t),0);

    const card = (label, value, meta, icon) => `
      <div class="stat-card">
        <div>
          <span class="stat-label">${esc(label)}</span>
          <span class="stat-value">${esc(String(value))}</span>
          <span class="stat-meta">${esc(meta)}</span>
        </div>
        <div class="stat-icon navy">${App.icon(icon)}</div>
      </div>`;

    const content = `
      <div class="page-header">
        <div>
          <h2>Mis estadísticas</h2>
          <p>Resumen de actividad separado por oficial, por tu división y por todo el departamento.</p>
        </div>
        <div class="page-header-actions">
          <span class="badge ${myActive ? 'badge-success' : 'badge-neutral'}">${myActive ? 'Actualmente en servicio' : 'Fuera de servicio'}</span>
        </div>
      </div>

      <div class="card mb-24">
        <div class="card-header">
          <div>
            <h3>Mis estadísticas (oficial)</h3>
            <p>Datos personales del oficial autenticado. Solo reflejan tu propia actividad.</p>
          </div>
          <span class="badge badge-navy">${esc(user.placa || 'Sin placa')}</span>
        </div>
        <div class="card-body">
          <div class="stats-grid" style="margin-bottom:0;">
            ${card('Mis arrestos registrados', myArrestos.length, 'Total de arrestos registrados por ti', 'arrest')}
            ${card('Mis turnos iniciados', myTurnos.length, 'Total de turnos que has iniciado', 'clock')}
            ${card('Mis turnos finalizados', myFinalizados.length, 'Turnos tuyos cerrados correctamente', 'history')}
            ${card('Tiempo total en servicio', fmtMs(myServiceMs), 'Suma de duración de tus turnos (incluye turno activo)', 'clock')}
          </div>
          <div class="grid-2 mt-24">
            <div class="mini-stat"><span class="mini-stat-label">Promedio de duración por turno finalizado</span><span class="mini-stat-value" style="font-size:22px;">${esc(fmtMs(myAvgMs))}</span></div>
            <div class="mini-stat"><span class="mini-stat-label">Estado actual</span><span class="mini-stat-value" style="font-size:20px;">${myActive ? 'En servicio' : 'Fuera de servicio'}</span></div>
            <div class="mini-stat"><span class="mini-stat-label">Último turno iniciado</span><span class="mini-stat-value" style="font-size:16px; line-height:1.5; font-weight:700;">${esc(myLastTurno ? Auth.fmtDateTime(myLastTurno.inicio) : 'Sin registros')}</span></div>
            <div class="mini-stat"><span class="mini-stat-label">Último arresto registrado</span><span class="mini-stat-value" style="font-size:16px; line-height:1.5; font-weight:700;">${esc(myLastArrest ? (Auth.fmtDateTime(myLastArrest.fechaHora || myLastArrest.createdAt) + ' · ' + (myLastArrest.codigo || '')) : 'Sin registros')}</span></div>
          </div>
        </div>
      </div>

      <div class="grid-2 mb-24">
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Estadísticas de mi división</h3>
              <p>${esc(App.fmtDivisionShort(myDivision) || 'Sin división asignada')} · Totales de la división a la que perteneces.</p>
            </div>
            <span class="badge badge-gold">${esc(TurnoShared.divisionSigla(myDivision))}</span>
          </div>
          <div class="card-body">
            <div class="mini-stats">
              <div class="mini-stat"><span class="mini-stat-label">Funcionarios en servicio (mi división)</span><span class="mini-stat-value">${divActivos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos iniciados (mi división)</span><span class="mini-stat-value">${divTurnos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos finalizados (mi división)</span><span class="mini-stat-value">${divTurnos.filter(t=>t.estado==='finalizado').length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Arrestos registrados (mi división)</span><span class="mini-stat-value">${divArrestos.length}</span></div>
              <div class="mini-stat" style="grid-column:1/-1;"><span class="mini-stat-label">Tiempo total en servicio acumulado (mi división)</span><span class="mini-stat-value" style="font-size:22px;">${esc(fmtMs(divServiceMs))}</span></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3>Estadísticas del departamento</h3>
              <p>Fuerza Pública (todo el sistema) · Totales generales del departamento.</p>
            </div>
            <span class="badge badge-navy">FP</span>
          </div>
          <div class="card-body">
            <div class="mini-stats">
              <div class="mini-stat"><span class="mini-stat-label">Funcionarios en servicio (departamento)</span><span class="mini-stat-value">${deptActivos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos iniciados (departamento)</span><span class="mini-stat-value">${deptTurnos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos finalizados (departamento)</span><span class="mini-stat-value">${deptTurnos.filter(t=>t.estado==='finalizado').length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Arrestos registrados (departamento)</span><span class="mini-stat-value">${deptArrestos.length}</span></div>
              <div class="mini-stat" style="grid-column:1/-1;"><span class="mini-stat-label">Tiempo total en servicio acumulado (departamento)</span><span class="mini-stat-value" style="font-size:22px;">${esc(fmtMs(deptServiceMs))}</span></div>
            </div>
          </div>
        </div>
      </div>

      <div class="info-box muted">
        <strong>Nota:</strong> "Mis estadísticas" muestra solo tu actividad. "Mi división" muestra los totales de ${esc(myDivision || 'tu división')}. "Departamento" muestra los totales generales de toda la Fuerza Pública en el sistema.
      </div>
    `;

    App.mountShell(user, { title: 'Mis estadísticas', subtitle: 'Estadísticas personales, por división y por departamento', content });
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
