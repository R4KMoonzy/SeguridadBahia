/**
 * Novedades / reportes operativos.
 * - Directores/jefes pueden registrar novedades para su división.
 * - Dirección/Ministro ve todas.
 * - Oficiales ven las de su división.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  let novedades = await DB.getAll('novedades');
  const canSeeAll = Auth.canSeeAll(user);
  const canCreate = Auth.isDireccion(user) || Auth.isJefeDivision(user) || Auth.isMinistro(user);

  function visible() {
    return canSeeAll ? novedades : novedades.filter(n => n.division === user.division);
  }

  const content = `
    <div class="page-header">
      <div>
        <h2>Novedades operativas</h2>
        <p>Registro de novedades y reportes operativos por división.</p>
      </div>
      <div class="page-header-actions">
        ${canCreate ? '<button class="btn btn-primary" id="btnNueva"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Registrar novedad</span></button>' : ''}
      </div>
    </div>
    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Listado de novedades</h3>
          <p>${canSeeAll ? 'Todas las divisiones.' : 'Novedades de su división.'}</p>
        </div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search">
              <label for="q">Buscar</label>
              <input type="search" id="q" placeholder="Título, detalle, reportante...">
            </div>
            <div class="filter-group">
              <label for="fDivision">División</label>
              <select id="fDivision" ${!canSeeAll ? 'disabled' : ''}>
                <option value="">Todas</option>
                ${Auth.DIVISIONS.map(d => `<option value="${Auth.escapeHtml(d)}" ${(!canSeeAll && d===user.division)?'selected':''}>${Auth.escapeHtml(App.fmtDivisionShort(d))}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Título</th>
              <th>División</th>
              <th>Reportado por</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="emptyState" class="table-empty hidden">
        <div class="empty-icon">${App.icon('bell')}</div>
        <p>No hay novedades registradas.</p>
      </div>
    </div>

    <!-- Modal nueva -->
    <div class="modal-overlay" id="modalNueva">
      <div class="modal">
        <div class="modal-header">
          <div><h3>Registrar novedad</h3><p>Registre un reporte operativo o novedad relevante.</p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <form id="form">
          <div class="modal-body">
            <div id="formAlert" class="alert"></div>
            <div class="form-group">
              <label for="titulo">Título</label>
              <input type="text" id="titulo" required placeholder="Resumen breve de la novedad">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="division">División</label>
                <select id="division" ${!canSeeAll ? 'disabled' : ''} required>
                  ${Auth.DIVISIONS.map(d => `<option value="${Auth.escapeHtml(d)}" ${(d===user.division)?'selected':''}>${Auth.escapeHtml(d)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="fecha">Fecha y hora</label>
                <input type="datetime-local" id="fecha" required>
              </div>
            </div>
            <div class="form-group mb-0">
              <label for="detalle">Detalle</label>
              <textarea id="detalle" rows="4" required placeholder="Describa la novedad o reporte operativo"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
            <button type="submit" class="btn btn-primary">Guardar novedad</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal ver -->
    <div class="modal-overlay" id="modalVer">
      <div class="modal">
        <div class="modal-header">
          <div><h3 id="verTitulo">Novedad</h3><p id="verMeta"></p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body">
          <div class="detail-block">
            <span class="detail-label">Detalle</span>
            <div class="detail-value" id="verDetalle" style="white-space:pre-wrap; line-height:1.75;"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cerrar</span></button>
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Novedades', subtitle: 'Registro operativo por división', content });

  const $ = (s) => document.querySelector(s);
  const tbody = $('#tbody');
  const emptyState = $('#emptyState');

  function toLocalInputValue(d = new Date()) {
    const pad = n => String(n).padStart(2,'0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function render() {
    const term = $('#q').value.trim().toLowerCase();
    const div = $('#fDivision').value;
    let rows = visible();
    if (div) rows = rows.filter(n => n.division === div);
    if (term) rows = rows.filter(n => (`${n.titulo} ${n.detalle} ${n.reportadoPor}`).toLowerCase().includes(term));
    rows.sort((a,b) => (b.fechaHora || b.fecha || '').localeCompare(a.fechaHora || a.fecha || ''));
    if (!rows.length) { tbody.innerHTML = ''; emptyState.classList.remove('hidden'); return; }
    emptyState.classList.add('hidden');
    tbody.innerHTML = rows.map(n => `
      <tr>
        <td style="white-space:nowrap;">${Auth.escapeHtml(Auth.fmtDateTime(n.fechaHora || n.fecha))}</td>
        <td><span class="cell-main">${Auth.escapeHtml(n.titulo || '—')}</span><span class="cell-sub">${Auth.escapeHtml((n.detalle || '').slice(0, 70))}${(n.detalle||'').length>70?'…':''}</span></td>
        <td>${App.badgeDivision(n.division)}</td>
        <td>${Auth.escapeHtml(n.reportadoPor || '—')}</td>
        <td><button class="btn btn-ghost btn-sm" data-ver="${n.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><span>Ver</span></button></td>
      </tr>`).join('');
    tbody.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', () => {
      const n = novedades.find(x => x.id === b.dataset.ver);
      if (!n) return;
      $('#verTitulo').textContent = n.titulo || 'Novedad';
      $('#verMeta').textContent = `${App.fmtDivisionShort(n.division)} · ${n.reportadoPor || ''} · ${Auth.fmtDateTime(n.fechaHora || n.fecha)}`;
      $('#verDetalle').textContent = n.detalle || '';
      App.openModal('modalVer');
    }));
  }

  $('#btnNueva')?.addEventListener('click', () => {
    $('#form').reset();
    if (!canSeeAll) $('#division').value = user.division;
    $('#fecha').value = toLocalInputValue(new Date());
    $('#formAlert').className = 'alert'; $('#formAlert').innerHTML = '';
    App.openModal('modalNueva');
  });

  $('#form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rec = {
      titulo: $('#titulo').value.trim(),
      division: canSeeAll ? $('#division').value : user.division,
      fechaHora: new Date($('#fecha').value).toISOString(),
      detalle: $('#detalle').value.trim(),
      reportadoPor: user.nombre,
      reportadoPorId: user.id,
      placa: user.placa,
      createdAt: Auth.nowISO()
    };
    if (!rec.titulo || !rec.detalle || !rec.division) {
      App.showNotice($('#formAlert'), 'error', 'Complete los campos obligatorios.');
      return;
    }
    await DB.add('novedades', rec);
    await Auth.logAction({ tipo: 'novedad', descripcion: `Novedad registrada: ${rec.titulo} (${App.fmtDivisionShort(rec.division)}).`, registroAfectado: rec.division, usuarioId: user.id, usuarioNombre: user.nombre });
    novedades = await DB.getAll('novedades');
    App.closeModal('modalNueva');
    render();
    App.showNotice($('#pageAlert'), 'success', 'Novedad registrada correctamente.');
  });

  $('#q').addEventListener('input', render);
  $('#fDivision').addEventListener('change', render);
  App.bindModalClosers();
  render();
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();