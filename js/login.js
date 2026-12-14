/**
 * Lógica de la pantalla de acceso (login / activación / recuperación).
 */
(function () {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  function showAlert(type, msg) {
    const el = $('#auth-alert');
    el.className = 'alert show alert-' + (type || 'info');
    el.innerHTML = '<span>' + Auth.escapeHtml(msg) + '</span>';
  }
  function clearAlert() {
    const el = $('#auth-alert');
    el.className = 'alert';
    el.innerHTML = '';
  }

  function setTab(tab) {
    $$('.auth-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.auth-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tab));
    clearAlert();
    // update bottom link
    const linkText = $('#authLinkText');
    const linkAction = $('#authLinkAction');
    if (tab === 'login') {
      linkText.textContent = '¿Problemas para ingresar? ';
      linkAction.textContent = 'Ver opciones de recuperación';
      linkAction.dataset.goto = 'recuperar';
    } else {
      linkText.textContent = '¿Ya tiene una cuenta activa? ';
      linkAction.textContent = 'Iniciar sesión';
      linkAction.dataset.goto = 'login';
    }
  }

  async function redirectIfLogged() {
    const user = await Auth.currentUser();
    if (user) {
      window.location.href = 'pages/dashboard.html';
    }
  }

  function bindTabs() {
    $$('.auth-tab').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });
    $('#authLinkAction').addEventListener('click', (e) => {
      e.preventDefault();
      setTab(e.target.dataset.goto || 'login');
    });
    $('#goAdminLogin').addEventListener('click', () => {
      setTab('login');
      $('#loginPlaca').focus();
      showAlert('info', 'Acceso administrativo: ingrese con su placa y contraseña institucional.');
    });
  }

  function bindPasswordToggles() {
    $$('.toggle-pass').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.setAttribute('aria-label', isPass ? 'Ocultar contraseña' : 'Mostrar contraseña');
      });
    });
  }

  function bindLogin() {
    $('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const placa = $('#loginPlaca').value;
      const password = $('#loginPassword').value;
      const btn = $('#btnLogin');
      btn.disabled = true;
      btn.textContent = 'Verificando...';
      try {
        await Auth.login(placa, password);
        showAlert('success', 'Acceso concedido. Redirigiendo al panel...');
        setTimeout(() => { window.location.href = 'pages/dashboard.html'; }, 500);
      } catch (err) {
        showAlert('error', err.message || 'No se pudo iniciar sesión.');
        btn.disabled = false;
        btn.textContent = 'Ingresar al sistema';
      }
    });
  }

  function bindActivation() {
    $('#activateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const placa = $('#actPlaca').value;
      const codigo = $('#actCodigo').value;
      const pass1 = $('#actPassword').value;
      const pass2 = $('#actPassword2').value;
      if ((pass1 || pass2) && pass1 !== pass2) {
        showAlert('error', 'Las contraseñas no coinciden.');
        return;
      }
      const btn = $('#btnActivate');
      btn.disabled = true;
      btn.textContent = 'Verificando...';
      try {
        const res = await Auth.activateAccount(placa, codigo, pass1);
        if (res && res.passwordSet) {
          showAlert('success', 'Cuenta activada correctamente. Ya puede iniciar sesión con su placa y la contraseña definida.');
        } else {
          showAlert('success', 'Código verificado correctamente. La cuenta quedó vinculada. El Ministro debe asignar la contraseña inicial desde Administración de Accesos para habilitar el ingreso.');
        }
        $('#activateForm').reset();
        setTimeout(() => setTab('login'), 1800);
      } catch (err) {
        showAlert('error', err.message || 'No se pudo activar la cuenta.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Verificar / Activar cuenta';
      }
    });
  }

  async function setupCheck() {
    const box = $('#setupBox');
    const loginForm = $('#loginForm');
    try {
      const hasUsers = await Auth.hasAnyUser();
      if (!hasUsers) {
        box.classList.remove('hidden');
        loginForm.querySelector('button[type="submit"]').disabled = true;
        showAlert('info', 'Sistema sin inicializar. Cree la cuenta inicial del Ministro para continuar.');
      } else {
        box.classList.add('hidden');
        loginForm.querySelector('button[type="submit"]').disabled = false;
      }
    } catch (err) {
      // If DB check fails (e.g. firestore rules), keep login visible but show message
      showAlert('error', 'No se pudo conectar a la base de datos. Revise la configuración de Firebase/Firestore y las reglas de acceso.');
      console.error(err);
    }
  }

  function bindSetup() {
    const form = $('#setupForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const nombre = $('#setupNombre').value.trim();
      const placa = $('#setupPlaca').value.trim();
      const password = $('#setupPassword').value;
      const btn = $('#btnSetup');
      btn.disabled = true;
      btn.textContent = 'Creando cuenta...';
      try {
        await Auth.bootstrapMinister({ nombre, placa, password });
        showAlert('success', 'Cuenta inicial creada correctamente. Ya puede iniciar sesión.');
        form.reset();
        await setupCheck();
      } catch (err) {
        showAlert('error', err.message || 'No se pudo crear la cuenta inicial.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Crear cuenta inicial del Ministro';
      }
    });
  }

  function showSeedHint() {
    // Sin cuentas de ejemplo públicas. Si la base está vacía, se muestra formulario de inicialización.
  }

  document.addEventListener('DOMContentLoaded', async () => {
    bindTabs();
    bindPasswordToggles();
    bindLogin();
    bindActivation();
    bindSetup();
    try {
      await redirectIfLogged();
      await setupCheck();
    } catch (e) {
      console.error(e);
      showAlert('error', 'No se pudo inicializar la pantalla de acceso. Verifique la conexión y la configuración de Firebase/Firestore.');
    }
  });
})();
