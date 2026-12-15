(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage: '../index.html' });
  if(!user) return;

  let [turnos, funcionarios] = await Promise.all([DB.getAll('turnos'), DB.getAll('funcionarios')]);
  const canSeeAll = Auth.canSeeAll(user) || Auth.isJefeDivision(user); // jefes ven su ámbito en listados generales según página
  const isBoss = Auth.isDireccion(user) || Auth.isJefeDivision(user) || Auth.isMinistro(user);

  function scopedTurnos(){
    if(Auth.canSeeAll(user)) return turnos;
    if(Auth.isJefeDivision(user)) return turnos.filter(t => t.division === user.division);
    // oficiales: ven propios y activos de su división (para contexto), pero control principal sobre propios
    return turnos.filter(t => t.funcionarioId === user.id || t.division === user.division);
  }

  const content = `
    <div class="page-header">
      <div>
        <h2>Control de turnos</h2>
        <p>Gestione entradas y salidas en tiempo real. El estado se refleja en todo el sistema.</p>
      </div>
      <div class="page-header-actions">
        <span class="badge badge-navy" id="liveClock" style="padding:8px 12px;">—</span>
      </div>
    </div>

    <div id="pageAlert" class="alert" style="margin-bottom:18px;"></div>

    <div class="card mb-24">
      <div class="card-body">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search">
              <label for="q">Buscar</label>
              <input type="search" id="q" placeholder="Nombre de funcionario o placa">
            </div>
            <div class="filter-group">
              <label for="fDivision">División</label>
              <select id="fDivision">
                <option value="">Todas las divisiones</option>
                ${Auth.DIVISIONS.map(d=>`<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(d)}</option>`).join('')}
              </select>
            </div>
            <div class="filter-group">
              <label for="fFecha">Fecha</label>
              <input type="date" id="fFecha">
            </div>
            <div class="filter-group">
              <label for="fEstado">Estado</label>
              <select id="fEstado">
                <option value="">Todos los estados</option>
                <option value="activo">En servicio</option>
                <option value="finalizado">Fuera de servicio</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card mb-24">
      <div class="card-header">
        <div>
          <h3>En servicio</h3>
          <p>Funcionarios con turno activo en este momento.</p>
        </div>
        <span class="badge badge-success" id="countActivos">0</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Funcionario</th><th>División</th><th>Inicio</th><th>Duración actual</th><th>Estado</th><th>Acción</th></tr></thead>
          <tbody id="tbodyActivos"></tbody>
        </table>
      </div>
      <div id="emptyActivos" class="table-empty hidden"><p>No hay funcionarios en servicio con los filtros aplicados.</p></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Fuera de servicio</h3>
          <p>Turnos finalizados registrados.</p>
        </div>
        <span class="small muted" id="countFinalizados">0</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Funcionario</th><th>División</th><th>Inicio</th><th>Finalización</th><th>Duración</th><th>Estado</th></tr></thead>
          <tbody id="tbodyFin"></tbody>
        </table>
      </div>
      <div id="emptyFin" class="table-empty hidden"><p>No hay turnos finalizados con los filtros aplicados.</p></div>
    </div>
  `;

  App.mountShell(user, { title: 'Control de turnos', subtitle: 'Operaciones en tiempo real', content });
  const $ = (s)=>document.querySelector(s);

  if(!Auth.canSeeAll(user) && Auth.isJefeDivision(user)){
    $('#fDivision').value = user.division;
    $('#fDivision').disabled = true;
  }
  if(!Auth.canSeeAll(user) && !Auth.isJefeDivision(user)){
    // oficial: limitar a su división por defecto (puede ver activos de su división)
    $('#fDivision').value = user.division;
    $('#fDivision').disabled = true;
  }

  function matchFilters(t){
    const term = $('#q').value.trim().toLowerCase();
    const div = $('#fDivision').value;
    const fecha = $('#fFecha').value;
    const estado = $('#fEstado').value;
    if(div && t.division !== div) return false;
    if(estado && t.estado !== estado) return false;
    if(fecha){
      const d = (t.inicio||'').slice(0,10);
      if(d !== fecha) return false;
    }
    if(term){
      const hay = `${t.nombre||''} ${t.placa||''} ${t.rango||''}`.toLowerCase();
      if(!hay.includes(term)) return false;
    }
    return true;
  }

  function render(){
    const rows = scopedTurnos().filter(matchFilters).sort((a,b)=>(b.inicio||'').localeCompare(a.inicio||''));
    const activos = rows.filter(t=>t.estado==='activo');
    const fin = rows.filter(t=>t.estado!=='activo');

    $('#countActivos').textContent = String(activos.length);
    $('#countFinalizados').textContent = `${fin.length} registro(s)`;

    const tbodyA = $('#tbodyActivos');
    if(!activos.length){ tbodyA.innerHTML=''; $('#emptyActivos').classList.remove('hidden'); }
    else {
      $('#emptyActivos').classList.add('hidden');
      tbodyA.innerHTML = activos.map(t=>{
        const dur = TurnoShared.fmtDur(TurnoShared.diffMs(t.inicio, new Date().toISOString()));
        const isOwner = t.funcionarioId === user.id;
        const canEnd = isOwner || Auth.hasAdminAccess(user); // solo el oficial que lo activó o un alto mando
        return `<tr>
          <td><span class="cell-main">${Auth.escapeHtml(t.nombre||'—')}</span><span class="cell-sub">${Auth.escapeHtml(t.placa||'')} · ${Auth.escapeHtml(t.rango||'')}</span></td>
          <td><span class="badge badge-navy">${Auth.escapeHtml(TurnoShared.divisionSigla(t.division))}</span> <span class="small muted">${Auth.escapeHtml(App.fmtDivisionShort(t.division))}</span></td>
          <td>${Auth.escapeHtml(Auth.fmtDateTime(t.inicio))}</td>
          <td style="font-weight:700; color:var(--navy);">${Auth.escapeHtml(dur)}</td>
          <td><span class="badge badge-success">En servicio</span></td>
          <td>${canEnd ? `<button class="btn btn-danger btn-sm" data-end="${t.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9 9h6v6H9z"/></svg><span>${isOwner ? 'Finalizar mi turno' : 'Finalizar turno (alto mando)'}</span></button>` : '<span class="muted small">Solo el oficial</span>'}</td>
        </tr>`;
      }).join('');
      tbodyA.querySelectorAll('[data-end]').forEach(btn=>btn.addEventListener('click', ()=>endTurno(btn.dataset.end)));
    }

    const tbodyF = $('#tbodyFin');
    if(!fin.length){ tbodyF.innerHTML=''; $('#emptyFin').classList.remove('hidden'); }
    else {
      $('#emptyFin').classList.add('hidden');
      tbodyF.innerHTML = fin.map(t=>`
        <tr>
          <td><span class="cell-main">${Auth.escapeHtml(t.nombre||'—')}</span><span class="cell-sub">${Auth.escapeHtml(t.placa||'')} · ${Auth.escapeHtml(t.rango||'')}</span></td>
          <td><span class="badge badge-neutral">${Auth.escapeHtml(TurnoShared.divisionSigla(t.division))}</span> <span class="small muted">${Auth.escapeHtml(App.fmtDivisionShort(t.division))}</span></td>
          <td>${Auth.escapeHtml(Auth.fmtDateTime(t.inicio))}</td>
          <td>${Auth.escapeHtml(Auth.fmtDateTime(t.fin))}</td>
          <td style="font-weight:600; color:var(--navy);">${Auth.escapeHtml(t.duracionTexto || TurnoShared.fmtDur(t.duracionMs))}</td>
          <td><span class="badge badge-neutral">Fuera de servicio</span></td>
        </tr>`).join('');
    }
  }

  async function endTurno(id){
    const t = turnos.find(x=>x.id===id);
    if(!t) return;
    const isOwner = t.funcionarioId === user.id;
    const canEnd = isOwner || Auth.hasAdminAccess(user);
    if(!canEnd){
      App.showNotice('#pageAlert','error','Solo el oficial que activó el turno o un alto mando puede finalizarlo.');
      return;
    }
    const label = isOwner ? 'tu turno' : `el turno de ${t.nombre} (${t.placa})`;
    if(!confirm(`¿Finalizar ${label}?`)) return;
    const fin = new Date().toISOString();
    const durMs = TurnoShared.diffMs(t.inicio, fin);
    await DB.update('turnos', id, { estado:'finalizado', fin, duracionMs: durMs, duracionTexto: TurnoShared.fmtDur(durMs), finalizadoPor: user.nombre, finalizadoPorId: user.id });
    await Auth.logAction({ tipo:'turno', descripcion:`Turno finalizado: ${t.nombre} (${t.placa}). Duración: ${TurnoShared.fmtDur(durMs)}. Finalizado por: ${user.nombre} (${user.placa||'—'}).`, registroAfectado:t.placa, usuarioId:user.id, usuarioNombre:user.nombre });
    turnos = await DB.getAll('turnos');
    render();
    App.showNotice('#pageAlert','success','Turno finalizado correctamente.');
  }

  ['q','fDivision','fFecha','fEstado'].forEach(id=>$('#'+id).addEventListener('input', render));
  $('#fDivision').addEventListener('change', render);
  $('#fEstado').addEventListener('change', render);

  function tick(){ $('#liveClock').textContent = new Date().toLocaleString('es-CR',{dateStyle:'medium', timeStyle:'short'}); }
  tick(); setInterval(tick, 1000);
  // refresh durations every 30s
  setInterval(render, 30000);

  render();
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
