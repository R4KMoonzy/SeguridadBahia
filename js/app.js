/**
 * Utilidades compartidas para las páginas internas (layout, UI helpers).
 */
(function () {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  function initials(name) {
    if (!name) return 'FP';
    return name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  function getPageName() {
    const p = window.location.pathname.split('/').pop() || '';
    return p.replace('.html', '');
  }

  function navItemsFor(user) {
    const role = Auth.roleOf(user);
    const items = [
      { section: 'Operaciones' },
      { id: 'dashboard', label: 'Panel general', href: 'dashboard.html', icon: 'home' },
      { id: 'mis-estadisticas', label: 'Mis estadísticas', href: 'mis-estadisticas.html', icon: 'chart' },
      { id: 'turnos', label: 'Control de turnos', href: 'turnos.html', icon: 'clock' },
      { id: 'historial-turnos', label: 'Historial de turnos', href: 'historial-turnos.html', icon: 'history' },
      { section: 'Registro de arrestos' },
      { id: 'arrestos', label: 'Historial de arrestos', href: 'arrestos.html', icon: 'arrest' },
      { id: 'arresto-nuevo', label: 'Nuevo arresto', href: 'arresto-nuevo.html', icon: 'plusfile' },
    ];

    // Supervisión / dirección (altos mandos y jefes)
    if (Auth.isDireccion(user) || Auth.isJefeDivision(user)) {
      items.push({ section: 'Supervisión' });
      items.push({ id: 'panel-director', label: 'Panel de dirección', href: 'panel-director.html', icon: 'report' });
      items.push({ id: 'divisiones', label: 'Divisiones', href: 'divisiones.html', icon: 'shield' });
      items.push({ id: 'funcionarios', label: 'Funcionarios', href: 'funcionarios.html', icon: 'users' });
    } else {
      // Oficial normal: solo consulta de su entorno
      items.push({ section: 'Mi unidad' });
      items.push({ id: 'funcionarios', label: 'Compañeros de unidad', href: 'funcionarios.html', icon: 'users' });
      items.push({ id: 'divisiones', label: 'Mi división', href: 'divisiones.html', icon: 'shield' });
    }

    // Solo Ministro (gestión administrativa completa)
    if (Auth.isMinistro(user)) {
      items.push({ section: 'Administración (Ministro)' });
      items.push({ id: 'admin-funcionarios', label: 'Administración de funcionarios', href: 'admin-funcionarios.html', icon: 'user-plus' });
      items.push({ id: 'admin-accesos', label: 'Administración de accesos', href: 'admin-accesos.html', icon: 'key' });
      items.push({ id: 'bitacora', label: 'Bitácora de auditoría', href: 'bitacora.html', icon: 'log' });
    } else if (Auth.isDireccion(user)) {
      items.push({ section: 'Auditoría' });
      items.push({ id: 'bitacora', label: 'Bitácora de auditoría', href: 'bitacora.html', icon: 'log' });
    }

    items.push({ section: 'Cuenta' });
    items.push({ id: 'mi-perfil', label: 'Mi ficha', href: 'mi-perfil.html', icon: 'user' });

    return items;
  }

  function icon(name) {
    const icons = {
      home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
      users: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      folder: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
      report: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
      bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
      shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2 4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3Z"/></svg>',
      air: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z"/></svg>',
      med: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 6v12M6 12h12"/><rect x="3" y="3" width="18" height="18" rx="4"/></svg>',
      'user-plus': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
      key: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 7a2 2 0 0 1 2 2m4 0a6 6 0 0 1-7.743 5.743L11 17H9v2H7v2H4a1 1 0 0 1-1-1v-2.586a1 1 0 0 1 .293-.707l5.964-5.964A6 6 0 1 1 21 9Z"/></svg>',
      log: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>',
      user: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
      clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
      history: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v5h5"/><path d="M12 7v5l3 3"/></svg>',
      chart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-8"/></svg>',
      arrest: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 7V5a2 2 0 1 1 4 0v2"/><path d="M12 7V5a2 2 0 1 1 4 0v2"/><rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 12h6M9 16h4"/></svg>',
      plusfile: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v6M9 14h6"/></svg>',
      logout: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
      menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
      search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    };
    return icons[name] || icons.shield;
  }

  function renderShell(user, opts) {
    const page = getPageName();
    const title = opts.title || 'Panel';
    const subtitle = opts.subtitle || 'Sistema Centralizado de Control Operativo';
    const items = navItemsFor(user);

    const navHtml = items.map(it => {
      if (it.section) return `<span class="nav-section-label">${Auth.escapeHtml(it.section)}</span>`;
      const active = it.id === page ? 'active' : '';
      return `<a class="nav-item ${active}" href="${it.href}">
        <span class="nav-icon">${icon(it.icon)}</span>
        <span>${Auth.escapeHtml(it.label)}</span>
      </a>`;
    }).join('');

    const fullDate = new Date().toLocaleDateString('es-CR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    return `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <img src="../assets/logofp.png" alt="Fuerza Pública" class="emblem" onerror="this.style.display='none'">
          <div>
            <p class="brand-name">Fuerza Pública</p>
            <span class="brand-sub">Control operativo</span>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Navegación principal">
          ${navHtml}
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-user">
            <div class="avatar">${Auth.escapeHtml(initials(user.nombre))}</div>
            <div class="sidebar-user-info">
              <span class="user-name" title="${Auth.escapeHtml(user.nombre)}">${Auth.escapeHtml(user.nombre)}</span>
              <span class="user-role">${Auth.escapeHtml(user.rango)}</span>
            </div>
          </div>
          <button class="btn-logout" id="btnLogout">
            ${icon('logout')}
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
      <div class="sidebar-overlay" id="sidebarOverlay"></div>

      <div class="main-wrap">
        <header class="topbar">
          <div class="topbar-left">
            <button class="menu-toggle" id="menuToggle" aria-label="Abrir menú">${icon('menu')}</button>
            <div class="topbar-title">
              <h1>${Auth.escapeHtml(title)}</h1>
              <p>${Auth.escapeHtml(subtitle)}</p>
            </div>
          </div>
          <div class="topbar-right">
            <div class="topbar-date">
              <div style="font-weight:600; color:var(--navy); font-size:12px;">${Auth.escapeHtml(user.division || 'Fuerza Pública')}</div>
              <div style="text-transform:capitalize;">${Auth.escapeHtml(fullDate)}</div>
            </div>
          </div>
        </header>
        <main class="page-content" id="pageContent">
          ${opts.content || ''}
        </main>
      </div>
    </div>`;
  }

  function mountShell(user, opts) {
    document.body.classList.add('app-body');
    document.body.innerHTML = renderShell(user, opts);

    // logout
    $('#btnLogout').addEventListener('click', async () => {
      await Auth.logout();
      window.location.href = '../index.html';
    });

    // mobile menu
    const sidebar = $('#sidebar');
    const overlay = $('#sidebarOverlay');
    const toggle = $('#menuToggle');
    function openMenu() { sidebar.classList.add('open'); overlay.classList.add('show'); }
    function closeMenu() { sidebar.classList.remove('open'); overlay.classList.remove('show'); }
    toggle.addEventListener('click', () => sidebar.classList.contains('open') ? closeMenu() : openMenu());
    overlay.addEventListener('click', closeMenu);
    $$('.nav-item', sidebar).forEach(a => a.addEventListener('click', closeMenu));
  }

  // Toast / notices
  function showNotice(container, type, msg) {
    const el = typeof container === 'string' ? $(container) : container;
    if (!el) return;
    el.className = 'alert show alert-' + type;
    el.innerHTML = `<span>${Auth.escapeHtml(msg)}</span>`;
    el.style.display = 'flex';
  }
  function clearNotice(container) {
    const el = typeof container === 'string' ? $(container) : container;
    if (!el) return;
    el.className = 'alert';
    el.innerHTML = '';
    el.style.display = 'none';
  }

  function badgeEstadoCuenta(estado) {
    if (estado === 'Activa') return '<span class="badge badge-success">Activa</span>';
    if (estado === 'Suspendida') return '<span class="badge badge-danger">Suspendida</span>';
    return `<span class="badge badge-neutral">${Auth.escapeHtml(estado || '—')}</span>`;
  }
  function badgeActivacion(estado) {
    if (estado === 'Activada') return '<span class="badge badge-success">Activada</span>';
    if (estado === 'Pendiente') return '<span class="badge badge-warn">Pendiente</span>';
    return `<span class="badge badge-neutral">${Auth.escapeHtml(estado || '—')}</span>`;
  }
  function badgeDivision(div) {
    const map = {
      'Fuerza Pública – Dirección General': 'badge-navy',
      'GAO – Grupo de Apoyo Operacional': 'badge-gold',
      'SVA – Servicio de Vigilancia Aérea': 'badge-navy',
      'UMT – Unidad Médica Táctica': 'badge-success'
    };
    return `<span class="badge ${map[div] || 'badge-neutral'}">${Auth.escapeHtml(div || '—')}</span>`;
  }

  function fmtDivisionShort(div) {
    if (!div) return '—';
    if (div.includes('Dirección General')) return 'Dirección General';
    if (div.startsWith('GAO')) return 'GAO';
    if (div.startsWith('SVA')) return 'SVA';
    if (div.startsWith('UMT')) return 'UMT';
    return div;
  }

  function openModal(id) { const m = document.getElementById(id); if (m) m.classList.add('show'); }
  function closeModal(id) { const m = document.getElementById(id); if (m) m.classList.remove('show'); }
  function bindModalClosers() {
    $$('.modal-overlay').forEach(ov => {
      ov.addEventListener('click', (e) => { if (e.target === ov) ov.classList.remove('show'); });
    });
    $$('.modal-close, [data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = btn.closest('.modal-overlay');
        if (m) m.classList.remove('show');
      });
    });
  }

  function confirmDialog(message) {
    return window.confirm(message);
  }

  function setLoading(btn, loading, text) {
    if (!btn) return;
    if (!btn.dataset.originalText) btn.dataset.originalText = btn.textContent;
    btn.disabled = loading;
    btn.textContent = loading ? text : btn.dataset.originalText;
  }

  function showBootError(err) {
    console.error(err);
    const msg = (err && err.message) ? err.message : 'Error inesperado al cargar el módulo.';
    const detail = (err && err.stack) ? err.stack : String(err || '');
    document.body.classList.add('app-body');
    document.body.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;">
        <div style="max-width:760px;width:100%;background:#fff;border:1px solid #dbe4ee;border-radius:14px;box-shadow:0 8px 28px rgba(15,33,55,.08);overflow:hidden;">
          <div style="padding:22px 24px;border-bottom:1px solid #e8edf3;background:#fbfcfd;">
            <div style="display:flex;align-items:center;gap:14px;">
              <img src="../assets/logofp.png" alt="Logo" style="width:46px;height:46px;" onerror="this.style.display='none'">
              <div>
                <div style="font-size:12px;color:#a8862f;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">Fuerza Pública</div>
                <h2 style="margin:4px 0 0;font-size:22px;color:#0f2137;">No se pudo cargar la página</h2>
              </div>
            </div>
          </div>
          <div style="padding:24px;">
            <p style="margin:0 0 14px;color:#5f6f82;line-height:1.7;">Ocurrió un error al cargar este módulo. Verifique la conexión, la configuración de Firebase/Firestore o los permisos de la base de datos.</p>
            <div style="padding:14px 16px;background:#fbefef;border:1px solid #f0d6d6;border-radius:8px;color:#8f2f2f;font-size:13px;line-height:1.7;">${Auth && Auth.escapeHtml ? Auth.escapeHtml(msg) : String(msg).replace(/</g,'&lt;')}</div>
            <details style="margin-top:14px;">
              <summary style="cursor:pointer;color:#5f6f82;font-size:13px;">Detalle técnico</summary>
              <pre style="margin-top:10px;padding:12px;background:#f7f9fb;border:1px solid #e8edf3;border-radius:8px;overflow:auto;font-size:12px;color:#44576a;white-space:pre-wrap;">${(Auth && Auth.escapeHtml ? Auth.escapeHtml(detail) : String(detail).replace(/</g,'&lt;'))}</pre>
            </details>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px;">
              <a href="dashboard.html" style="display:inline-flex;align-items:center;padding:10px 18px;background:#0f2137;color:#fff;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>Ir al panel</span></a>
              <a href="../index.html" style="display:inline-flex;align-items:center;padding:10px 18px;background:#fff;color:#0f2137;border:1px solid #ccd8e5;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;">Ir al acceso</a>
              <button onclick="location.reload()" style="display:inline-flex;align-items:center;padding:10px 18px;background:#fff;color:#5f6f82;border:1px solid #ccd8e5;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;">Reintentar</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  window.App = {
    $, $$,
    initials, getPageName, renderShell, mountShell, icon,
    showNotice, clearNotice,
    badgeEstadoCuenta, badgeActivacion, badgeDivision, fmtDivisionShort,
    openModal, closeModal, bindModalClosers, confirmDialog, setLoading,
    showBootError
  };

  window.addEventListener('unhandledrejection', function(e){
    // If page is still in loading state, show boot error
    const loading = document.getElementById('app-loading');
    if (loading) {
      e.preventDefault && e.preventDefault();
      showBootError(e.reason || e);
    }
  });
  window.addEventListener('error', function(e){
    const loading = document.getElementById('app-loading');
    if (loading && e.error) {
      showBootError(e.error);
    }
  });
})();
