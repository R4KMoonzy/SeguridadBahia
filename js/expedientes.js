/**
 * Expedientes digitales de funcionarios.
 * Muestra datos del funcionario + historial (movimientos, sanciones, capacitaciones, bitácora).
 * Permite registrar movimientos, sanciones y capacitaciones según permisos.
 */
(async function () {
  try {
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if (!user) return;

  let funcionarios = await DB.getAll('funcionarios');
  let movimientos = await DB.getAll('movimientos');
  let sanciones = await DB.getAll('sanciones');
  let capacitaciones = await DB.getAll('capacitaciones');
  let bitacora = await DB.getAll('bitacora');

  const canSeeAll = Auth.canSeeAll(user);
  const canDiscipline = Auth.canViewDiscipline(user) || Auth.isMinistro(user);
  const canManage = (target) => {
    if (!target) return false;
    if (Auth.isMinistro(user)) return true;
    if (Auth.canManageDivision(user, target.division)) return true;
    return false;
  };

  function visibleFuncionarios() {
    if (canSeeAll) return funcionarios;
    if (Auth.isJefeDivision(user)) return funcionarios.filter(f => f.division === user.division);
    // oficial: solo su propio expediente
    return funcionarios.filter(f => f.id === user.id);
  }

  const params = new URLSearchParams(location.search);
  let selectedPlaca = Auth.normalizePlaca(params.get('placa') || '');

  const content = `
    <div class="page-header">
      <div>
        <h2>Expedientes digitales</h2>
        <p>Consulta de historial institucional, movimientos, sanciones y capacitaciones.</p>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="grid-1-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Funcionarios</h3>
            <p>Seleccione un expediente.</p>
          </div>
        </div>
        <div class="card-body" style="padding-bottom:10px;">
          <div class="form-group mb-0">
            <label for="q">Buscar</label>
            <input type="search" id="q" placeholder="Nombre o placa...">
          </div>
        </div>
        <div style="max-height: 520px; overflow:auto; border-top:1px solid var(--line-light);">
          <table class="table" style="min-width:0;">
            <tbody id="listBody"></tbody>
          </table>
          <div id="listEmpty" class="table-empty hidden" style="padding:28px 16px;"><p>Sin resultados.</p></div>
        </div>
      </div>

      <div class="card" id="detailCard">
        <div class="card-header">
          <div>
            <h3 id="dNombre">Seleccione un funcionario</h3>
            <p id="dSub">El expediente mostrará la información institucional y el historial.</p>
          </div>
          <div class="flex gap-8 wrap" id="dActions"></div>
        </div>
        <div class="card-body" id="dBody">
          <div class="empty-state" style="padding:30px 10px;">
            <div class="empty-icon">${App.icon('folder')}</div>
            <h3>Sin expediente seleccionado</h3>
            <p>Elija un funcionario de la lista para consultar su expediente.</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Movimiento -->
    <div class="modal-overlay" id="modalMovimiento">
      <div class="modal">
        <div class="modal-header">
          <div><h3>Registrar movimiento</h3><p id="movSub">Traslado, ascenso, descenso, ingreso o baja.</p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <form id="movForm">
          <div class="modal-body">
            <div id="movAlert" class="alert"></div>
            <div class="form-row">
              <div class="form-group">
                <label for="movTipo">Tipo de movimiento</label>
                <select id="movTipo" required>
                  <option value="Ascenso">Ascenso</option>
                  <option value="Descenso">Descenso</option>
                  <option value="Traslado">Traslado</option>
                  <option value="Ingreso">Ingreso</option>
                  <option value="Baja">Baja</option>
                  <option value="Cambio de rango">Cambio de rango</option>
                </select>
              </div>
              <div class="form-group">
                <label for="movFecha">Fecha</label>
                <input type="date" id="movFecha" required>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="movRango">Rango resultante</label>
                <select id="movRango">
                  <option value="">(Sin cambio)</option>
                  ${Auth.RANKS.map(r => `<option value="${Auth.escapeHtml(r)}">${Auth.escapeHtml(r)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="movDivision">División resultante</label>
                <select id="movDivision">
                  <option value="">(Sin cambio)</option>
                  ${Auth.DIVISIONS.map(d => `<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(d)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-group mb-0">
              <label for="movMotivo">Motivo / observación</label>
              <textarea id="movMotivo" rows="3" placeholder="Detalle del movimiento"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
            <button type="submit" class="btn btn-primary">Guardar movimiento</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Sanción -->
    <div class="modal-overlay" id="modalSancion">
      <div class="modal">
        <div class="modal-header">
          <div><h3>Registrar sanción / amonestación</h3><p id="sancSub">Registro disciplinario del funcionario.</p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <form id="sancForm">
          <div class="modal-body">
            <div id="sancAlert" class="alert"></div>
            <div class="form-row">
              <div class="form-group">
                <label for="sancTipo">Tipo</label>
                <select id="sancTipo" required>
                  <option value="Amonestación verbal">Amonestación verbal</option>
                  <option value="Amonestación escrita">Amonestación escrita</option>
                  <option value="Suspensión">Suspensión</option>
                  <option value="Expediente disciplinario">Expediente disciplinario</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sancFecha">Fecha</label>
                <input type="date" id="sancFecha" required>
              </div>
            </div>
            <div class="form-group">
              <label for="sancGravedad">Gravedad</label>
              <select id="sancGravedad">
                <option value="Leve">Leve</option>
                <option value="Media">Media</option>
                <option value="Grave">Grave</option>
              </select>
            </div>
            <div class="form-group mb-0">
              <label for="sancMotivo">Motivo / descripción</label>
              <textarea id="sancMotivo" rows="3" required placeholder="Describa la falta o motivo"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
            <button type="submit" class="btn btn-primary">Registrar sanción</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Capacitación -->
    <div class="modal-overlay" id="modalCap">
      <div class="modal">
        <div class="modal-header">
          <div><h3>Registrar capacitación</h3><p id="capSub">Curso o capacitación aprobada.</p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <form id="capForm">
          <div class="modal-body">
            <div id="capAlert" class="alert"></div>
            <div class="form-group">
              <label for="capNombre">Nombre del curso / capacitación</label>
              <input type="text" id="capNombre" required placeholder="Ej: Primeros auxilios tácticos">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="capFecha">Fecha</label>
                <input type="date" id="capFecha" required>
              </div>
              <div class="form-group">
                <label for="capEstado">Estado</label>
                <select id="capEstado">
                  <option value="Aprobado">Aprobado</option>
                  <option value="En curso">En curso</option>
                  <option value="Completado">Completado</option>
                </select>
              </div>
            </div>
            <div class="form-group mb-0">
              <label for="capObs">Observaciones</label>
              <textarea id="capObs" rows="2" placeholder="Notas opcionales"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></button>
            <button type="submit" class="btn btn-primary">Guardar capacitación</button>
          </div>
        </form>
      </div>
    </div>
  `;

  App.mountShell(user, { title: 'Expedientes', subtitle: 'Historial institucional de funcionarios', content });

  const $ = (s) => document.querySelector(s);
  const listBody = $('#listBody');
  const listEmpty = $('#listEmpty');

  function getSelected() {
    const pool = visibleFuncionarios();
    if (!selectedPlaca) return null;
    return pool.find(f => Auth.normalizePlaca(f.placa) === selectedPlaca) || null;
  }

  function renderList() {
    const term = $('#q').value.trim().toLowerCase();
    let rows = visibleFuncionarios();
    if (term) rows = rows.filter(f => (`${f.nombre} ${f.placa}`).toLowerCase().includes(term));
    rows.sort((a,b) => (a.nombre||'').localeCompare(b.nombre||'', 'es'));
    if (!rows.length) { listBody.innerHTML = ''; listEmpty.classList.remove('hidden'); return; }
    listEmpty.classList.add('hidden');
    listBody.innerHTML = rows.map(f => {
      const active = Auth.normalizePlaca(f.placa) === selectedPlaca ? 'style="background:#f0f5fa;"' : '';
      return `<tr ${active} class="row-select" data-placa="${Auth.escapeHtml(f.placa)}" style="cursor:pointer;">
        <td style="padding:12px 16px;">
          <span class="cell-main" style="font-size:13px;">${Auth.escapeHtml(f.nombre || '—')}</span>
          <span class="cell-sub">${Auth.escapeHtml(f.placa || '')} · ${Auth.escapeHtml(App.fmtDivisionShort(f.division))}</span>
        </td>
      </tr>`;
    }).join('');
    listBody.querySelectorAll('[data-placa]').forEach(tr => tr.addEventListener('click', () => {
      selectedPlaca = Auth.normalizePlaca(tr.getAttribute('data-placa'));
      const url = new URL(location.href);
      url.searchParams.set('placa', selectedPlaca);
      history.replaceState({}, '', url);
      renderList();
      renderDetail();
    }));
  }

  function renderDetail() {
    const f = getSelected();
    const dNombre = $('#dNombre');
    const dSub = $('#dSub');
    const dBody = $('#dBody');
    const dActions = $('#dActions');
    if (!f) {
      dNombre.textContent = 'Seleccione un funcionario';
      dSub.textContent = 'El expediente mostrará la información institucional y el historial.';
      dActions.innerHTML = '';
      dBody.innerHTML = `<div class="empty-state" style="padding:30px 10px;"><div class="empty-icon">${App.icon('folder')}</div><h3>Sin expediente seleccionado</h3><p>Elija un funcionario de la lista para consultar su expediente.</p></div>`;
      return;
    }

    dNombre.textContent = f.nombre || 'Funcionario';
    dSub.textContent = `${f.placa || ''} · ${f.rango || ''} · ${f.division || ''}`;

    const allowedManage = canManage(f);
    const allowedDiscipline = Auth.isMinistro(user) || Auth.canViewDiscipline(user) || Auth.canManageDivision(user, f.division);

    dActions.innerHTML = allowedManage ? `
      <button class="btn btn-outline btn-sm" id="btnAddMov"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Movimiento</span></button>
      <button class="btn btn-outline btn-sm" id="btnAddCap"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Capacitación</span></button>
      ${allowedDiscipline ? '<button class="btn btn-outline btn-sm" id="btnAddSanc"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Sanción</span></button>' : ''}
    ` : `<span class="badge badge-neutral">Solo lectura</span>`;

    const movs = movimientos.filter(m => m.funcionarioId === f.id || Auth.normalizePlaca(m.placa) === Auth.normalizePlaca(f.placa))
      .sort((a,b) => (b.fecha || b.fechaHora || '').localeCompare(a.fecha || a.fechaHora || ''));
    const sanc = sanciones.filter(s => s.funcionarioId === f.id || Auth.normalizePlaca(s.placa) === Auth.normalizePlaca(f.placa))
      .sort((a,b) => (b.fecha || b.fechaHora || '').localeCompare(a.fecha || a.fechaHora || ''));
    const caps = capacitaciones.filter(c => c.funcionarioId === f.id || Auth.normalizePlaca(c.placa) === Auth.normalizePlaca(f.placa))
      .sort((a,b) => (b.fecha || '').localeCompare(a.fecha || ''));

    const canSeeSanc = allowedDiscipline || f.id === user.id;

    dBody.innerHTML = `
      <div class="detail-grid" style="margin-bottom:10px;">
        <div class="detail-item"><span class="detail-label">Nombre completo</span><div class="detail-value">${Auth.escapeHtml(f.nombre || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Placa</span><div class="detail-value">${Auth.escapeHtml(f.placa || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Rango</span><div class="detail-value">${Auth.escapeHtml(f.rango || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">División</span><div class="detail-value">${Auth.escapeHtml(f.division || '—')}</div></div>
        <div class="detail-item"><span class="detail-label">Estado de cuenta</span><div class="detail-value">${App.badgeEstadoCuenta(f.estadoCuenta)}</div></div>
        <div class="detail-item"><span class="detail-label">Activación</span><div class="detail-value">${App.badgeActivacion(f.estadoActivacion)}</div></div>
      </div>

      <div class="grid-2 mt-16" style="gap:24px;">
        <div>
          <h4 class="section-title">Historial de movimientos <span style="color:var(--muted); font-weight:600;">(${movs.length})</span></h4>
          ${movs.length ? `<ul class="record-list">${movs.map(m => `
            <li class="record-item">
              <span class="record-dot navy"></span>
              <div class="record-body">
                <p class="record-title">${Auth.escapeHtml(m.tipo || 'Movimiento')}</p>
                <p class="record-meta">${Auth.escapeHtml(m.detalle || [m.rangoNuevo && ('Rango: '+m.rangoNuevo), m.divisionNueva && ('División: '+App.fmtDivisionShort(m.divisionNueva))].filter(Boolean).join(' · ') || m.motivo || '—')}</p>
                <p class="record-meta">${Auth.escapeHtml(Auth.fmtDate(m.fecha))} · Registrado por ${Auth.escapeHtml(m.registradoPor || '—')}</p>
              </div>
            </li>`).join('')}</ul>` : `<p class="muted small">Sin movimientos registrados.</p>`}
        </div>
        <div>
          <h4 class="section-title">Capacitaciones <span style="color:var(--muted); font-weight:600;">(${caps.length})</span></h4>
          ${caps.length ? `<ul class="record-list">${caps.map(c => `
            <li class="record-item">
              <span class="record-dot green"></span>
              <div class="record-body">
                <p class="record-title">${Auth.escapeHtml(c.nombre || 'Capacitación')}</p>
                <p class="record-meta">${Auth.escapeHtml(c.estado || '')}${c.observaciones ? ' · ' + Auth.escapeHtml(c.observaciones) : ''}</p>
                <p class="record-meta">${Auth.escapeHtml(Auth.fmtDate(c.fecha))}</p>
              </div>
            </li>`).join('')}</ul>` : `<p class="muted small">Sin capacitaciones registradas.</p>`}
        </div>
      </div>

      <div class="mt-24">
        <h4 class="section-title">Sanciones y amonestaciones <span style="color:var(--muted); font-weight:600;">(${canSeeSanc ? sanc.length : '—'})</span></h4>
        ${!canSeeSanc ? `<div class="info-box muted">No tiene permisos para ver registros disciplinarios de otros funcionarios.</div>` :
          (sanc.length ? `<ul class="record-list">${sanc.map(s => `
            <li class="record-item">
              <span class="record-dot red"></span>
              <div class="record-body">
                <p class="record-title">${Auth.escapeHtml(s.tipo || 'Sanción')} <span class="badge ${s.gravedad === 'Grave' ? 'badge-danger' : s.gravedad === 'Media' ? 'badge-warn' : 'badge-neutral'}" style="margin-left:6px;">${Auth.escapeHtml(s.gravedad || '')}</span></p>
                <p class="record-meta">${Auth.escapeHtml(s.motivo || '—')}</p>
                <p class="record-meta">${Auth.escapeHtml(Auth.fmtDate(s.fecha))} · Registrado por ${Auth.escapeHtml(s.registradoPor || '—')}</p>
              </div>
            </li>`).join('')}</ul>` : `<p class="muted small">Sin sanciones registradas.</p>`)}
      </div>
    `;

    $('#btnAddMov')?.addEventListener('click', () => openMovModal(f));
    $('#btnAddCap')?.addEventListener('click', () => openCapModal(f));
    $('#btnAddSanc')?.addEventListener('click', () => openSancModal(f));
  }

  function openMovModal(f) {
    $('#movSub').textContent = `Funcionario: ${f.nombre} (${f.placa})`;
    $('#movForm').reset();
    $('#movFecha').value = Auth.todayStr();
    $('#movRango').value = f.rango || '';
    $('#movDivision').value = f.division || '';
    $('#movAlert').className = 'alert'; $('#movAlert').innerHTML = '';
    $('#movForm').onsubmit = async (e) => {
      e.preventDefault();
      const tipo = $('#movTipo').value;
      const fecha = $('#movFecha').value;
      const rangoNuevo = $('#movRango').value;
      const divisionNueva = $('#movDivision').value;
      const motivo = $('#movMotivo').value.trim();
      const rec = {
        funcionarioId: f.id, placa: f.placa, nombre: f.nombre,
        tipo, fecha, motivo,
        rangoAnterior: f.rango || '', rangoNuevo: rangoNuevo || f.rango || '',
        divisionAnterior: f.division || '', divisionNueva: divisionNueva || f.division || '',
        registradoPor: user.nombre, registradoPorId: user.id,
        fechaHora: Auth.nowISO()
      };
      rec.detalle = [motivo, rangoNuevo && rangoNuevo !== f.rango ? `Rango: ${f.rango} → ${rangoNuevo}` : '', divisionNueva && divisionNueva !== f.division ? `División: ${App.fmtDivisionShort(f.division)} → ${App.fmtDivisionShort(divisionNueva)}` : ''].filter(Boolean).join(' | ');
      await DB.add('movimientos', rec);

      // Apply changes to funcionario when appropriate (Ministro or jefe de división acting within scope; rank/division changes are institutional - but we still allow recording; only Ministro should change institutional fields globally)
      const patch = {};
      if (Auth.isMinistro(user)) {
        if (rangoNuevo && rangoNuevo !== f.rango) patch.rango = rangoNuevo;
        if (divisionNueva && divisionNueva !== f.division) patch.division = divisionNueva;
        if (tipo === 'Baja') patch.estadoCuenta = 'Suspendida';
        if (tipo === 'Ingreso') patch.estadoCuenta = 'Activa';
      } else {
        // Non-ministers can record movement but not change official rank/division; we log only.
      }
      if (Object.keys(patch).length) await DB.update('funcionarios', f.id, patch);

      await Auth.logAction({
        tipo: 'movimiento',
        descripcion: `Movimiento (${tipo}) para ${f.nombre} (${f.placa}). ${rec.detalle || ''}`.trim(),
        registroAfectado: f.placa,
        usuarioId: user.id, usuarioNombre: user.nombre
      });

      movimientos = await DB.getAll('movimientos');
      funcionarios = await DB.getAll('funcionarios');
      App.closeModal('modalMovimiento');
      renderList(); renderDetail();
      App.showNotice($('#pageAlert'), 'success', 'Movimiento registrado correctamente.' + (!Auth.isMinistro(user) && (rangoNuevo !== f.rango || divisionNueva !== f.division) ? ' Nota: los cambios de rango/división quedan registrados, pero solo el Ministro puede aplicarlos oficialmente al perfil.' : ''));
    };
    App.openModal('modalMovimiento');
  }

  function openSancModal(f) {
    $('#sancSub').textContent = `Funcionario: ${f.nombre} (${f.placa})`;
    $('#sancForm').reset();
    $('#sancFecha').value = Auth.todayStr();
    $('#sancAlert').className = 'alert'; $('#sancAlert').innerHTML = '';
    $('#sancForm').onsubmit = async (e) => {
      e.preventDefault();
      const rec = {
        funcionarioId: f.id, placa: f.placa, nombre: f.nombre, division: f.division,
        tipo: $('#sancTipo').value,
        fecha: $('#sancFecha').value,
        gravedad: $('#sancGravedad').value,
        motivo: $('#sancMotivo').value.trim(),
        registradoPor: user.nombre, registradoPorId: user.id,
        fechaHora: Auth.nowISO()
      };
      await DB.add('sanciones', rec);
      await Auth.logAction({ tipo: 'sancion', descripcion: `Sanción registrada (${rec.tipo}, ${rec.gravedad}) para ${f.nombre} (${f.placa}).`, registroAfectado: f.placa, usuarioId: user.id, usuarioNombre: user.nombre });
      sanciones = await DB.getAll('sanciones');
      App.closeModal('modalSancion');
      renderDetail();
      App.showNotice($('#pageAlert'), 'success', 'Sanción registrada correctamente.');
    };
    App.openModal('modalSancion');
  }

  function openCapModal(f) {
    $('#capSub').textContent = `Funcionario: ${f.nombre} (${f.placa})`;
    $('#capForm').reset();
    $('#capFecha').value = Auth.todayStr();
    $('#capAlert').className = 'alert'; $('#capAlert').innerHTML = '';
    $('#capForm').onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        funcionarioId: f.id, placa: f.placa, funcionarioNombre: f.nombre, division: f.division,
        nombre: $('#capNombre').value.trim(),
        fecha: $('#capFecha').value,
        estado: $('#capEstado').value,
        observaciones: $('#capObs').value.trim(),
        registradoPor: user.nombre, registradoPorId: user.id,
        fechaHora: Auth.nowISO()
      };
      await DB.add('capacitaciones', payload);
      await Auth.logAction({ tipo: 'capacitacion', descripcion: `Capacitación registrada para ${f.nombre} (${f.placa}): ${payload.nombre}.`, registroAfectado: f.placa, usuarioId: user.id, usuarioNombre: user.nombre });
      capacitaciones = await DB.getAll('capacitaciones');
      App.closeModal('modalCap');
      renderDetail();
      App.showNotice($('#pageAlert'), 'success', 'Capacitación registrada correctamente.');
    };
    App.openModal('modalCap');
  }

  $('#q').addEventListener('input', renderList);
  App.bindModalClosers();
  renderList();
  // auto-select from query or first visible
  const pool = visibleFuncionarios();
  if (selectedPlaca && pool.some(f => Auth.normalizePlaca(f.placa) === selectedPlaca)) {
    renderDetail();
  } else if (pool.length) {
    // if officer, auto select self
    if (!canSeeAll && !Auth.isJefeDivision(user)) {
      selectedPlaca = Auth.normalizePlaca(user.placa);
    } else {
      selectedPlaca = Auth.normalizePlaca(pool[0].placa);
    }
    renderList();
    renderDetail();
  } else {
    renderDetail();
  }
  } catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();