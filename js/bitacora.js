/**
 * Bitácora de auditoría (Ministro y Dirección).
 * Registra: usuario responsable, fecha/hora, tipo, registro afectado, descripción.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;
  if (!(Auth.isMinistro(user) || Auth.isDireccion(user))) {
    window.location.href = 'dashboard.html';
    return;
  }

  let registros = await DB.getAll('bitacora');

  const content = `
    <div class="page-header">
      <div>
        <h2>Bitácora de auditoría</h2>
        <p>Historial de modificaciones y acciones administrativas del sistema.</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-outline" id="btnExport"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg><span>Exportar CSV</span></button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Registro de actividad</h3>
          <p>Cada modificación registra usuario responsable, fecha y hora, tipo y registro afectado.</p>
        </div>
        <div class="small muted" id="countLabel"></div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search">
              <label for="q">Buscar</label>
              <input type="search" id="q" placeholder="Usuario, descripción, placa...">
            </div>
            <div class="filter-group">
              <label for="fTipo">Tipo</label>
              <select id="fTipo">
                <option value="">Todos</option>
                <option value="acceso">Acceso</option>
                <option value="registro">Registro</option>
                <option value="modificacion">Modificación</option>
                <option value="activacion">Activación</option>
                <option value="acceso_admin">Acceso admin</option>
                <option value="movimiento">Movimiento</option>
                <option value="sancion">Sanción</option>
                <option value="capacitacion">Capacitación</option>
                <option value="novedad">Novedad</option>
                <option value="sistema">Sistema</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Usuario responsable</th>
              <th>Tipo</th>
              <th>Registro afectado</th>
              <th>Descripción</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="emptyState" class="table-empty hidden">
        <div class="empty-icon">${App.icon('log')}</div>
        <p>No hay registros en la bitácora.</p>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Bitácora de auditoría', subtitle: 'Trazabilidad de acciones y modificaciones', content });

  const $ = (s) => document.querySelector(s);
  const tbody = $('#tbody');
  const emptyState = $('#emptyState');
  const countLabel = $('#countLabel');

  function tipoBadge(t) {
    const map = {
      acceso: 'badge-navy', registro: 'badge-gold', modificacion: 'badge-warn',
      activacion: 'badge-success', acceso_admin: 'badge-gold', movimiento: 'badge-navy',
      sancion: 'badge-danger', capacitacion: 'badge-success', novedad: 'badge-navy', sistema: 'badge-neutral'
    };
    return `<span class="badge ${map[t] || 'badge-neutral'}">${Auth.escapeHtml(t || '—')}</span>`;
  }

  function getFiltered() {
    const term = $('#q').value.trim().toLowerCase();
    const tipo = $('#fTipo').value;
    let rows = registros.slice();
    if (tipo) rows = rows.filter(r => r.tipo === tipo);
    if (term) rows = rows.filter(r => (`${r.usuarioNombre} ${r.descripcion} ${r.registroAfectado} ${r.tipo}`).toLowerCase().includes(term));
    rows.sort((a,b) => (b.fechaHora || '').localeCompare(a.fechaHora || ''));
    return rows;
  }

  function render() {
    const rows = getFiltered();
    countLabel.textContent = `${rows.length} registro(s)`;
    if (!rows.length) { tbody.innerHTML = ''; emptyState.classList.remove('hidden'); return; }
    emptyState.classList.add('hidden');
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td style="white-space:nowrap; font-size:13px;">${Auth.escapeHtml(Auth.fmtDateTime(r.fechaHora))}</td>
        <td>${Auth.escapeHtml(r.usuarioNombre || 'Sistema')}</td>
        <td>${tipoBadge(r.tipo)}</td>
        <td style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px;">${Auth.escapeHtml(r.registroAfectado || '—')}</td>
        <td style="font-size:13px; color:var(--muted); min-width:280px;">${Auth.escapeHtml(r.descripcion || '—')}</td>
      </tr>
    `).join('');
  }

  $('#q').addEventListener('input', render);
  $('#fTipo').addEventListener('change', render);

  $('#btnExport').addEventListener('click', () => {
    const rows = getFiltered();
    const header = ['FechaHora','UsuarioResponsable','Tipo','RegistroAfectado','Descripcion'];
    const esc = (v) => '"' + String(v ?? '').replace(/"/g,'""') + '"';
    const csv = [header.join(',')].concat(rows.map(r => [r.fechaHora, r.usuarioNombre, r.tipo, r.registroAfectado, r.descripcion].map(esc).join(','))).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bitacora_fuerza_publica.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  render();
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();