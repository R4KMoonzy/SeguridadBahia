(async function(){
  try {
  if (!window.TurnoShared) throw new Error('No se cargó el módulo de turnos (turnos-shared.js). Recargue la página.');
  const user = await Auth.requireAuth({ loginPage:'../index.html' });
  if(!user) return;

  const [funcionarios, turnos, arrestos] = await Promise.all([DB.getAll('funcionarios'), DB.getAll('turnos'), DB.getAll('arrestos')]);

  const defsAll = [
    { nombre:'Fuerza Pública – Dirección General', sigla:'DG', desc:'Dirección y supervisión general de la Fuerza Pública. Coordinación institucional y control estratégico.', alcance:'Comando / alcance general' },
    { nombre:'GAO – Grupo de Apoyo Operacional', sigla:'GAO', desc:'Unidad táctica de apoyo operacional para intervenciones de alto riesgo y soporte especializado.', alcance:'Unidad operativa' },
    { nombre:'SVA – Servicio de Vigilancia Aérea', sigla:'SVA', desc:'Unidad de vigilancia aérea, patrullaje y apoyo operativo desde el aire.', alcance:'Unidad operativa' },
    { nombre:'UMT – Unidad Médica Táctica', sigla:'UMT', desc:'Unidad de apoyo médico táctico para atención prehospitalaria y soporte sanitario en operaciones.', alcance:'Unidad operativa' },
  ];
  const canSeeAll = Auth.canSeeAll(user) || Auth.isJefeDivision(user);
  const defs = canSeeAll ? defsAll : defsAll.filter(d => d.nombre === user.division);

  const cards = defs.map(d => {
    const staff = funcionarios.filter(f=>f.division===d.nombre);
    const enServicio = turnos.filter(t=>t.estado==='activo' && t.division===d.nombre).length;
    const arrests = arrestos.filter(a=>a.division===d.nombre).length;
    const rankOrder = (Auth.RANKS||[]).reduce((m,r,i)=> (m[r]=i,m), {});
    const director = staff
      .filter(f => ['Ministro de Seguridad Pública','Comisario','Comisionado','Comandante','Capitán','Intendente','Subintendente'].includes(f.rango))
      .sort((a,b)=> (rankOrder[a.rango] ?? 999) - (rankOrder[b.rango] ?? 999))[0] || null;
    const nomina = staff.slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'','es')).slice(0,5);
    return { ...d, total: staff.length, enServicio, arrests, director, nomina };
  });

  const content = `
    <div class="page-header">
      <div>
        <h2>${canSeeAll ? 'Divisiones' : 'Mi división'}</h2>
        <p>${canSeeAll ? 'Unidades operativas de la Fuerza Pública y su estado de servicio.' : 'Información operativa de su división asignada.'}</p>
      </div>
    </div>

    <div class="grid-2">
      ${cards.map(d => `
        <div class="card">
          <div class="card-header">
            <div>
              <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
                <span class="badge badge-navy">${Auth.escapeHtml(d.sigla)}</span>
                <span class="badge ${d.enServicio>0?'badge-success':'badge-neutral'}">${d.enServicio>0? 'En servicio' : 'Sin turno activo'}</span>
              </div>
              <h3 style="margin:0;">${Auth.escapeHtml(d.nombre)}</h3>
              <p>${Auth.escapeHtml(d.desc)}</p>
            </div>
          </div>
          <div class="card-body">
            <div class="stats-grid" style="grid-template-columns:repeat(3,1fr); margin-bottom:18px;">
              <div style="padding:14px; background:#f8fafc; border:1px solid var(--line-light); border-radius:8px;">
                <span class="stat-label">Funcionarios</span>
                <div style="font-size:24px; font-weight:700; color:var(--navy);">${d.total}</div>
              </div>
              <div style="padding:14px; background:#f8fafc; border:1px solid var(--line-light); border-radius:8px;">
                <span class="stat-label">En servicio</span>
                <div style="font-size:24px; font-weight:700; color:var(--navy);">${d.enServicio}</div>
              </div>
              <div style="padding:14px; background:#f8fafc; border:1px solid var(--line-light); border-radius:8px;">
                <span class="stat-label">Arrestos</span>
                <div style="font-size:24px; font-weight:700; color:var(--navy);">${d.arrests}</div>
              </div>
            </div>

            <div class="detail-block" style="padding-top:0;">
              <span class="detail-label">Dirección asignada</span>
              <div class="detail-value">${d.director ? `${Auth.escapeHtml(d.director.nombre)} <span class="muted">(${Auth.escapeHtml(d.director.rango)})</span>` : '<span class="muted">Sin director asignado</span>'}</div>
            </div>
            <div class="detail-block">
              <span class="detail-label">Nómina (muestra)</span>
              <div class="detail-value">
                ${d.nomina.length ? d.nomina.map(n=>`<div style="padding:4px 0; border-bottom:1px dashed #edf1f5;">${Auth.escapeHtml(n.nombre)} <span class="muted">· ${Auth.escapeHtml(n.placa||'')}</span></div>`).join('') : '<span class="muted">Sin funcionarios registrados.</span>'}
              </div>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
              <a class="btn btn-outline btn-sm" href="turnos.html">Control operativo</a>
              <a class="btn btn-ghost btn-sm" href="funcionarios.html">Ver funcionarios</a>
            </div>
          </div>
        </div>
      `).join('')}
    </div>`;

  App.mountShell(user,{title:'Divisiones', subtitle:'Estructura operativa institucional', content});
} catch (err) {
    if (window.App && App.showBootError) App.showBootError(err);
    else { console.error(err); document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;"><div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:12px;padding:24px;"><h2 style="margin:0 0 10px;color:#0f2137;">Error al cargar</h2><pre style="white-space:pre-wrap;color:#8f2f2f;">'+((err&&err.stack)||err)+'</pre><a href="../index.html">Volver al acceso</a></div></div>'; }
  }
})();
