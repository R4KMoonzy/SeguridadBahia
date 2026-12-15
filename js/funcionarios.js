/**
 * Listado / consulta de funcionarios (lectura + acciones limitadas por rol).
 * - Ministro: ve todo y puede abrir admin.
 * - Dirección: ve todo.
 * - Jefe de división: ve su división.
 * - Oficial: ve su división (listado básico) y su perfil.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  let funcionarios = await DB.getAll('funcionarios');
  const canSeeAll = Auth.canSeeAll(user);
  const canManage = Auth.canManageOfficers(user);

  function visible() {
    return canSeeAll ? funcionarios : funcionarios.filter(f => f.division === user.division);
  }

  const content = `
    <div class="page-header">
      <div>
        <h2>Funcionarios</h2>
        <p>${canSeeAll ? 'Consulta general de personal registrado en la Fuerza Pública.' : 'Consulta de personal de su división asignada.'}</p>
      </div>
      <div class="page-header-actions">
        ${canManage ? '<a class="btn btn-primary" href="admin-funcionarios.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Registrar funcionario</span></a>' : ''}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Directorio de personal</h3>
          <p>Busque por nombre, placa, rango o división.</p>
        </div>
        <div class="small muted" id="countLabel"></div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search">
              <label for="q">Buscar</label>
              <input type="search" id="q" placeholder="Nombre, placa, rango...">
            </div>
            <div class="filter-group">
              <label for="fDivision">División</label>
              <select id="fDivision">
                <option value="">Todas</option>
                ${Auth.DIVISIONS.map(d => `<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(App.fmtDivisionShort(d))}</option>`).join('')}
              </select>
            </div>
            <div class="filter-group">
              <label for="fEstado">Estado de cuenta</label>
              <select id="fEstado">
                <option value="">Todos</option>
                <option value="Activa">Activa</option>
                <option value="Suspendida">Suspendida</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Funcionario</th>
              <th>Placa</th>
              <th>Rango</th>
              <th>División</th>
              <th>Cuenta</th>
              <th>Vinculación</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="emptyState" class="table-empty hidden">
        <div class="empty-icon">${App.icon('users')}</div>
        <p>No se encontraron funcionarios con los filtros aplicados.</p>
      </div>
    </div>

    <!-- Modal detalle -->
    <div class="modal-overlay" id="modalDetalle">
      <div class="modal">
        <div class="modal-header">
          <div>
            <h3 id="detNombre">Funcionario</h3>
            <p id="detSub">Detalle del registro institucional</p>
          </div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body" id="detBody"></div>
        <div class="modal-footer">
          <button class="btn btn-outline" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cerrar</span></button>
          <a class="btn btn-primary" id="detExpedienteLink" href="#">Ver expediente</a>
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Funcionarios', subtitle: 'Directorio y consulta de personal', content });

  const q = document.getElementById('q');
  const fDivision = document.getElementById('fDivision');
  const fEstado = document.getElementById('fEstado');
  const tbody = document.getElementById('tbody');
  const emptyState = document.getElementById('emptyState');
  const countLabel = document.getElementById('countLabel');

  // Jefe de división: lock division filter
  if (!canSeeAll) {
    fDivision.value = user.division;
    fDivision.disabled = true;
  }

  function render() {
    const term = q.value.trim().toLowerCase();
    const div = fDivision.value;
    const est = fEstado.value;
    let rows = visible();
    if (div) rows = rows.filter(f => f.division === div);
    if (est) rows = rows.filter(f => f.estadoCuenta === est);
    if (term) {
      rows = rows.filter(f => {
        const hay = `${f.nombre} ${f.placa} ${f.rango} ${f.division}`.toLowerCase();
        return hay.includes(term);
      });
    }
    rows.sort((a,b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));

    countLabel.textContent = `${rows.length} funcionario(s)`;
    if (!rows.length) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');
    tbody.innerHTML = rows.map(f => `
      <tr>
        <td>
          <span class="cell-main">${Auth.escapeHtml(f.nombre || '—')}</span>
          <span class="cell-sub">${Auth.escapeHtml(f.rango || '')}${f.cargo ? ' · ' + Auth.escapeHtml(f.cargo) : ''}</span>
        </td>
        <td><span style="font-weight:600; color:var(--navy);">${Auth.escapeHtml(f.placa || '—')}</span></td>
        <td>${Auth.escapeHtml(f.rango || '—')}</td>
        <td>${App.badgeDivision(f.division)}</td>
        <td>${App.badgeEstadoCuenta(f.estadoCuenta)}</td>
        <td>${(f.estadoActivacion==='Activada' && f.passwordHash) ? '<span class="badge badge-success">Vinculada</span>' : '<span class="badge badge-warn">Pendiente</span>'}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn-ghost btn-sm" data-ver="${f.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><span>Ver</span></button>
            <a class="btn btn-outline btn-sm" href="expedientes.html?placa=${encodeURIComponent(f.placa || '')}">Expediente</a>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-ver]').forEach(btn => {
      btn.addEventListener('click', () => openDetalle(btn.getAttribute('data-ver')));
    });
  }

  function openDetalle(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    document.getElementById('detNombre').textContent = f.nombre || 'Funcionario';
    document.getElementById('detSub').textContent = `${f.rango || ''} · ${f.placa || ''}`;
    document.getElementById('detBody').innerHTML = `
      <div class="detail-grid">
        <div class="detail-item"><span class="detail-label">Nombre completo</span><div class="detail-value">${Auth.escapeHtml(f.nombre || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Número de placa</span><div class="detail-value">${Auth.escapeHtml(f.placa || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Rango</span><div class="detail-value">${Auth.escapeHtml(f.rango || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">División</span><div class="detail-value">${Auth.escapeHtml(f.division || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Estado de cuenta</span><div class="detail-value">${App.badgeEstadoCuenta(f.estadoCuenta)}</div></div>
        <div class="detail-item"><span class="detail-label">Estado de activación</span><div class="detail-value">${App.badgeActivacion(f.estadoActivacion)}</div></div>
        <div class="detail-item"><span class="detail-label">Último acceso</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(f.ultimoAcceso))}</div></div>
        <div class="detail-item"><span class="detail-label">Registrado</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(f.createdAt))}</div></div>
      </div>
      <div class="info-box muted mt-16" style="font-size:12px;">Los datos institucionales (placa, rango, división) son administrados exclusivamente por el Ministro de Seguridad Pública.</div>
    `;
    const link = document.getElementById('detExpedienteLink');
    link.href = `expedientes.html?placa=${encodeURIComponent(f.placa || '')}`;
    App.openModal('modalDetalle');
  }

  q.addEventListener('input', render);
  fDivision.addEventListener('change', render);
  fEstado.addEventListener('change', render);
  App.bindModalClosers();
  render();
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();