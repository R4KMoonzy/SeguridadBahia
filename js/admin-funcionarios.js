/**
 * Administración de Funcionarios (solo Ministro).
 * - Registrar funcionario, asignar placa/rango/división.
 * - Generar código de activación único.
 * - Editar datos institucionales.
 * - No placas duplicadas.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html', ministro: true });
  if (!user) return;

  let funcionarios = await DB.getAll('funcionarios');

  const content = `
    <div class="page-header">
      <div>
        <h2>Administración de funcionarios</h2>
        <p>Registro institucional de personal. Desde aquí el Ministro crea cuentas, asigna rangos/divisiones y designa altos mandos (acceso administrativo).</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-primary" id="btnNuevo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Registrar funcionario</span></button>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom:22px;">
      <div class="stat-card"><div><span class="stat-label">Total registrados</span><span class="stat-value" id="stTotal">0</span><span class="stat-meta">Base institucional</span></div><div class="stat-icon navy">${App.icon('users')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Activas</span><span class="stat-value" id="stActivas">0</span><span class="stat-meta">Cuentas habilitadas</span></div><div class="stat-icon green">${App.icon('shield')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Pendientes</span><span class="stat-value" id="stPendientes">0</span><span class="stat-meta">Por activar</span></div><div class="stat-icon gold">${App.icon('key')}</div></div>
      <div class="stat-card"><div><span class="stat-label">Suspendidas</span><span class="stat-value" id="stSuspendidas">0</span><span class="stat-meta">Sin acceso</span></div><div class="stat-icon red">${App.icon('bell')}</div></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Registro institucional</h3>
          <p>Los rangos y divisiones son asignados exclusivamente por el Ministro. No se permiten placas duplicadas.</p>
        </div>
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
              <label for="fActivacion">Activación</label>
              <select id="fActivacion">
                <option value="">Todas</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Activada">Activada</option>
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
              <th>Acceso admin</th>
              <th>Activación</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="emptyState" class="table-empty hidden">
        <div class="empty-icon">${App.icon('users')}</div>
        <p>No hay funcionarios para mostrar.</p>
      </div>
    </div>

    <!-- Modal Crear/Editar -->
    <div class="modal-overlay" id="modalForm">
      <div class="modal modal-lg">
        <div class="modal-header">
          <div>
            <h3 id="formTitle">Registrar funcionario</h3>
            <p id="formSub">Complete los datos institucionales. La cuenta se creará en estado pendiente de activación.</p>
          </div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <form id="funcForm" autocomplete="off">
          <div class="modal-body">
            <div id="formAlert" class="alert" style="margin-bottom:16px;"></div>
            <input type="hidden" id="funcId">
            <div class="form-row">
              <div class="form-group">
                <label for="nombre">Nombre completo</label>
                <input type="text" id="nombre" required placeholder="Nombre y apellidos">
              </div>
              <div class="form-group">
                <label for="placa">Número de placa</label>
                <input type="text" id="placa" required placeholder="Ej: FP-102" spellcheck="false">
                <p class="hint">Identificador único. No se permiten placas duplicadas.</p>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="rango">Rango</label>
                <select id="rango" required>
                  <option value="">Seleccione un rango</option>
                  ${Auth.RANKS.map(r => `<option value="${Auth.escapeHtml(r)}">${Auth.escapeHtml(r)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="division">División</label>
                <select id="division" required>
                  <option value="">Seleccione una división</option>
                  ${Auth.DIVISIONS.map(d => `<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(d)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="correo">Correo institucional (altos mandos)</label>
                <input type="email" id="correo" placeholder="Ejemplo: nombre@msp.go.cr" spellcheck="false">
                <p class="hint">Necesario si este funcionario usará <strong>Acceso administrativo</strong>.</p>
              </div>
              <div class="form-group">
                <label for="accesoAdmin">Acceso administrativo</label>
                <select id="accesoAdmin">
                  <option value="no">No (personal normal)</option>
                  <option value="si">Sí, designar como alto mando</option>
                </select>
                <p class="hint">Solo el Ministro designa altos mandos. Permite entrar por correo en Acceso administrativo.</p>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="estadoCuenta">Estado de la cuenta</label>
                <select id="estadoCuenta">
                  <option value="Activa">Activa</option>
                  <option value="Suspendida">Suspendida</option>
                </select>
              </div>
              <div class="form-group">
                <label for="estadoActivacion">Estado de activación</label>
                <select id="estadoActivacion">
                  <option value="Pendiente">Pendiente</option>
                  <option value="Activada">Activada</option>
                </select>
                <p class="hint">Normalmente se activa cuando el funcionario usa su código.</p>
              </div>
            </div>

            <div id="activationBox" class="info-box gold" style="display:none; margin-top:8px;">
              <div style="margin-bottom:8px;"><strong>Código de activación generado (entregar personalmente):</strong></div>
              <div class="credential-box">
                <span id="generatedCode">—</span>
                <button type="button" class="btn btn-outline btn-sm" id="btnCopyCode"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copiar</span></button>
              </div>
              <p style="margin:10px 0 0; font-size:12px;">Este código es de un solo uso. El funcionario deberá usarlo junto con su placa para activar la cuenta.</p>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
            <button type="submit" class="btn btn-primary" id="btnSave"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg><span>Guardar funcionario</span></button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal ver / código -->
    <div class="modal-overlay" id="modalView">
      <div class="modal">
        <div class="modal-header">
          <div>
            <h3 id="viewName">Funcionario</h3>
            <p id="viewSub">Información institucional</p>
          </div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body" id="viewBody"></div>
        <div class="modal-footer">
          <button class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cerrar</span></button>
          <button class="btn btn-gold" id="btnNewCode"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 7a2 2 0 0 1 2 2m4 0a6 6 0 0 1-7.743 5.743L11 17H9v2H7v2H4a1 1 0 0 1-1-1v-2.586a1 1 0 0 1 .293-.707l5.964-5.964A6 6 0 1 1 21 9Z"/></svg><span>Generar nuevo código</span></button>
          <button class="btn btn-primary" id="btnEditFromView"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg><span>Editar</span></button>
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Administración de funcionarios', subtitle: 'Registro y control institucional del personal', content });

  const $ = (s) => document.querySelector(s);
  const tbody = $('#tbody');
  const emptyState = $('#emptyState');
  const pageAlert = $('#pageAlert');

  function refreshStats() {
    $('#stTotal').textContent = funcionarios.length;
    $('#stActivas').textContent = funcionarios.filter(f => f.estadoCuenta === 'Activa').length;
    $('#stPendientes').textContent = funcionarios.filter(f => f.estadoActivacion === 'Pendiente').length;
    $('#stSuspendidas').textContent = funcionarios.filter(f => f.estadoCuenta === 'Suspendida').length;
  }

  function render() {
    const term = $('#q').value.trim().toLowerCase();
    const div = $('#fDivision').value;
    const act = $('#fActivacion').value;
    let rows = funcionarios.slice();
    if (div) rows = rows.filter(f => f.division === div);
    if (act) rows = rows.filter(f => f.estadoActivacion === act);
    if (term) rows = rows.filter(f => (`${f.nombre} ${f.placa} ${f.rango} ${f.division}`).toLowerCase().includes(term));
    rows.sort((a,b) => (a.nombre||'').localeCompare(b.nombre||'', 'es'));

    refreshStats();
    if (!rows.length) { tbody.innerHTML = ''; emptyState.classList.remove('hidden'); return; }
    emptyState.classList.add('hidden');
    tbody.innerHTML = rows.map(f => `
      <tr>
        <td>
          <span class="cell-main">${Auth.escapeHtml(f.nombre || '—')}</span>
          <span class="cell-sub">${Auth.escapeHtml(f.correo || 'Sin correo institucional')}</span>
        </td>
        <td><strong style="color:var(--navy)">${Auth.escapeHtml(f.placa || '—')}</strong></td>
        <td>${Auth.escapeHtml(f.rango || '—')}</td>
        <td>${App.badgeDivision(f.division)}</td>
        <td>${App.badgeEstadoCuenta(f.estadoCuenta)}</td>
        <td>${f.accesoAdministrativo ? '<span class="badge badge-gold">Alto mando</span>' : '<span class="badge badge-neutral">Personal</span>'}</td>
        <td>${App.badgeActivacion(f.estadoActivacion)}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn-ghost btn-sm" data-view="${f.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><span>Ver</span></button>
            <button class="btn btn-outline btn-sm" data-edit="${f.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg><span>Editar</span></button>
          </div>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => openView(b.dataset.view)));
    tbody.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openEdit(b.dataset.edit)));
  }

  function openCreate() {
    $('#formTitle').textContent = 'Registrar funcionario';
    $('#formSub').textContent = 'Complete los datos institucionales. Se generará un código de activación único.';
    $('#funcForm').reset();
    $('#funcId').value = '';
    $('#placa').disabled = false;
    $('#estadoCuenta').value = 'Activa';
    $('#estadoActivacion').value = 'Pendiente';
    if ($('#correo')) $('#correo').value = '';
    if ($('#accesoAdmin')) $('#accesoAdmin').value = 'no';
    $('#formAlert').className = 'alert';
    $('#formAlert').innerHTML = '';
    $('#activationBox').style.display = 'none';
    App.openModal('modalForm');
  }

  function openEdit(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    $('#formTitle').textContent = 'Editar funcionario';
    $('#formSub').textContent = 'Modifique únicamente datos institucionales autorizados. Las contraseñas se gestionan en Administración de Accesos.';
    $('#funcId').value = f.id;
    $('#nombre').value = f.nombre || '';
    $('#placa').value = f.placa || '';
    $('#placa').disabled = false; // ministro puede corregir, pero se valida duplicado
    $('#rango').value = f.rango || '';
    $('#division').value = f.division || '';
    if ($('#correo')) $('#correo').value = f.correo || '';
    if ($('#accesoAdmin')) $('#accesoAdmin').value = f.accesoAdministrativo ? 'si' : 'no';
    $('#estadoCuenta').value = f.estadoCuenta || 'Activa';
    $('#estadoActivacion').value = f.estadoActivacion || 'Pendiente';
    $('#formAlert').className = 'alert';
    $('#formAlert').innerHTML = '';
    $('#activationBox').style.display = 'none';
    App.openModal('modalForm');
  }

  function openView(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    $('#viewName').textContent = f.nombre || 'Funcionario';
    $('#viewSub').textContent = `${f.placa || ''} · ${App.fmtDivisionShort(f.division)}`;
    const codeInfo = f.activationCode && !f.activationCodeUsed
      ? `<div class="detail-block"><span class="detail-label">Código de activación (pendiente de uso)</span>
           <div class="credential-box" style="margin-top:8px;"><span>${Auth.escapeHtml(f.activationCode)}</span></div>
           <p class="small muted" style="margin:8px 0 0;">Entregue este código personalmente al funcionario. Es de un solo uso.</p>
         </div>`
      : (f.activationCodeUsed ? `<div class="detail-block"><span class="detail-label">Código de activación</span><div class="detail-value">Usado el ${Auth.escapeHtml(Auth.fmtDateTime(f.activationUsedAt))}</div></div>` : `<div class="detail-block"><span class="detail-label">Código de activación</span><div class="detail-value">No generado</div></div>`);

    $('#viewBody').innerHTML = `
      <div class="detail-grid">
        <div class="detail-item"><span class="detail-label">Nombre completo</span><div class="detail-value">${Auth.escapeHtml(f.nombre || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Placa</span><div class="detail-value">${Auth.escapeHtml(f.placa || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Rango</span><div class="detail-value">${Auth.escapeHtml(f.rango || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">División</span><div class="detail-value">${Auth.escapeHtml(f.division || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Correo institucional</span><div class="detail-value">${Auth.escapeHtml(f.correo || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Acceso administrativo</span><div class="detail-value">${f.accesoAdministrativo ? '<span class="badge badge-gold">Designado (alto mando)</span>' : '<span class="badge badge-neutral">No</span>'}</div></div>
        <div class="detail-item"><span class="detail-label">Estado de cuenta</span><div class="detail-value">${App.badgeEstadoCuenta(f.estadoCuenta)}</div></div>
        <div class="detail-item"><span class="detail-label">Estado de activación</span><div class="detail-value">${App.badgeActivacion(f.estadoActivacion)}</div></div>
        <div class="detail-item"><span class="detail-label">Contraseña asignada</span><div class="detail-value">${f.passwordHash ? 'Sí (hash almacenado)' : 'No asignada'}</div></div>
        <div class="detail-item"><span class="detail-label">Último cambio de contraseña</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(f.passwordChangedAt))}</div></div>
      </div>
      ${codeInfo}
    `;
    $('#btnEditFromView').onclick = () => { App.closeModal('modalView'); openEdit(id); };
    $('#btnNewCode').onclick = () => regenerateCode(id);
    App.openModal('modalView');
  }

  async function regenerateCode(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    if (!confirm(`¿Generar un nuevo código de activación para ${f.nombre} (${f.placa})? El código anterior quedará invalidado.`)) return;
    const code = Auth.generateActivationCode();
    await DB.update('funcionarios', f.id, {
      activationCode: code,
      activationCodeUsed: false,
      activationUsedAt: null,
      estadoActivacion: 'Pendiente'
    });
    await Auth.logAction({
      tipo: 'acceso_admin',
      descripcion: `Nuevo código de activación generado para ${f.nombre} (${f.placa}).`,
      registroAfectado: f.placa,
      usuarioId: user.id, usuarioNombre: user.nombre
    });
    funcionarios = await DB.getAll('funcionarios');
    render();
    openView(id);
    App.showNotice(pageAlert, 'success', `Nuevo código generado para ${f.placa}. Entréguelo personalmente al funcionario.`);
  }

  $('#funcForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#funcId').value;
    const nombre = $('#nombre').value.trim();
    const placa = Auth.normalizePlaca($('#placa').value);
    const rango = $('#rango').value;
    const division = $('#division').value;
    const correo = ($('#correo') ? $('#correo').value.trim().toLowerCase() : '');
    const accesoAdministrativo = ($('#accesoAdmin') ? $('#accesoAdmin').value === 'si' : false);
    const estadoCuenta = $('#estadoCuenta').value;
    const estadoActivacion = $('#estadoActivacion').value;

    if (!nombre || !placa || !rango || !division) {
      App.showNotice($('#formAlert'), 'error', 'Complete todos los campos obligatorios.');
      return;
    }
    if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      App.showNotice($('#formAlert'), 'error', 'El correo institucional no es válido.');
      return;
    }
    if (accesoAdministrativo && !correo) {
      App.showNotice($('#formAlert'), 'error', 'Para designar acceso administrativo (alto mando) debe ingresar el correo institucional.');
      return;
    }

    // duplicate placa check
    const dup = funcionarios.find(f => f.placa === placa && f.id !== id);
    if (dup) {
      App.showNotice($('#formAlert'), 'error', `Ya existe un funcionario registrado con la placa ${placa}. No se permiten placas duplicadas.`);
      return;
    }
    // duplicate correo check (for admin access)
    if (correo) {
      const dupCorreo = funcionarios.find(f => (f.correo||'').toLowerCase() === correo && f.id !== id);
      if (dupCorreo) {
        App.showNotice($('#formAlert'), 'error', `Ese correo institucional ya está asignado a otra cuenta (${dupCorreo.placa}).`);
        return;
      }
    }

    const btn = $('#btnSave');
    App.setLoading(btn, true, 'Guardando...');
    try {
      if (id) {
        const before = funcionarios.find(x => x.id === id);
        await DB.update('funcionarios', id, { nombre, placa, rango, division, correo, accesoAdministrativo, estadoCuenta, estadoActivacion });
        await Auth.logAction({
          tipo: 'modificacion',
          descripcion: `Funcionario actualizado: ${nombre} (${placa}). Rango: ${rango}. División: ${App.fmtDivisionShort(division)}. Estado: ${estadoCuenta}/${estadoActivacion}. Acceso admin: ${accesoAdministrativo ? 'Sí' : 'No'}.`,
          registroAfectado: placa,
          usuarioId: user.id, usuarioNombre: user.nombre
        });
        if (before && before.placa !== placa) {
          await Auth.logAction({ tipo: 'modificacion', descripcion: `Cambio de placa: ${before.placa} → ${placa} (${nombre}).`, registroAfectado: placa, usuarioId: user.id, usuarioNombre: user.nombre });
        }
        if (before && !!before.accesoAdministrativo !== !!accesoAdministrativo) {
          await Auth.logAction({ tipo: 'acceso_admin', descripcion: `Acceso administrativo ${accesoAdministrativo ? 'designado' : 'retirado'} para ${nombre} (${placa}) por el Ministro.`, registroAfectado: placa, usuarioId: user.id, usuarioNombre: user.nombre });
        }
        App.showNotice(pageAlert, 'success', 'Funcionario actualizado correctamente.');
      } else {
        const code = Auth.generateActivationCode();
        const record = {
          nombre, placa, rango, division, correo, accesoAdministrativo,
          estadoCuenta,
          estadoActivacion: 'Pendiente',
          activationCode: code,
          activationCodeUsed: false,
          activationUsedAt: null,
          passwordHash: null,
          passwordSalt: null,
          passwordChangedAt: null,
          passwordChangedBy: null,
          createdAt: Auth.nowISO(),
          createdBy: user.nombre,
          ultimoAcceso: null
        };
        await DB.add('funcionarios', record);
        await Auth.logAction({
          tipo: 'registro',
          descripcion: `Funcionario registrado: ${nombre} (${placa}), ${rango}, ${App.fmtDivisionShort(division)}. Código de activación generado.`,
          registroAfectado: placa,
          usuarioId: user.id, usuarioNombre: user.nombre
        });
        // Show generated code
        $('#generatedCode').textContent = code;
        $('#activationBox').style.display = 'block';
        App.showNotice($('#formAlert'), 'success', 'Funcionario registrado. Se generó un código de activación de un solo uso.');
        App.showNotice(pageAlert, 'success', `Funcionario ${nombre} (${placa}) registrado correctamente.`);
        // refresh data but keep modal open to show code
        funcionarios = await DB.getAll('funcionarios');
        render();
        App.setLoading(btn, false);
        btn.textContent = 'Guardar funcionario';
        // convert form to "close" mode
        $('#btnSave').textContent = 'Registrar otro';
        $('#btnSave').onclick = (ev) => { ev.preventDefault(); openCreate(); $('#btnSave').onclick = null; };
        return;
      }
      funcionarios = await DB.getAll('funcionarios');
      render();
      App.closeModal('modalForm');
    } catch (err) {
      console.error(err);
      App.showNotice($('#formAlert'), 'error', err.message || 'No se pudo guardar el funcionario.');
    } finally {
      App.setLoading(btn, false);
      $('#btnSave').textContent = 'Guardar funcionario';
    }
  });

  $('#btnNuevo').addEventListener('click', openCreate);
  $('#q').addEventListener('input', render);
  $('#fDivision').addEventListener('change', render);
  $('#fActivacion').addEventListener('change', render);

  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('#btnCopyCode');
    if (copyBtn) {
      const code = $('#generatedCode').textContent.trim();
      if (code && code !== '—') navigator.clipboard?.writeText(code);
      copyBtn.textContent = 'Copiado';
      setTimeout(() => copyBtn.textContent = 'Copiar', 1200);
    }
  });

  App.bindModalClosers();
  render();
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();