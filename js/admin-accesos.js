/**
 * Administración de Accesos (solo Ministro).
 * - Asignar contraseña inicial, restablecer, suspender/reactivar, ver estado.
 * - Contraseñas con hash seguro. Temporal visible una sola vez.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html', ministro: true });
  if (!user) return;

  let funcionarios = await DB.getAll('funcionarios');

  const content = `
    <div class="page-header">
      <div>
        <h2>Administración de accesos</h2>
        <p>Control exclusivo del Ministro: contraseñas, suspensión/reactivación y designación de altos mandos para acceso administrativo.</p>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="info-box gold mb-16">
      <strong>Política de seguridad:</strong> Las contraseñas se almacenan mediante hash seguro (SHA-256 con sal) y nunca en texto visible. Cuando se restablece una contraseña, el sistema muestra la contraseña temporal <strong>una sola vez</strong> para que sea entregada al funcionario.
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Cuentas de funcionarios</h3>
          <p>Gestione credenciales y estado de acceso. Los directores y oficiales no pueden administrar contraseñas.</p>
        </div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search">
              <label for="q">Buscar</label>
              <input type="search" id="q" placeholder="Nombre o placa...">
            </div>
            <div class="filter-group">
              <label for="fCuenta">Estado cuenta</label>
              <select id="fCuenta">
                <option value="">Todos</option>
                <option value="Activa">Activa</option>
                <option value="Suspendida">Suspendida</option>
              </select>
            </div>
            <div class="filter-group">
              <label for="fAct">Activación</label>
              <select id="fAct">
                <option value="">Todas</option>
                <option value="Activada">Activada</option>
                <option value="Pendiente">Pendiente</option>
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
              <th>Cuenta</th>
              <th>Activación</th>
              <th>Acceso admin</th>
              <th>Contraseña</th>
              <th>Último cambio</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="emptyState" class="table-empty hidden">
        <div class="empty-icon">${App.icon('users')}</div>
        <p>No se encontraron cuentas.</p>
      </div>
    </div>

    <!-- Modal código activación -->
    <div class="modal-overlay" id="modalCode">
      <div class="modal modal-sm">
        <div class="modal-header">
          <div>
            <h3>Código de activación</h3>
            <p id="codeSub">Código de un solo uso.</p>
          </div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body">
          <div id="codeAlert" class="alert" style="margin-bottom:14px;"></div>
          <div id="codeResult" class="hidden">
            <p class="credential-label">Código de activación (un solo uso)</p>
            <div class="credential-box">
              <span id="codeOut">—</span>
              <button type="button" class="btn btn-outline btn-sm" id="btnCopyCode"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copiar</span></button>
            </div>
            <p class="small muted" style="margin:10px 0 0;">Entregue este código personalmente al funcionario. Al usarlo, quedará invalidado.</p>
          </div>
          <div id="codeConfirm">
            <p style="margin:0; font-size:14px; color:var(--muted); line-height:1.7;">Se generará un nuevo código de activación para <strong id="codeName" style="color:var(--navy);"></strong>. El código anterior quedará invalidado.</p>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" data-close-modal id="btnCodeCancel"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
          <button class="btn btn-gold" id="btnCodeGen"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 7a2 2 0 0 1 2 2m4 0a6 6 0 0 1-7.743 5.743L11 17H9v2H7v2H4a1 1 0 0 1-1-1v-2.586a1 1 0 0 1 .293-.707l5.964-5.964A6 6 0 1 1 21 9Z"/></svg><span>Generar código</span></button>
          <button class="btn btn-primary hidden" data-close-modal id="btnCodeDone"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 12 5 5L20 7"/></svg><span>Listo</span></button>
        </div>
      </div>
    </div>

    <!-- Modal reset password -->
    <div class="modal-overlay" id="modalReset">
      <div class="modal modal-sm">
        <div class="modal-header">
          <div>
            <h3>Restablecer contraseña</h3>
            <p id="resetSub">Se generará una contraseña temporal.</p>
          </div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body">
          <div id="resetAlert" class="alert" style="margin-bottom:14px;"></div>
          <div id="resetConfirmBox">
            <p style="margin:0 0 14px; font-size:14px; color:var(--muted); line-height:1.7;">Se generará una contraseña temporal para <strong id="resetName" style="color:var(--navy);"></strong>. La contraseña se mostrará <strong>una sola vez</strong> y deberá entregarla personalmente al funcionario.</p>
            <div class="form-group mb-0">
              <label for="resetMode">Modo</label>
              <select id="resetMode">
                <option value="auto">Generar contraseña temporal automática</option>
                <option value="manual">Definir contraseña manualmente</option>
              </select>
            </div>
            <div class="form-group mt-16 hidden" id="manualPassWrap">
              <label for="manualPass">Contraseña temporal</label>
              <input type="text" id="manualPass" placeholder="Mínimo 8 caracteres" autocomplete="off">
            </div>
          </div>
          <div id="resetResultBox" class="hidden">
            <div class="alert alert-warn show" style="margin-bottom:14px;">
              <span>Esta contraseña temporal se muestra <strong>una sola vez</strong>. Cópiela y entréguela al funcionario antes de cerrar.</span>
            </div>
            <p class="credential-label">Contraseña temporal</p>
            <div class="credential-box">
              <span id="tempPassOut">—</span>
              <button type="button" class="btn btn-outline btn-sm" id="btnCopyTemp"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copiar</span></button>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" data-close-modal id="btnResetCancel"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
          <button class="btn btn-primary" id="btnResetConfirm"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 12 2 2 4-5"/><path d="M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"/></svg><span>Generar y asignar</span></button>
          <button class="btn btn-primary hidden" id="btnResetDone" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 12 5 5L20 7"/></svg><span>Listo</span></button>
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Administración de accesos', subtitle: 'Control de credenciales y estado de cuentas', content });

  const $ = (s) => document.querySelector(s);
  const tbody = $('#tbody');
  const emptyState = $('#emptyState');
  let targetId = null;

  function render() {
    const term = $('#q').value.trim().toLowerCase();
    const fCuenta = $('#fCuenta').value;
    const fAct = $('#fAct').value;
    let rows = funcionarios.slice();
    if (fCuenta) rows = rows.filter(f => f.estadoCuenta === fCuenta);
    if (fAct) rows = rows.filter(f => f.estadoActivacion === fAct);
    if (term) rows = rows.filter(f => (`${f.nombre} ${f.placa}`).toLowerCase().includes(term));
    rows.sort((a,b) => (a.nombre||'').localeCompare(b.nombre||'', 'es'));

    if (!rows.length) { tbody.innerHTML = ''; emptyState.classList.remove('hidden'); return; }
    emptyState.classList.add('hidden');
    tbody.innerHTML = rows.map(f => {
      const hasPass = !!f.passwordHash;
      const last = f.passwordChangedAt ? Auth.fmtDateTime(f.passwordChangedAt) : '—';
      const isSelf = f.id === user.id;
      const adminBadge = f.accesoAdministrativo ? '<span class="badge badge-gold">Alto mando</span>' : '<span class="badge badge-neutral">No</span>';
      return `
      <tr>
        <td><span class="cell-main">${Auth.escapeHtml(f.nombre || '—')}</span><span class="cell-sub">${Auth.escapeHtml(f.rango || '')}</span></td>
        <td><strong style="color:var(--navy)">${Auth.escapeHtml(f.placa || '—')}</strong></td>
        <td>${App.badgeEstadoCuenta(f.estadoCuenta)}</td>
        <td>${App.badgeActivacion(f.estadoActivacion)}</td>
        <td>${adminBadge}${f.correo ? `<span class="cell-sub">${Auth.escapeHtml(f.correo)}</span>` : ''}</td>
        <td>${hasPass ? '<span class="badge badge-success">Asignada</span>' : '<span class="badge badge-warn">Sin asignar</span>'}</td>
        <td style="font-size:13px; color:var(--muted);">${Auth.escapeHtml(last)}${f.passwordChangedBy ? `<span class="cell-sub">Por: ${Auth.escapeHtml(f.passwordChangedBy)}</span>` : ''}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn-outline btn-sm" data-reset="${f.id}">${hasPass ? 'Restablecer' : 'Asignar'}</button>
            <button class="btn btn-ghost btn-sm" data-code="${f.id}">Código</button>
            ${!isSelf ? `<button class="btn btn-ghost btn-sm" data-admin="${f.id}">${f.accesoAdministrativo ? 'Quitar admin' : 'Hacer alto mando'}</button>` : ''}
            ${f.estadoCuenta === 'Activa'
              ? (!isSelf ? `<button class="btn btn-danger btn-sm" data-suspender="${f.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg><span>Suspender</span></button>` : '<span class="small muted">Cuenta propia</span>')
              : `<button class="btn btn-outline btn-sm" data-reactivar="${f.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 6 9 17l-5-5"/></svg><span>Reactivar</span></button>`}
          </div>
        </td>
      </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', () => openReset(b.dataset.reset)));
    tbody.querySelectorAll('[data-code]').forEach(b => b.addEventListener('click', () => openCodeModal(b.dataset.code)));
    tbody.querySelectorAll('[data-admin]').forEach(b => b.addEventListener('click', () => toggleAdmin(b.dataset.admin)));
    tbody.querySelectorAll('[data-suspender]').forEach(b => b.addEventListener('click', () => toggleCuenta(b.dataset.suspender, 'Suspendida')));
    tbody.querySelectorAll('[data-reactivar]').forEach(b => b.addEventListener('click', () => toggleCuenta(b.dataset.reactivar, 'Activa')));
  }

  let codeTargetId = null;
  function openCodeModal(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    codeTargetId = id;
    $('#codeSub').textContent = `Funcionario: ${f.nombre} (${f.placa})`;
    $('#codeName').textContent = `${f.nombre} (${f.placa})`;
    $('#codeAlert').className = 'alert'; $('#codeAlert').innerHTML = '';
    $('#codeConfirm').classList.remove('hidden');
    $('#codeResult').classList.add('hidden');
    $('#btnCodeGen').classList.remove('hidden');
    $('#btnCodeCancel').classList.remove('hidden');
    $('#btnCodeDone').classList.add('hidden');
    App.openModal('modalCode');
  }

  async function generateCode() {
    const f = funcionarios.find(x => x.id === codeTargetId);
    if (!f) return;
    const btn = $('#btnCodeGen');
    App.setLoading(btn, true, 'Generando...');
    try {
      const code = Auth.generateActivationCode();
      await DB.update('funcionarios', f.id, {
        activationCode: code,
        activationCodeUsed: false,
        activationUsedAt: null,
        activationVerified: false,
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
      $('#codeOut').textContent = code;
      $('#codeConfirm').classList.add('hidden');
      $('#codeResult').classList.remove('hidden');
      $('#btnCodeGen').classList.add('hidden');
      $('#btnCodeCancel').classList.add('hidden');
      $('#btnCodeDone').classList.remove('hidden');
      App.showNotice($('#pageAlert'), 'success', `Nuevo código generado para ${f.placa}. Entréguelo personalmente al funcionario.`);
    } catch (err) {
      console.error(err);
      App.showNotice($('#codeAlert'), 'error', err.message || 'No se pudo generar el código.');
    } finally {
      App.setLoading(btn, false);
      btn.textContent = 'Generar código';
    }
  }

  function openReset(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    targetId = id;
    $('#resetSub').textContent = `Cuenta: ${f.nombre} (${f.placa})`;
    $('#resetName').textContent = `${f.nombre} (${f.placa})`;
    $('#resetAlert').className = 'alert'; $('#resetAlert').innerHTML = '';
    $('#resetConfirmBox').classList.remove('hidden');
    $('#resetResultBox').classList.add('hidden');
    $('#btnResetConfirm').classList.remove('hidden');
    $('#btnResetDone').classList.add('hidden');
    $('#btnResetCancel').classList.remove('hidden');
    $('#resetMode').value = 'auto';
    $('#manualPassWrap').classList.add('hidden');
    $('#manualPass').value = '';
    App.openModal('modalReset');
  }

  async function doReset() {
    const f = funcionarios.find(x => x.id === targetId);
    if (!f) return;
    const mode = $('#resetMode').value;
    let temp = '';
    if (mode === 'manual') {
      temp = $('#manualPass').value.trim();
      if (temp.length < 8) { App.showNotice($('#resetAlert'), 'error', 'La contraseña manual debe tener al menos 8 caracteres.'); return; }
    } else {
      temp = Auth.generateTempPassword();
    }
    const btn = $('#btnResetConfirm');
    App.setLoading(btn, true, 'Asignando...');
    try {
      const salt = Auth.generateSalt();
      const hash = await Auth.hashPassword(temp, salt);
      await DB.update('funcionarios', f.id, {
        passwordSalt: salt,
        passwordHash: hash,
        passwordChangedAt: Auth.nowISO(),
        passwordChangedBy: user.nombre,
        estadoActivacion: 'Activada',
        pendingPasswordAssignment: false
      });
      await Auth.logAction({
        tipo: 'acceso_admin',
        descripcion: `Contraseña ${f.passwordHash ? 'restablecida' : 'asignada'} para ${f.nombre} (${f.placa}) por el Ministro.`,
        registroAfectado: f.placa,
        usuarioId: user.id, usuarioNombre: user.nombre
      });
      funcionarios = await DB.getAll('funcionarios');
      render();

      // Show once
      $('#tempPassOut').textContent = temp;
      $('#resetConfirmBox').classList.add('hidden');
      $('#resetResultBox').classList.remove('hidden');
      $('#btnResetConfirm').classList.add('hidden');
      $('#btnResetDone').classList.remove('hidden');
      $('#btnResetCancel').classList.add('hidden');
      App.showNotice($('#pageAlert'), 'success', `Contraseña actualizada para ${f.placa}. La contraseña temporal se mostró una sola vez.`);
    } catch (err) {
      console.error(err);
      App.showNotice($('#resetAlert'), 'error', err.message || 'No se pudo asignar la contraseña.');
    } finally {
      App.setLoading(btn, false);
      btn.textContent = 'Generar y asignar';
    }
  }

  async function toggleCuenta(id, nuevoEstado) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    const accion = nuevoEstado === 'Suspendida' ? 'suspender' : 'reactivar';
    if (!confirm(`¿Confirma ${accion} la cuenta de ${f.nombre} (${f.placa})?`)) return;
    await DB.update('funcionarios', id, { estadoCuenta: nuevoEstado });
    await Auth.logAction({
      tipo: 'acceso_admin',
      descripcion: `Cuenta ${nuevoEstado.toLowerCase()}: ${f.nombre} (${f.placa}).`,
      registroAfectado: f.placa,
      usuarioId: user.id, usuarioNombre: user.nombre
    });
    funcionarios = await DB.getAll('funcionarios');
    render();
    App.showNotice($('#pageAlert'), 'success', `Cuenta ${nuevoEstado.toLowerCase()} correctamente para ${f.placa}.`);
  }

  async function toggleAdmin(id) {
    const f = funcionarios.find(x => x.id === id);
    if (!f) return;
    const makeAdmin = !f.accesoAdministrativo;
    if (makeAdmin && !f.correo) {
      App.showNotice('#pageAlert', 'error', `No se puede designar alto mando a ${f.nombre} (${f.placa}) porque no tiene correo institucional. Agregue el correo en Administración de funcionarios.`);
      return;
    }
    const msg = makeAdmin
      ? `¿Designar a ${f.nombre} (${f.placa}) como ALTO MANDO con acceso administrativo por correo?`
      : `¿Retirar el acceso administrativo (alto mando) a ${f.nombre} (${f.placa})?`;
    if (!confirm(msg)) return;
    await DB.update('funcionarios', id, { accesoAdministrativo: makeAdmin });
    await Auth.logAction({ tipo:'acceso_admin', descripcion:`${makeAdmin ? 'Designación' : 'Retiro'} de acceso administrativo (alto mando): ${f.nombre} (${f.placa}).`, registroAfectado:f.placa, usuarioId:user.id, usuarioNombre:user.nombre });
    funcionarios = await DB.getAll('funcionarios');
    render();
    App.showNotice('#pageAlert', 'success', makeAdmin ? 'Alto mando designado correctamente. Ya puede ingresar por Acceso administrativo (correo + contraseña).' : 'Acceso administrativo retirado correctamente.');
  }

  $('#q').addEventListener('input', render);
  $('#fCuenta').addEventListener('change', render);
  $('#fAct').addEventListener('change', render);
  $('#btnResetConfirm').addEventListener('click', doReset);
  $('#btnCodeGen').addEventListener('click', generateCode);
  $('#resetMode').addEventListener('change', (e) => {
    $('#manualPassWrap').classList.toggle('hidden', e.target.value !== 'manual');
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#btnCopyTemp');
    if (b) {
      const v = $('#tempPassOut').textContent.trim();
      if (v && v !== '—') navigator.clipboard?.writeText(v);
      b.textContent = 'Copiado';
      setTimeout(() => b.textContent = 'Copiar', 1200);
    }
    const c = e.target.closest('#btnCopyCode');
    if (c) {
      const v = $('#codeOut').textContent.trim();
      if (v && v !== '—') navigator.clipboard?.writeText(v);
      c.textContent = 'Copiado';
      setTimeout(() => c.textContent = 'Copiar', 1200);
    }
  });

  App.bindModalClosers();
  render();
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();