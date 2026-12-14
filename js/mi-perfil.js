
/**
 * Mi ficha (perfil personal).
 * - Datos institucionales (nombre, placa, rango, división) son de solo lectura para oficiales.
 * - Solo el Ministro puede modificar datos institucionales.
 * - Se permite actualizar correo/cargo de contacto propio (y cargo sujeto a reglas de rango para altos mandos).
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  const [movimientos, sanciones, capacitaciones] = await Promise.all([
    DB.getAll('movimientos'),
    DB.getAll('sanciones'),
    DB.getAll('capacitaciones')
  ]);

  const myMovs = movimientos.filter(m => m.funcionarioId === user.id || Auth.normalizePlaca(m.placa) === Auth.normalizePlaca(user.placa))
    .sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')).slice(0,6);
  const myCaps = capacitaciones.filter(c => c.funcionarioId === user.id || Auth.normalizePlaca(c.placa) === Auth.normalizePlaca(user.placa))
    .sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')).slice(0,6);
  const mySanc = sanciones.filter(s => s.funcionarioId === user.id || Auth.normalizePlaca(s.placa) === Auth.normalizePlaca(user.placa));

  const canEditInstitutional = Auth.isMinistro(user);
  const cargoLocked = !canEditInstitutional && (user.rango === 'Ministro de Seguridad Pública' || user.rango === 'Director General' || user.rango === 'Subdirector General');
  const estadoFicha = (user.nombre && user.placa && user.rango && user.division) ? 'Completa' : 'Pendiente';
  const vinculada = (user.estadoActivacion === 'Activada' && user.passwordHash) ? 'Vinculada' : 'Pendiente';

  const content = `
    <div class="page-header">
      <div>
        <h2>Mi ficha</h2>
        <p>Revise su información operativa. Los datos institucionales son controlados por el Ministro.</p>
      </div>
      <div class="page-header-actions">
        <span class="badge ${vinculada==='Vinculada'?'badge-success':'badge-warn'}">Cuenta ${vinculada}</span>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="grid-2-1">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Información de la ficha</h3>
            <p>Actualice los campos permitidos. La placa, rango y división solo los modifica el Ministro.</p>
          </div>
        </div>
        <form id="perfilForm">
          <div class="card-body">
            <div class="form-row">
              <div class="form-group">
                <label for="nombre">Nombre completo</label>
                <input type="text" id="nombre" value="${Auth.escapeHtml(user.nombre||'')}" ${canEditInstitutional ? '' : 'readonly'}>
              </div>
              <div class="form-group">
                <label for="placa">Número de placa</label>
                <input type="text" id="placa" value="${Auth.escapeHtml(user.placa||'')}" ${canEditInstitutional ? '' : 'readonly'}>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="rango">Rango</label>
                ${canEditInstitutional ? `
                  <select id="rango">${Auth.RANKS.map(r=>`<option value="${Auth.escapeHtml(r)}" ${user.rango===r?'selected':''}>${Auth.escapeHtml(r)}</option>`).join('')}</select>
                ` : `<input type="text" id="rango" value="${Auth.escapeHtml(user.rango||'')}" readonly>`}
              </div>
              <div class="form-group">
                <label for="division">División</label>
                ${canEditInstitutional ? `
                  <select id="division">${Auth.DIVISIONS.map(d=>`<option value="${Auth.escapeHtml(d)}" ${user.division===d?'selected':''}>${Auth.escapeHtml(d)}</option>`).join('')}</select>
                ` : `<input type="text" id="division" value="${Auth.escapeHtml(user.division||'')}" readonly>`}
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="cargo">Cargo</label>
                <input type="text" id="cargo" value="${Auth.escapeHtml(user.cargo||'')}" placeholder="Ej: Oficial operativo" ${cargoLocked ? 'readonly' : ''}>
                <p class="hint">${cargoLocked ? 'El cargo de alto mando es asignado por administración superior.' : 'Cargo operativo/funcional.'}</p>
              </div>
              <div class="form-group">
                <label for="correo">Correo institucional</label>
                <input type="text" id="correo" value="${Auth.escapeHtml(user.correo||'')}" placeholder="opcional@institucion.cr">
                <p class="hint">Opcional. El inicio de sesión sigue siendo por placa y contraseña.</p>
              </div>
            </div>

            <div class="info-box muted">
              <strong>Reglas:</strong> los oficiales no pueden modificar datos institucionales (placa, rango, división). El Ministro administra estos datos y las contraseñas. Cualquier cambio guardado queda registrado en bitácora.
            </div>
          </div>
          <div class="card-footer" style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="submit" class="btn btn-primary" id="btnSave">Guardar ficha</button>
          </div>
        </form>
      </div>

      <div style="display:flex; flex-direction:column; gap:18px;">
        <div class="card">
          <div class="card-header"><div><h3>Estado de la ficha</h3><p>Revisión de identidad y cuenta.</p></div></div>
          <div class="card-body">
            <div class="detail-block" style="padding-top:0;"><span class="detail-label">Estado de ficha</span><div class="detail-value">${estadoFicha === 'Completa' ? '<span class="badge badge-success">Completa</span>' : '<span class="badge badge-warn">Pendiente</span>'}</div></div>
            <div class="detail-block"><span class="detail-label">Estado de cuenta</span><div class="detail-value">${App.badgeEstadoCuenta(user.estadoCuenta)}</div></div>
            <div class="detail-block"><span class="detail-label">Vinculación</span><div class="detail-value"><span class="badge ${vinculada==='Vinculada'?'badge-success':'badge-warn'}">${vinculada}</span></div></div>
            <div class="detail-block"><span class="detail-label">Último acceso</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(user.ultimoAcceso))}</div></div>
            <div class="detail-block" style="border-bottom:none; padding-bottom:0;"><span class="detail-label">Último cambio de contraseña</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(user.passwordChangedAt))}</div></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h3>Resumen personal</h3><p>Indicadores de expediente.</p></div></div>
          <div class="card-body">
            <div style="display:flex; flex-direction:column; gap:14px;">
              <div class="flex-between" style="padding-bottom:12px; border-bottom:1px solid var(--line-light);"><span class="small muted">Movimientos</span><strong style="color:var(--navy); font-size:18px;">${myMovs.length}</strong></div>
              <div class="flex-between" style="padding-bottom:12px; border-bottom:1px solid var(--line-light);"><span class="small muted">Capacitaciones</span><strong style="color:var(--navy); font-size:18px;">${myCaps.length}</strong></div>
              <div class="flex-between"><span class="small muted">Sanciones</span><strong style="color:var(--navy); font-size:18px;">${mySanc.length}</strong></div>
            </div>
            <div style="margin-top:18px;">
              <a class="btn btn-outline btn-block" href="expedientes.html?placa=${encodeURIComponent(user.placa || '')}">Ver mi expediente completo</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Mi ficha', subtitle: 'Información personal y operativa', content });

  document.getElementById('perfilForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSave');
    App.setLoading(btn, true, 'Guardando...');
    try {
      const patch = {};
      const correo = document.getElementById('correo').value.trim();
      const cargo = document.getElementById('cargo').value.trim();
      if (correo !== (user.correo || '')) patch.correo = correo;
      if (!cargoLocked && cargo !== (user.cargo || '')) patch.cargo = cargo;

      if (canEditInstitutional) {
        const nombre = document.getElementById('nombre').value.trim();
        const placa = Auth.normalizePlaca(document.getElementById('placa').value);
        const rango = document.getElementById('rango').value;
        const division = document.getElementById('division').value;
        if (nombre && nombre !== user.nombre) patch.nombre = nombre;
        if (placa && placa !== user.placa) {
          // check dup
          const all = await DB.getAll('funcionarios');
          const dup = all.find(f => f.placa === placa && f.id !== user.id);
          if (dup) throw new Error('La placa ya está en uso por otro funcionario.');
          patch.placa = placa;
        }
        if (rango && rango !== user.rango) patch.rango = rango;
        if (division && division !== user.division) patch.division = division;
      }

      if (Object.keys(patch).length === 0) {
        App.showNotice('#pageAlert', 'info', 'No hay cambios para guardar.');
        App.setLoading(btn, false); btn.textContent='Guardar ficha';
        return;
      }

      await DB.update('funcionarios', user.id, patch);
      await Auth.logAction({ tipo:'modificacion', descripcion:`Ficha actualizada: ${user.nombre} (${user.placa}). Campos: ${Object.keys(patch).join(', ')}.`, registroAfectado:user.placa, usuarioId:user.id, usuarioNombre:user.nombre });

      // refresh session snapshot
      const updated = Object.assign({}, user, patch);
      Auth.setSession({ userId: updated.id, placa: updated.placa, nombre: updated.nombre, rango: updated.rango, division: updated.division, at: Auth.nowISO() });

      App.showNotice('#pageAlert', 'success', 'Ficha guardada correctamente. Los cambios quedaron registrados.');
    } catch (err) {
      console.error(err);
      App.showNotice('#pageAlert', 'error', err.message || 'No se pudo guardar la ficha.');
    } finally {
      App.setLoading(btn, false); btn.textContent='Guardar ficha';
    }
  });
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();