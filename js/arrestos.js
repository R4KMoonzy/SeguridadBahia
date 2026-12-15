(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage:'../index.html' });
  if(!user) return;

  let arrestos = await DB.getAll('arrestos');

  function scoped(){
    // arrestos visibles por todos los roles autenticados (operativo), pero se puede limitar a división si quieres; aquí mostramos todos para consulta centralizada
    return arrestos;
  }

  const content = `
    <div class="page-header">
      <div>
        <h2>Historial de arrestos</h2>
        <p>Registro centralizado de detenciones. Use el acceso rápido para reincidentes.</p>
      </div>
      <div class="page-header-actions">
        <a class="btn btn-primary" href="arresto-nuevo.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Nuevo arresto</span></a>
      </div>
    </div>

    <div class="grid-2-1 mb-24">
      <div class="card">
        <div class="card-header">
          <div><h3>Acceso rápido a personas ya arrestadas</h3><p>Toque un nombre para abrir un nuevo arresto con la persona prellenada.</p></div>
        </div>
        <div class="card-body" style="padding-bottom:10px;">
          <div class="form-group mb-0">
            <label for="qPersona">Buscar persona arrestada</label>
            <input type="search" id="qPersona" placeholder="Nombre de la persona...">
          </div>
        </div>
        <div style="max-height:260px; overflow:auto; border-top:1px solid var(--line-light);">
          <table class="table" style="min-width:0;">
            <tbody id="personasBody"></tbody>
          </table>
          <div id="personasEmpty" class="table-empty hidden" style="padding:20px;"><p>No hay personas registradas todavía.</p></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div><h3>Resumen</h3><p>Indicadores rápidos.</p></div></div>
        <div class="card-body">
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="flex-between" style="padding-bottom:12px; border-bottom:1px solid var(--line-light);"><span class="small muted">Arrestos registrados</span><strong style="color:var(--navy); font-size:20px;" id="stTotal">0</strong></div>
            <div class="flex-between" style="padding-bottom:12px; border-bottom:1px solid var(--line-light);"><span class="small muted">Personas distintas</span><strong style="color:var(--navy); font-size:20px;" id="stPersonas">0</strong></div>
            <div class="flex-between"><span class="small muted">Reincidentes</span><strong style="color:var(--navy); font-size:20px;" id="stReinc">0</strong></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h3>Listado de registros</h3><p>Historial completo de arrestos.</p></div>
        <div class="small muted" id="countLabel"></div>
      </div>
      <div class="card-body" style="padding-bottom:0;">
        <div class="toolbar" style="margin-bottom:0;">
          <div class="toolbar-left">
            <div class="filter-group search"><label for="q">Buscar</label><input type="search" id="q" placeholder="Persona, registro, oficial o placa..."></div>
            <div class="filter-group"><label for="fDivision">División</label><select id="fDivision"><option value="">Todas las divisiones</option>${Auth.DIVISIONS.map(d=>`<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(App.fmtDivisionShort(d))}</option>`).join('')}</select></div>
            <div class="filter-group"><label for="fDelito">Delito</label><select id="fDelito"><option value="">Todos los delitos</option>${(TurnoShared.DELITOS||[]).map(d=>`<option value="${Auth.escapeHtml(d)}">${Auth.escapeHtml(d)}</option>`).join('')}</select></div>
            <div class="filter-group"><label for="fFecha">Fecha</label><input type="date" id="fFecha"></div>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Registro</th><th>Fecha/Hora</th><th>Persona arrestada</th><th>Motivo</th><th>Oficial</th><th>Acción</th></tr></thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
      <div id="empty" class="table-empty hidden"><p>No hay arrestos con los filtros aplicados.</p></div>
    </div>

    <div class="modal-overlay" id="modalDetalle">
      <div class="modal modal-lg">
        <div class="modal-header">
          <div><h3 id="dCodigo">Registro</h3><p id="dMeta"></p></div>
          <button class="modal-close" data-close-modal aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body" id="dBody"></div>
        <div class="modal-footer">
          <button class="btn btn-outline" data-close-modal><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Cerrar</span></button>
          <a class="btn btn-primary" id="dNuevoLink" href="arresto-nuevo.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg><span>Nuevo arresto de esta persona</span></a>
        </div>
      </div>
    </div>`;

  App.mountShell(user,{title:'Historial de arrestos', subtitle:'Registro centralizado de detenciones', content});
  const $ = (s)=>document.querySelector(s);

  function buildPersonIndex(){
    const map = new Map();
    for(const a of scoped()){
      const key = (a.persona||'').trim().toLowerCase();
      if(!key) continue;
      if(!map.has(key)) map.set(key, { nombre:a.persona, count:0, last:a.fechaHora||'', lastMotivo:a.motivo||'' });
      const item = map.get(key);
      item.count++;
      if((a.fechaHora||'') > (item.last||'')){ item.last=a.fechaHora; item.lastMotivo=a.motivo||''; }
    }
    return Array.from(map.values()).sort((a,b)=> b.count-a.count || a.nombre.localeCompare(b.nombre,'es'));
  }

  function renderPersonas(){
    const term = $('#qPersona').value.trim().toLowerCase();
    let rows = buildPersonIndex();
    if(term) rows = rows.filter(r=>r.nombre.toLowerCase().includes(term));
    $('#stTotal').textContent = scoped().length;
    $('#stPersonas').textContent = buildPersonIndex().length;
    $('#stReinc').textContent = buildPersonIndex().filter(p=>p.count>1).length;
    const body = $('#personasBody');
    if(!rows.length){ body.innerHTML=''; $('#personasEmpty').classList.remove('hidden'); return; }
    $('#personasEmpty').classList.add('hidden');
    body.innerHTML = rows.slice(0,30).map(p=>`
      <tr class="row-select" style="cursor:pointer;" data-persona="${Auth.escapeHtml(p.nombre)}">
        <td style="padding:12px 16px;">
          <span class="cell-main" style="font-size:13px;">${Auth.escapeHtml(p.nombre)}</span>
          <span class="cell-sub">${p.count} arresto(s) · Último: ${Auth.escapeHtml(Auth.fmtDateTime(p.last))} · ${Auth.escapeHtml((p.lastMotivo||'').slice(0,40))}</span>
        </td>
        <td style="text-align:right; padding:12px 16px;"><span class="badge ${p.count>1?'badge-danger':'badge-neutral'}">${p.count>1?'Reincidente':'1 registro'}</span></td>
      </tr>`).join('');
    body.querySelectorAll('[data-persona]').forEach(tr=>tr.addEventListener('click', ()=>{
      const name = tr.getAttribute('data-persona');
      location.href = `arresto-nuevo.html?persona=${encodeURIComponent(name)}`;
    }));
  }

  function getRows(){
    const term=$('#q').value.trim().toLowerCase();
    const div=$('#fDivision').value;
    const fecha=$('#fFecha').value;
    const delito=$('#fDelito').value;
    let rows=scoped();
    if(div) rows=rows.filter(a=>a.division===div);
    if(fecha) rows=rows.filter(a=>(a.fecha|| (a.fechaHora||'').slice(0,10))===fecha);
    if(delito) rows=rows.filter(a=>{
      const list = Array.isArray(a.delitos) ? a.delitos : String(a.motivo||'').split(',').map(s=>s.trim()).filter(Boolean);
      return list.includes(delito) || (a.motivo||'').toLowerCase().includes(delito.toLowerCase());
    });
    if(term) rows=rows.filter(a=>`${a.persona||''} ${a.codigo||''} ${a.oficialNombre||''} ${a.oficialPlaca||''} ${a.motivo||''} ${(Array.isArray(a.delitos)?a.delitos.join(' '):'')}`.toLowerCase().includes(term));
    rows.sort((a,b)=>(b.fechaHora||'').localeCompare(a.fechaHora||''));
    return rows;
  }

  function render(){
    const rows=getRows();
    $('#countLabel').textContent = `${rows.length} registro(s) visibles`;
    const tbody=$('#tbody');
    if(!rows.length){ tbody.innerHTML=''; $('#empty').classList.remove('hidden'); return; }
    $('#empty').classList.add('hidden');
    tbody.innerHTML = rows.map(a=>`
      <tr>
        <td><span class="cell-main">${Auth.escapeHtml(a.codigo||'—')}</span><span class="cell-sub"><span class="badge badge-neutral">${Auth.escapeHtml(TurnoShared.divisionSigla(a.division))}</span></span></td>
        <td style="white-space:nowrap;">${Auth.escapeHtml(Auth.fmtDateTime(a.fechaHora))}</td>
        <td><span class="cell-main">${Auth.escapeHtml(a.persona||'—')}</span></td>
        <td style="min-width:220px;">${Auth.escapeHtml((a.motivo||'').slice(0,90))}${(a.motivo||'').length>90?'…':''}</td>
        <td><span class="cell-main">${Auth.escapeHtml(a.oficialNombre||'—')}</span><span class="cell-sub">${Auth.escapeHtml(a.oficialPlaca||'')} · ${Auth.escapeHtml(a.oficialRango||'')}</span></td>
        <td><button class="btn btn-ghost btn-sm" data-ver="${a.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><span>Ver</span></button></td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-ver]').forEach(btn=>btn.addEventListener('click', ()=>{
      const a = arrestos.find(x=>x.id===btn.dataset.ver);
      if(!a) return;
      $('#dCodigo').textContent = a.codigo || 'Registro';
      $('#dMeta').textContent = `${a.persona||''} · ${Auth.fmtDateTime(a.fechaHora)}`;
      const delitos = Array.isArray(a.delitos) && a.delitos.length ? a.delitos : String(a.motivo||'').split(',').map(s=>s.trim()).filter(Boolean);
      const delitosHtml = delitos.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">${delitos.map(d=>`<span class="badge badge-neutral" style="background:#f4f7fa;">${Auth.escapeHtml(d)}</span>`).join('')}</div>` : Auth.escapeHtml(a.motivo||'—');
      $('#dBody').innerHTML = `
        <div class="detail-grid">
          <div class="detail-item"><span class="detail-label">Código</span><div class="detail-value">${Auth.escapeHtml(a.codigo||'—')}</div></div>
          <div class="detail-item"><span class="detail-label">División</span><div class="detail-value">${Auth.escapeHtml(a.division||'—')}</div></div>
          <div class="detail-item"><span class="detail-label">Persona arrestada</span><div class="detail-value">${Auth.escapeHtml(a.persona||'—')}</div></div>
          <div class="detail-item"><span class="detail-label">Fecha y hora</span><div class="detail-value">${Auth.escapeHtml(Auth.fmtDateTime(a.fechaHora))}</div></div>
          <div class="detail-item"><span class="detail-label">Oficial responsable</span><div class="detail-value">${Auth.escapeHtml(a.oficialNombre||'—')} (${Auth.escapeHtml(a.oficialPlaca||'')})</div></div>
          <div class="detail-item"><span class="detail-label">Rango</span><div class="detail-value">${Auth.escapeHtml(a.oficialRango||'—')}</div></div>
        </div>
        <div class="detail-block"><span class="detail-label">Delitos / motivos</span><div class="detail-value">${delitosHtml}</div></div>
        <div class="detail-block"><span class="detail-label">Descripción de los hechos</span><div class="detail-value" style="white-space:pre-wrap; line-height:1.75;">${Auth.escapeHtml(a.descripcion||'—')}</div></div>
        <div class="detail-block"><span class="detail-label">Observaciones adicionales</span><div class="detail-value" style="white-space:pre-wrap; line-height:1.75;">${Auth.escapeHtml(a.observaciones||'—')}</div></div>
        <div class="info-box muted mt-8">Registro inmutable: no puede eliminarse. Cualquier corrección posterior debe documentarse como un nuevo registro de enmienda en la bitácora administrativa.</div>`;
      $('#dNuevoLink').href = `arresto-nuevo.html?persona=${encodeURIComponent(a.persona||'')}`;
      App.openModal('modalDetalle');
    }));
  }

  $('#qPersona').addEventListener('input', renderPersonas);
  ['q','fDivision','fFecha','fDelito'].forEach(id=>{ const el=$('#'+id); if(!el) return; el.addEventListener('input', render); el.addEventListener('change', render); });
  App.bindModalClosers();
  renderPersonas();
  render();
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
