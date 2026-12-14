/**
 * Reportes operativos / estadísticas.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  const [funcionarios, movimientos, sanciones, capacitaciones, novedades, bitacora] = await Promise.all([
    DB.getAll('funcionarios'),
    DB.getAll('movimientos'),
    DB.getAll('sanciones'),
    DB.getAll('capacitaciones'),
    DB.getAll('novedades'),
    DB.getAll('bitacora')
  ]);

  const canSeeAll = Auth.canSeeAll(user);
  const fAll = canSeeAll ? funcionarios : funcionarios.filter(f => f.division === user.division);
  const movAll = canSeeAll ? movimientos : movimientos.filter(m => (m.divisionNueva === user.division || m.divisionAnterior === user.division || fAll.some(f=>f.id===m.funcionarioId)));
  const sancAll = canSeeAll ? sanciones : sanciones.filter(s => s.division === user.division || fAll.some(f=>f.id===s.funcionarioId));
  const capAll = canSeeAll ? capacitaciones : capacitaciones.filter(c => c.division === user.division || fAll.some(f=>f.id===c.funcionarioId));
  const novAll = canSeeAll ? novedades : novedades.filter(n => n.division === user.division);

  const divStats = Auth.DIVISIONS.map(div => {
    const ff = funcionarios.filter(f => f.division === div);
    return {
      division: div,
      short: App.fmtDivisionShort(div),
      total: ff.length,
      activos: ff.filter(f => f.estadoCuenta === 'Activa').length,
      suspendidos: ff.filter(f => f.estadoCuenta === 'Suspendida').length,
      pendientes: ff.filter(f => f.estadoActivacion === 'Pendiente').length,
      sanciones: sanciones.filter(s => s.division === div).length,
      novedades: novedades.filter(n => n.division === div).length
    };
  }).filter(d => canSeeAll ? true : d.division === user.division);

  const totalAll = fAll.length || 1;

  const content = `
    <div class="page-header">
      <div>
        <h2>Reportes operativos</h2>
        <p>${canSeeAll ? 'Resumen estadístico institucional de la Fuerza Pública.' : 'Resumen operativo de su división.'}</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-outline" id="btnPrint">Imprimir / guardar PDF</button>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card"><div><span class="stat-label">Personal</span><span class="stat-value">${fAll.length}</span><span class="stat-meta">Funcionarios en ámbito</span></div><div class="stat-icon navy">${App.icon('users')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Movimientos</span><span class="stat-value">${movAll.length}</span><span class="stat-meta">Registros históricos</span></div><div class="stat-icon gold">${App.icon('report')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Capacitaciones</span><span class="stat-value">${capAll.length}</span><span class="stat-meta">Cursos registrados</span></div><div class="stat-icon green">${App.icon('shield')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Novedades</span><span class="stat-value">${novAll.length}</span><span class="stat-meta">Reportes operativos</span></div><div class="stat-icon navy">${App.icon('bell')}</div></div>
    </div>

    <div class="grid-2 mb-24">
      <div class="card">
        <div class="card-header">
          <div><h3>Estado de cuentas</h3><p>Distribución del personal por estado.</p></div>
        </div>
        <div class="card-body">
          ${[
            { label: 'Activas', value: fAll.filter(f=>f.estadoCuenta==='Activa').length, color:'#2f7d5c' },
            { label: 'Suspendidas', value: fAll.filter(f=>f.estadoCuenta==='Suspendida').length, color:'#b84a4a' },
            { label: 'Activación pendiente', value: fAll.filter(f=>f.estadoActivacion==='Pendiente').length, color:'#c6a24a' },
            { label: 'Activadas', value: fAll.filter(f=>f.estadoActivacion==='Activada').length, color:'#1d3a5c' },
          ].map(row => `
            <div style="margin-bottom:14px;">
              <div class="flex-between" style="margin-bottom:6px;">
                <span style="font-size:13px; color:var(--navy); font-weight:600;">${row.label}</span>
                <span style="font-size:13px; color:var(--muted);">${row.value} (${Math.round((row.value/totalAll)*100)}%)</span>
              </div>
              <div style="height:10px; background:#edf1f5; border-radius:999px; overflow:hidden;">
                <div style="height:100%; width:${Math.round((row.value/totalAll)*100)}%; background:${row.color}; border-radius:999px;"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3>Resumen por rango</h3><p>Composición jerárquica del ámbito actual.</p></div>
        </div>
        <div class="card-body" style="padding-top:10px;">
          <div class="table-wrap">
            <table class="table" style="min-width:0;">
              <thead><tr><th>Rango</th><th style="text-align:right;">Cantidad</th></tr></thead>
              <tbody>
                ${Auth.RANKS.map(r => {
                  const n = fAll.filter(f => f.rango === r).length;
                  if (!n && !canSeeAll) return '';
                  return `<tr><td>${Auth.escapeHtml(r)}</td><td style="text-align:right; font-weight:700; color:var(--navy);">${n}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h3>Resumen por división</h3><p>Indicadores operativos y administrativos por unidad.</p></div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>División</th>
              <th>Total personal</th>
              <th>Activos</th>
              <th>Suspendidos</th>
              <th>Pendientes</th>
              <th>Sanciones</th>
              <th>Novedades</th>
            </tr>
          </thead>
          <tbody>
            ${divStats.map(d => `
              <tr>
                <td><span class="cell-main">${Auth.escapeHtml(d.short)}</span><span class="cell-sub">${Auth.escapeHtml(d.division)}</span></td>
                <td style="font-weight:700; color:var(--navy);">${d.total}</td>
                <td>${d.activos}</td>
                <td>${d.suspendidos}</td>
                <td>${d.pendientes}</td>
                <td>${d.sanciones}</td>
                <td>${d.novedades}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="card-footer small muted">
        Reporte generado el ${Auth.escapeHtml(new Date().toLocaleString('es-CR', { dateStyle: 'full', timeStyle: 'short' }))}. Fuente: base de datos institucional del sistema.
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Reportes operativos', subtitle: 'Estadísticas y supervisión institucional', content });
  document.getElementById('btnPrint').addEventListener('click', () => window.print());
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();