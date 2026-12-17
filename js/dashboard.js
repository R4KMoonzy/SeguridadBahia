/**
 * Panel general (operativo) - turnos + arrestos.
 */
(async function () {
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  let clockTimer = null;
  let refreshTimer = null;
  let mounted = false;

  async function load() {
    // Carga mínima para reducir lecturas en Firestore
    const [turnos, arrestos] = await Promise.all([
      DB.getAll('turnos'),
      DB.getAll('arrestos')
    ]);
    return { turnos, arrestos };
  }

  function esc(s){ return Auth.escapeHtml(s); }

  function buildContent(state) {
    const { turnos, arrestos } = state;
    const myActive = turnos.find(t => t.funcionarioId === user.id && t.estado === 'activo');
    const activos = turnos.filter(t => t.estado === 'activo').sort((a,b)=>(b.inicio||'').localeCompare(a.inicio||''));

    // Estadísticas por alcance
    const deptTurnos = turnos; // todo el departamento/sistema
    const deptActivos = activos;
    const deptTurnosIniciados = deptTurnos.length;
    const deptTurnosFinalizados = deptTurnos.filter(t => t.estado === 'finalizado').length;
    const deptArrestosRegistrados = arrestos.length;

    const myDivision = user.division || '';
    const divTurnos = myDivision ? turnos.filter(t => t.division === myDivision) : [];
    const divActivos = activos.filter(t => t.division === myDivision);
    const divArrestos = myDivision ? arrestos.filter(a => a.division === myDivision) : [];

    const myTurnos = turnos.filter(t => t.funcionarioId === user.id);
    const myArrestos = arrestos.filter(a => a.oficialId === user.id);
    const myServiceMs = myTurnos.reduce((sum, t) => {
      if (t.duracionMs) return sum + t.duracionMs;
      if (t.estado === 'activo' && t.inicio) return sum + TurnoShared.diffMs(t.inicio, new Date().toISOString());
      if (t.inicio && t.fin) return sum + TurnoShared.diffMs(t.inicio, t.fin);
      return sum;
    }, 0);

    const divCards = Auth.DIVISIONS.map(div => {
      const count = activos.filter(t => t.division === div).length;
      return { div, sigla: TurnoShared.divisionSigla(div), short: App.fmtDivisionShort(div), count };
    });

    return `
      <div class="page-header">
        <div>
          <h2>Panel general</h2>
          <p>Control operativo en tiempo real de turnos, servicio y arrestos.</p>
        </div>
        <div class="page-header-actions">
          <span class="badge badge-navy" id="liveClock" style="padding:8px 12px;">—</span>
        </div>
      </div>

      <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

      <div class="grid-2-1 mb-24">
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Estado de servicio</h3>
              <p>${myActive ? 'Tiene un turno activo. Puede finalizarlo cuando salga de servicio.' : 'Al iniciar un turno se registran automáticamente su identidad, placa, rango, división y hora exacta de entrada.'}</p>
            </div>
            <span class="badge ${myActive ? 'badge-success' : 'badge-neutral'}" id="turnoBadge">${myActive ? 'Turno en curso' : 'Sin turno activo'}</span>
          </div>
          <div class="card-body">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:20px; flex-wrap:wrap;">
              <div>
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px;">
                  <span style="width:12px; height:12px; border-radius:50%; background:${myActive ? '#2f7d5c' : '#9aa8b7'}; box-shadow:0 0 0 4px ${myActive ? '#edf7f2' : '#f3f5f7'};"></span>
                  <span style="font-size:22px; font-weight:700; color:var(--navy);">${myActive ? 'En servicio' : 'Fuera de servicio'}</span>
                </div>
                <div class="small muted" style="margin-bottom:14px; max-width:620px; line-height:1.7;">
                  ${myActive
                    ? `Turno iniciado el <strong style="color:var(--navy);">${esc(Auth.fmtDateTime(myActive.inicio))}</strong>. Duración actual: <strong style="color:var(--navy);" id="duracionActual">${esc(TurnoShared.fmtDur(TurnoShared.diffMs(myActive.inicio, new Date().toISOString())))}</strong>.`
                    : 'Solo puede existir <strong style="color:var(--navy);">un turno activo por cuenta</strong>. Al finalizar, se registrará la hora de salida y la duración.'}
                </div>
                <div class="detail-grid" style="max-width:720px;">
                  <div class="detail-item"><span class="detail-label">Funcionario</span><div class="detail-value">${esc(user.nombre || '—')}</div></div>
                  <div class="detail-item"><span class="detail-label">Placa</span><div class="detail-value">${esc(user.placa || '—')}</div></div>
                  <div class="detail-item"><span class="detail-label">Rango</span><div class="detail-value">${esc(user.rango || '—')}</div></div>
                  <div class="detail-item"><span class="detail-label">División</span><div class="detail-value">${esc(App.fmtDivisionShort(user.division) || '—')}</div></div>
                </div>
              </div>
              <div style="min-width:220px;">
                ${myActive
                  ? `<button class="btn btn-danger btn-block" id="btnTurno"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9 9h6v6H9z"/></svg><span>Finalizar turno</span></button>`
                  : `<button class="btn btn-primary btn-block" id="btnTurno"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/></svg><span>Iniciar turno</span></button>`}
                <p class="small muted" style="margin:10px 0 0; text-align:center;">${myActive ? 'Se registrará la hora de salida y duración.' : 'Se registrará la hora exacta de entrada.'}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h3>Credencial operativa</h3><p>Identidad del funcionario autenticado.</p></div>
          </div>
          <div class="card-body">
            <div style="display:flex; align-items:center; gap:14px; margin-bottom:16px; padding-bottom:16px; border-bottom:1px solid var(--line-light);">
              <div class="avatar" style="width:46px;height:46px;border-radius:12px;background:var(--navy-soft);color:var(--navy);display:flex;align-items:center;justify-content:center;font-weight:700;">${esc(App.initials(user.nombre))}</div>
              <div>
                <div style="font-weight:700; color:var(--navy);">${esc(user.nombre)}</div>
                <div class="small muted">${esc(user.cargo || user.rango || 'Funcionario')}</div>
              </div>
            </div>
            <div class="detail-block" style="padding-top:0;"><span class="detail-label">Placa</span><div class="detail-value">${esc(user.placa || '—')}</div></div>
            <div class="detail-block"><span class="detail-label">Rango</span><div class="detail-value">${esc(user.rango || '—')}</div></div>
            <div class="detail-block"><span class="detail-label">División</span><div class="detail-value">${esc(user.division || '—')}</div></div>
            <div class="detail-block" style="border-bottom:none; padding-bottom:0;"><span class="detail-label">Correo institucional</span><div class="detail-value">${esc(user.correo || 'No registrado')}</div></div>
          </div>
        </div>
      </div>

      <div class="section-block mb-16">
        <div class="section-head">
          <div>
            <h3 style="margin:0; font-size:16px; color:var(--navy);">Estadísticas del departamento (Fuerza Pública)</h3>
            <p class="small muted" style="margin:4px 0 0;">Totales generales de todo el departamento/sistema.</p>
          </div>
        </div>
      </div>
      <div class="stats-grid">
        <div class="stat-card"><div><span class="stat-label">Funcionarios en servicio (departamento)</span><span class="stat-value">${deptActivos.length}</span><span class="stat-meta">Turnos activos ahora en todo el departamento</span></div><div class="stat-icon green">${App.icon('users')}</div></div>
        <div class="stat-card"><div><span class="stat-label">Turnos iniciados (departamento)</span><span class="stat-value">${deptTurnosIniciados}</span><span class="stat-meta">Registros totales de turnos en todo el departamento</span></div><div class="stat-icon navy">${App.icon('clock')}</div></div>
        <div class="stat-card"><div><span class="stat-label">Turnos finalizados (departamento)</span><span class="stat-value">${deptTurnosFinalizados}</span><span class="stat-meta">Cierres de turno registrados en todo el departamento</span></div><div class="stat-icon gold">${App.icon('history')}</div></div>
        <div class="stat-card"><div><span class="stat-label">Arrestos registrados (departamento)</span><span class="stat-value">${deptArrestosRegistrados}</span><span class="stat-meta">Total de arrestos registrados en todo el departamento</span></div><div class="stat-icon red">${App.icon('arrest')}</div></div>
      </div>

      <div class="grid-2 mt-24">
        <div class="card">
          <div class="card-header">
            <div><h3>Estadísticas de mi división</h3><p>${esc(App.fmtDivisionShort(myDivision) || 'Sin división asignada')} · Resumen de tu unidad.</p></div>
            <span class="badge badge-navy">${esc(TurnoShared.divisionSigla(myDivision))}</span>
          </div>
          <div class="card-body">
            <div class="mini-stats">
              <div class="mini-stat"><span class="mini-stat-label">En servicio (mi división)</span><span class="mini-stat-value">${divActivos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos iniciados (mi división)</span><span class="mini-stat-value">${divTurnos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Turnos finalizados (mi división)</span><span class="mini-stat-value">${divTurnos.filter(t=>t.estado==='finalizado').length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Arrestos registrados (mi división)</span><span class="mini-stat-value">${divArrestos.length}</span></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h3>Mis estadísticas (oficial)</h3><p>Resumen personal de tu actividad operativa.</p></div>
            <a class="btn btn-ghost btn-sm" href="mis-estadisticas.html">Ver detalle</a>
          </div>
          <div class="card-body">
            <div class="mini-stats">
              <div class="mini-stat"><span class="mini-stat-label">Mis turnos iniciados</span><span class="mini-stat-value">${myTurnos.length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Mis turnos finalizados</span><span class="mini-stat-value">${myTurnos.filter(t=>t.estado==='finalizado').length}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Tiempo total en servicio</span><span class="mini-stat-value" style="font-size:20px;">${esc(TurnoShared.fmtDur(myServiceMs))}</span></div>
              <div class="mini-stat"><span class="mini-stat-label">Mis arrestos registrados</span><span class="mini-stat-value">${myArrestos.length}</span></div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-2 mt-24">
        <div class="card">
          <div class="card-header">
            <div><h3>Funcionarios en servicio (departamento)</h3><p>Personal con turno activo en tiempo real en todo el departamento.</p></div>
            <a class="btn btn-ghost btn-sm" href="turnos.html">Ver control de turnos</a>
          </div>
          <div class="card-body">
            ${activos.length ? `
              <ul class="record-list">
                ${activos.slice(0,8).map(t => `
                  <li class="record-item">
                    <span class="record-dot green"></span>
                    <div class="record-body">
                      <p class="record-title">${esc(t.nombre || '—')} <span class="muted" style="font-weight:500;">(${esc(t.placa||'')})</span></p>
                      <p class="record-meta">${esc(App.fmtDivisionShort(t.division))} · ${esc(t.rango||'')} · Inicio: ${esc(Auth.fmtDateTime(t.inicio))}</p>
                    </div>
                    <span class="badge badge-success">En servicio</span>
                  </li>`).join('')}
              </ul>
            ` : `
              <div class="empty-state" style="padding:28px 10px;">
                <div class="empty-icon">${App.icon('clock')}</div>
                <h3>Ningún funcionario en servicio</h3>
                <p>Los turnos activos aparecerán aquí en tiempo real.</p>
                <div style="margin-top:14px;"><a class="btn btn-outline btn-sm" href="turnos.html">Ver control de turnos</a></div>
              </div>
            `}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h3>Divisiones (departamento)</h3><p>Funcionarios en servicio por unidad en todo el departamento.</p></div>
            <a class="btn btn-ghost btn-sm" href="divisiones.html">Ver divisiones</a>
          </div>
          <div class="card-body">
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${divCards.map(d => `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border:1px solid var(--line-light); border-radius:8px; background:#fbfcfd;">
                  <div style="display:flex; align-items:center; gap:12px;">
                    <span class="badge badge-navy">${esc(d.sigla)}</span>
                    <div>
                      <div style="font-size:14px; font-weight:600; color:var(--navy);">${esc(d.short)}</div>
                      <div class="small muted">${esc(d.div)}</div>
                    </div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-weight:700; color:var(--navy); font-size:18px;">${d.count}</div>
                    <div class="small muted">en servicio</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function mountOrUpdate(state) {
    const content = buildContent(state);
    if (!mounted) {
      App.mountShell(user, { title: 'Panel general', subtitle: 'Estado operativo y resumen en tiempo real', content });
      mounted = true;
    } else {
      const main = document.getElementById('pageContent');
      if (main) main.innerHTML = content;
    }
    bind(state);
    tick();
  }

  async function startTurno(state) {
    const { turnos } = state;
    const existing = turnos.find(t => t.funcionarioId === user.id && t.estado === 'activo');
    if (existing) {
      App.showNotice('#pageAlert', 'error', 'Ya tiene un turno activo. Solo puede existir un turno activo por cuenta.');
      return;
    }
    const now = new Date().toISOString();
    await DB.add('turnos', {
      funcionarioId: user.id,
      nombre: user.nombre,
      placa: user.placa,
      rango: user.rango,
      division: user.division,
      inicio: now,
      fin: null,
      estado: 'activo',
      duracionMs: null,
      duracionTexto: null,
      createdAt: now
    });
    await Auth.logAction({ tipo:'turno', descripcion:`Turno iniciado: ${user.nombre} (${user.placa}).`, registroAfectado:user.placa, usuarioId:user.id, usuarioNombre:user.nombre });
    await refresh();
    App.showNotice('#pageAlert','success','Turno iniciado correctamente. Ahora está en servicio.');
  }

  async function endTurno(state) {
    const { turnos } = state;
    const t = turnos.find(x => x.funcionarioId === user.id && x.estado === 'activo');
    if (!t) {
      App.showNotice('#pageAlert','error','No tienes un turno activo propio para finalizar.');
      return;
    }
    // Seguridad: en dashboard solo el dueño puede finalizar su propio turno
    if (t.funcionarioId !== user.id && !Auth.hasAdminAccess(user)) {
      App.showNotice('#pageAlert','error','Solo el oficial que activó el turno o un alto mando puede finalizarlo.');
      return;
    }
    const fin = new Date().toISOString();
    const duracionMs = TurnoShared.diffMs(t.inicio, fin);
    await DB.update('turnos', t.id, { estado:'finalizado', fin, duracionMs, duracionTexto: TurnoShared.fmtDur(duracionMs), finalizadoPor:user.nombre, finalizadoPorId:user.id });
    await Auth.logAction({ tipo:'turno', descripcion:`Turno finalizado: ${user.nombre} (${user.placa}). Duración: ${TurnoShared.fmtDur(duracionMs)}.`, registroAfectado:user.placa, usuarioId:user.id, usuarioNombre:user.nombre });
    await refresh();
    App.showNotice('#pageAlert','success',`Turno finalizado correctamente. Duración: ${TurnoShared.fmtDur(duracionMs)}.`);
  }

  function bind(state) {
    const btn = document.getElementById('btnTurno');
    const myActive = state.turnos.find(t => t.funcionarioId === user.id && t.estado === 'activo');
    if (btn) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          if (myActive) await endTurno(state);
          else await startTurno(state);
        } catch (e) {
          console.error(e);
          App.showNotice('#pageAlert','error', e.message || 'No se pudo actualizar el turno.');
          btn.disabled = false;
        }
      });
    }
  }

  function tick(){
    const el = document.getElementById('liveClock');
    if (el) el.textContent = new Date().toLocaleString('es-CR',{dateStyle:'medium', timeStyle:'medium'});
  }

  async function refresh(){
    const state = await load();
    mountOrUpdate(state);
  }

  try {
    await refresh();
  } catch (err) {
    App.showBootError(err);
    return;
  }

  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(tick, 1000);

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(async () => {
    const btn = document.getElementById('btnTurno');
    if (btn && btn.disabled) return;
    try {
      const y = window.scrollY;
      await refresh();
      window.scrollTo(0, y);
    } catch (e) {
      console.warn('Auto-refresh falló:', e);
    }
  }, 15000);
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar este módulo</h2><p style="color:#5f6f82;">'+Auth.escapeHtml((err&&err.message)||String(err))+'</p><pre style="white-space:pre-wrap;color:#8f2f2f;background:#fff8f8;border:1px solid #f0d6d6;padding:12px;border-radius:8px;max-height:280px;overflow:auto;">'+Auth.escapeHtml(((err&&err.stack)||String(err)))+'</pre><div style="margin-top:14px;display:flex;gap:10px;"><button onclick="location.reload()" style="padding:10px 14px;border-radius:8px;border:1px solid #b58a2a;background:#b58a2a;color:#fff;cursor:pointer;font-weight:700;">Reintentar</button><a href="../index.html" style="padding:10px 14px;border-radius:8px;border:1px solid #dbe4ee;background:#fff;color:#0f2137;text-decoration:none;font-weight:700;">Volver al acceso</a></div></div></div>'; }
  }
})();
