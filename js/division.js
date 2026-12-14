/**
 * Página de división (plantilla reutilizable).
 * Usa window.__DIVISION__ = { nombre, short, descripcion, icon }
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  const DIV = window.__DIVISION__;
  if (!DIV) { document.body.innerHTML = '<p>Configuración de división faltante.</p>'; return; }

  const [funcionarios, novedades, sanciones, capacitaciones, movimientos] = await Promise.all([
    DB.getAll('funcionarios'),
    DB.getAll('novedades'),
    DB.getAll('sanciones'),
    DB.getAll('capacitaciones'),
    DB.getAll('movimientos')
  ]);

  const canSeeAll = Auth.canSeeAll(user);
  const isOwnDivision = user.division === DIV.nombre;
  const canManage = Auth.isMinistro(user) || isOwnDivision && (Auth.isJefeDivision(user) || Auth.isDireccion(user));

  // Access rule: Dirección/Ministro can view all. Jefe can view own. Officer can view own division.
  if (!canSeeAll && user.division !== DIV.nombre) {
    // No access to other divisions
    App.mountShell(user, { title: DIV.short, subtitle: DIV.nombre, content: `
      <div class="card"><div class="card-body">
        <div class="empty-state">
          <div class="empty-icon">${App.icon('shield')}</div>
          <h3>Acceso restringido</h3>
          <p>No tiene permisos para consultar esta división. Solo puede acceder a la división asignada.</p>
          <div style="margin-top:16px;"><a class="btn btn-primary" href="dashboard.html">Volver al panel</a></div>
        </div>
      </div></div>` });
    return;
  }

  const staff = funcionarios.filter(f => f.division === DIV.nombre).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'','es'));
  const news = novedades.filter(n => n.division === DIV.nombre).sort((a,b)=>(b.fechaHora||'').localeCompare(a.fechaHora||'')).slice(0,6);
  const sanc = sanciones.filter(s => s.division === DIV.nombre);
  const caps = capacitaciones.filter(c => c.division === DIV.nombre);
  const movs = movimientos.filter(m => m.divisionNueva === DIV.nombre || m.divisionAnterior === DIV.nombre || staff.some(f=>f.id===m.funcionarioId))
    .sort((a,b)=>(b.fechaHora||b.fecha||'').localeCompare(a.fechaHora||a.fecha||'')).slice(0,6);

  const activos = staff.filter(f => f.estadoCuenta === 'Activa').length;
  const pendientes = staff.filter(f => f.estadoActivacion === 'Pendiente').length;

  const content = `
    <div class="division-banner">
      <div>
        <span class="banner-label">Unidad institucional</span>
        <h2>${Auth.escapeHtml(DIV.short)}</h2>
        <p>${Auth.escapeHtml(DIV.descripcion)}</p>
      </div>
      <div class="banner-icon">${App.icon(DIV.icon || 'shield')}</div>
    </div>

    <div class="stats-grid">
      <div class="stat-card"><div><span class="stat-label">Personal</span><span class="stat-value">${staff.length}</span><span class="stat-meta">Funcionarios asignados</span></div><div class="stat-icon navy">${App.icon('users')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Activos</span><span class="stat-value">${activos}</span><span class="stat-meta">Cuentas habilitadas</span></div><div class="stat-icon green">${App.icon('shield')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Capacitaciones</span><span class="stat-value">${caps.length}</span><span class="stat-meta">Registros de la unidad</span></div><div class="stat-icon gold">${App.icon('report')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Pendientes / Sanciones</span><span class="stat-value">${pendientes} / ${sanc.length}</span><span class="stat-meta">Activación / disciplinarios</span></div><div class="stat-icon red">${App.icon('bell')}</div></div>
    </div>

    <div class="grid-2-1 mb-24">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Personal de la unidad</h3>
            <p>Funcionarios adscritos a ${Auth.escapeHtml(DIV.short)}.</p>
          </div>
          <span class="small muted">${staff.length} registro(s)</span>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nombre</th><th>Placa</th><th>Rango</th><th>Cuenta</th><th></th></tr></thead>
            <tbody>
              ${staff.length ? staff.map(f => `
                <tr>
                  <td><span class="cell-main">${Auth.escapeHtml(f.nombre || '—')}</span></td>
                  <td><strong style="color:var(--navy)">${Auth.escapeHtml(f.placa || '—')}</strong></td>
                  <td>${Auth.escapeHtml(f.rango || '—')}</td>
                  <td>${App.badgeEstadoCuenta(f.estadoCuenta)}</td>
                  <td><a class="btn btn-ghost btn-sm" href="expedientes.html?placa=${encodeURIComponent(f.placa || '')}">Expediente</a></td>
                </tr>`).join('') : `<tr><td colspan="5"><div class="table-empty"><p>No hay funcionarios registrados en esta división.</p></div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>Acciones</h3>
            <p>Gestión de la unidad.</p>
          </div>
        </div>
        <div class="card-body" style="display:flex; flex-direction:column; gap:10px;">
          <a class="btn btn-outline" href="novedades.html" style="justify-content:flex-start;">${App.icon('bell')} <span style="margin-left:6px;">Ver / registrar novedades</span></a>
          <a class="btn btn-outline" href="expedientes.html" style="justify-content:flex-start;">${App.icon('folder')} <span style="margin-left:6px;">Consultar expedientes</span></a>
          <a class="btn btn-outline" href="reportes.html" style="justify-content:flex-start;">${App.icon('report')} <span style="margin-left:6px;">Reportes operativos</span></a>
          ${Auth.isMinistro(user) ? `<a class="btn btn-gold" href="admin-funcionarios.html" style="justify-content:flex-start;">${App.icon('user-plus')} <span style="margin-left:6px;">Administrar funcionarios</span></a>` : ''}
          <div class="info-box muted mt-8">
            ${canManage ? 'Como jefatura de esta división puede registrar novedades y consultar expedientes de su ámbito. Los datos institucionales y contraseñas los administra el Ministro.' : 'Vista de consulta. La gestión institucional la realiza el Ministro y la jefatura de la división.'}
          </div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div><h3>Novedades de la unidad</h3><p>Últimos reportes registrados.</p></div>
          <a class="btn btn-ghost btn-sm" href="novedades.html">Ver todo</a>
        </div>
        <div class="card-body">
          ${news.length ? `<ul class="record-list">${news.map(n => `
            <li class="record-item"><span class="record-dot navy"></span><div class="record-body">
              <p class="record-title">${Auth.escapeHtml(n.titulo || 'Novedad')}</p>
              <p class="record-meta">${Auth.escapeHtml(n.reportadoPor || '')} · ${Auth.escapeHtml(Auth.fmtDateTime(n.fechaHora || n.fecha))}</p>
            </div></li>`).join('')}</ul>` : `<p class="muted small">Sin novedades registradas para esta división.</p>`}
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div><h3>Movimientos recientes</h3><p>Traslados, ascensos y cambios.</p></div>
        </div>
        <div class="card-body">
          ${movs.length ? `<ul class="record-list">${movs.map(m => `
            <li class="record-item"><span class="record-dot ${m.tipo==='Sanción'?'red':'navy'}"></span><div class="record-body">
              <p class="record-title">${Auth.escapeHtml(m.tipo || 'Movimiento')} — ${Auth.escapeHtml(m.nombre || m.placa || '')}</p>
              <p class="record-meta">${Auth.escapeHtml(m.detalle || m.motivo || '—')}</p>
              <p class="record-meta">${Auth.escapeHtml(Auth.fmtDate(m.fecha))}</p>
            </div></li>`).join('')}</ul>` : `<p class="muted small">Sin movimientos recientes para esta división.</p>`}
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: DIV.short, subtitle: DIV.nombre, content });
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();