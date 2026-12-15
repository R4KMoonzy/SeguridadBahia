(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage:'../index.html' });
  if(!user) return;

  const params = new URLSearchParams(location.search);
  const presetPersona = (params.get('persona') || '').trim();
  let arrestos = await DB.getAll('arrestos');

  const prev = presetPersona ? arrestos.filter(a => (a.persona||'').trim().toLowerCase() === presetPersona.toLowerCase()).sort((a,b)=>(b.fechaHora||'').localeCompare(a.fechaHora||'')) : [];

  const content = `
    <div class="page-header">
      <div>
        <h2>Nuevo arresto</h2>
        <p>El registro genera un número consecutivo único y queda vinculado a la ficha del funcionario.</p>
      </div>
      <div class="page-header-actions">
        <a class="btn btn-outline" href="arrestos.html">← Historial</a>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="grid-2-1">
      <div class="card">
        <div class="card-header">
          <div><h3>Formulario de registro</h3><p>Complete los campos obligatorios (*).</p></div>
        </div>
        <form id="form">
          <div class="card-body">
            ${prev.length ? `
              <div class="alert alert-warn show" style="margin-bottom:18px;">
                <span><strong>Antecedentes rápidos:</strong> ${Auth.escapeHtml(presetPersona)} registra ${prev.length} arresto(s) previo(s). Último: ${Auth.escapeHtml(Auth.fmtDateTime(prev[0].fechaHora))} · Motivo: ${Auth.escapeHtml(prev[0].motivo || '—')}.</span>
              </div>` : ''}

            <div class="form-group">
              <label for="persona">Persona arrestada *</label>
              <input type="text" id="persona" required placeholder="Nombre completo de la persona arrestada" value="${Auth.escapeHtml(presetPersona)}">
              <p class="hint">Si llegó desde acceso rápido, el nombre ya viene prellenado.</p>
            </div>
            <div class="form-group">
              <label for="delitoSearch">Delitos / motivos del arresto *</label>
              <div class="delito-picker">
                <div class="input-wrap" style="margin-bottom:10px;">
                  <span class="input-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span>
                  <input type="search" id="delitoSearch" placeholder="Buscar delito (ej: robo, agresión, drogas...)">
                </div>
                <div class="delito-selected" id="delitosSelected">
                  <span class="small muted" id="delitosEmpty">No has seleccionado delitos todavía.</span>
                </div>
                <div class="delito-list" id="delitosList"></div>
                <p class="hint" style="margin-top:8px;">Selecciona uno o varios delitos. Puedes buscar y agregar varios.</p>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="fecha">Fecha del arresto *</label>
                <input type="date" id="fecha" required>
              </div>
              <div class="form-group">
                <label for="hora">Hora del arresto *</label>
                <input type="time" id="hora" required>
              </div>
            </div>
            <div class="form-group">
              <label for="descripcion">Descripción de los hechos *</label>
              <textarea id="descripcion" rows="5" required placeholder="Relate de forma cronológica el procedimiento, lugar y circunstancias..."></textarea>
            </div>
            <div class="form-group mb-0">
              <label for="observaciones">Observaciones adicionales (opcional)</label>
              <textarea id="observaciones" rows="3" placeholder="Evidencia, testigos, traslado u otros datos relevantes..."></textarea>
            </div>
          </div>
          <div class="card-footer" style="display:flex; justify-content:flex-end; gap:10px;">
            <a class="btn btn-ghost" href="arrestos.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cancelar</span></a>
            <button type="submit" class="btn btn-primary" id="btnSave"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Registrar arresto</span></button>
          </div>
        </form>
      </div>

      <div style="display:flex; flex-direction:column; gap:18px;">
        <div class="card">
          <div class="card-header"><div><h3>Oficial responsable</h3><p>Usuario que registra el arresto.</p></div></div>
          <div class="card-body">
            <div class="detail-block" style="padding-top:0;"><span class="detail-label">Nombre</span><div class="detail-value">${Auth.escapeHtml(user.nombre||'—')}</div></div>
            <div class="detail-block"><span class="detail-label">Placa</span><div class="detail-value">${Auth.escapeHtml(user.placa||'—')}</div></div>
            <div class="detail-block"><span class="detail-label">Rango</span><div class="detail-value">${Auth.escapeHtml(user.rango||'—')}</div></div>
            <div class="detail-block" style="border-bottom:none; padding-bottom:0;"><span class="detail-label">División</span><div class="detail-value">${Auth.escapeHtml(user.division||'—')}</div></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h3>Integridad del registro</h3></div></div>
          <div class="card-body">
            <div class="info-box gold">
              Una vez creado, el registro no puede eliminarse. Cualquier corrección posterior exige un motivo y queda documentada en el historial de modificaciones (bitácora).
            </div>
            <div class="info-box muted mt-16">
              <strong>Referencia:</strong> el registro queda vinculado al funcionario autenticado, su placa, rango y división al momento de guardarlo.
            </div>
          </div>
        </div>
      </div>
    </div>`;

  App.mountShell(user,{title:'Nuevo arresto', subtitle:'Registro de detención', content});
  const $ = (s)=>document.querySelector(s);

  // defaults
  const now = new Date();
  $('#fecha').value = Auth.todayStr();
  const pad=n=>String(n).padStart(2,'0');
  $('#hora').value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  // Delitos (selección múltiple)
  const selected = new Set();
  const DELITOS = TurnoShared.DELITOS || [];
  function renderDelitos(){
    const term = ($('#delitoSearch').value || '').trim().toLowerCase();
    const list = $('#delitosList');
    const filtered = DELITOS.filter(d => !term || d.toLowerCase().includes(term));
    list.innerHTML = filtered.map(d => {
      const on = selected.has(d);
      return `<button type="button" class="delito-item ${on?'selected':''}" data-delito="${Auth.escapeHtml(d)}">
        <span class="delito-check">${on ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>' : ''}</span>
        <span>${Auth.escapeHtml(d)}</span>
      </button>`;
    }).join('') || `<div class="small muted" style="padding:12px;">No se encontraron delitos con esa búsqueda.</div>`;

    list.querySelectorAll('[data-delito]').forEach(btn => btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-delito');
      // decode html entities by finding original
      const real = DELITOS.find(x => Auth.escapeHtml(x) === d) || d;
      if (selected.has(real)) selected.delete(real); else selected.add(real);
      renderDelitos();
      renderSelected();
    }));
  }
  function renderSelected(){
    const wrap = $('#delitosSelected');
    const items = Array.from(selected);
    if (!items.length) {
      wrap.innerHTML = '<span class="small muted" id="delitosEmpty">No has seleccionado delitos todavía.</span>';
      return;
    }
    wrap.innerHTML = items.map(d => `
      <span class="delito-tag">
        <span>${Auth.escapeHtml(d)}</span>
        <button type="button" class="delito-tag-x" data-remove-delito="${Auth.escapeHtml(d)}" aria-label="Quitar">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </span>`).join('');
    wrap.querySelectorAll('[data-remove-delito]').forEach(b => b.addEventListener('click', () => {
      const d = b.getAttribute('data-remove-delito');
      const real = DELITOS.find(x => Auth.escapeHtml(x) === d) || d;
      selected.delete(real);
      renderDelitos();
      renderSelected();
    }));
  }
  $('#delitoSearch').addEventListener('input', renderDelitos);
  renderDelitos();
  renderSelected();

  $('#form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const persona = TurnoShared.normalizeName($('#persona').value);
    const delitos = Array.from(selected);
    const motivo = delitos.join(', ');
    const fecha = $('#fecha').value;
    const hora = $('#hora').value;
    const descripcion = $('#descripcion').value.trim();
    const observaciones = $('#observaciones').value.trim();
    if(!persona || !delitos.length || !fecha || !hora || !descripcion){
      App.showNotice('#pageAlert','error','Complete todos los campos obligatorios (*) y seleccione al menos un delito.');
      return;
    }
    const btn = $('#btnSave');
    App.setLoading(btn, true, 'Guardando...');
    try{
      const numero = await TurnoShared.nextArrestNumber();
      const codigo = TurnoShared.arrestCodeFromNumber(numero);
      const fechaHora = new Date(`${fecha}T${hora}:00`).toISOString();
      const rec = {
        numero,
        codigo,
        persona,
        personaKey: persona.toLowerCase(),
        motivo,
        delitos,
        fecha,
        hora,
        fechaHora,
        descripcion,
        observaciones,
        division: user.division || '',
        divisionSigla: TurnoShared.divisionSigla(user.division || ''),
        oficialId: user.id,
        oficialNombre: user.nombre,
        oficialPlaca: user.placa,
        oficialRango: user.rango,
        createdAt: Auth.nowISO()
      };
      await DB.add('arrestos', rec);
      await Auth.logAction({ tipo:'arresto', descripcion:`Arresto registrado ${codigo}: ${persona}. Motivo: ${motivo}.`, registroAfectado: codigo, usuarioId:user.id, usuarioNombre:user.nombre });
      App.showNotice('#pageAlert','success',`Arresto ${codigo} registrado correctamente. Redirigiendo...`);
      setTimeout(()=>{ window.location.href = 'arrestos.html'; }, 900);
    }catch(err){
      console.error(err);
      App.showNotice('#pageAlert','error', err.message || 'No se pudo registrar el arresto.');
      App.setLoading(btn,false);
      btn.textContent='Registrar arresto';
    }
  });
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
