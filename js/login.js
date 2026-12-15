/**
 * Lógica de la pantalla de acceso (login / activación / recuperación).
 */
(function () {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  let loginMode = 'personal'; // 'personal' (placa) | 'admin' (correo)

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
    const linkText = $('#authLinkText');
    const linkAction = $('#authLinkAction');
    if (tab === 'login') {
      linkText.textContent = '¿Problemas para ingresar? ';
      linkAction.textContent = 'Ver opciones de ayuda';
      linkAction.dataset.goto = 'recuperar';
    } else {
      linkText.textContent = '¿Ya tiene una cuenta activa? ';
      linkAction.textContent = 'Iniciar sesión';
      linkAction.dataset.goto = 'login';
    }
  }

  function setLoginMode(mode) {
    loginMode = mode === 'admin' ? 'admin' : 'personal';
    $$('.mode-btn').forEach(b => {
      const active = b.dataset.mode === loginMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const personal = $('#loginPersonalFields');
    const admin = $('#loginAdminFields');
    const placa = $('#loginPlaca');
    const email = $('#loginEmail');
    const btnText = $('#btnLoginText');
    const subtitle = $('#loginSubtitle');
    if (loginMode === 'admin') {
      personal.classList.add('hidden');
      admin.classList.remove('hidden');
      placa.required = false;
      placa.disabled = true;
      placa.value = '';
      email.required = true;
      email.disabled = false;
      btnText.textContent = 'Ingresar como alto mando';
      if (subtitle) subtitle.innerHTML = 'Modo administrativo: use su <strong>correo institucional</strong> y contraseña. Solo altos mandos designados por el Ministro.';
    } else {
      personal.classList.remove('hidden');
      admin.classList.add('hidden');
      placa.required = true;
      placa.disabled = false;
      email.required = false;
      email.disabled = true;
      email.value = '';
      btnText.textContent = 'Ingresar al sistema';
      if (subtitle) subtitle.innerHTML = 'Identifíquese con su <strong>placa</strong> y contraseña. Si es alto mando, use <strong>Acceso administrativo</strong>.';
    }
    clearAlert();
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
    $$('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        setLoginMode(btn.dataset.mode);
        setTab('login');
      });
    });
    $('#goAdminLogin').addEventListener('click', () => {
      setTab('login');
      setLoginMode('admin');
      $('#loginEmail').focus();
      showAlert('info', 'Acceso administrativo: ingrese con su correo institucional autorizado y su contraseña.');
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
      const identifier = loginMode === 'admin' ? $('#loginEmail').value : $('#loginPlaca').value;
      const password = $('#loginPassword').value;
      const btn = $('#btnLogin');
      const btnText = $('#btnLoginText');
      btn.disabled = true;
      btnText.textContent = 'Verificando...';
      try {
        await Auth.login(identifier, password, { mode: loginMode === 'admin' ? 'admin' : 'placa' });
        showAlert('success', 'Acceso concedido. Redirigiendo al panel...');
        setTimeout(() => { window.location.href = 'pages/dashboard.html'; }, 500);
      } catch (err) {
        showAlert('error', err.message || 'No se pudo iniciar sesión.');
        btn.disabled = false;
        btnText.textContent = loginMode === 'admin' ? 'Ingresar como alto mando' : 'Ingresar al sistema';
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
      const correo = ($('#setupCorreo') ? $('#setupCorreo').value.trim() : '');
      const password = $('#setupPassword').value;
      const btn = $('#btnSetup');
      btn.disabled = true;
      btn.textContent = 'Creando cuenta...';
      try {
        await Auth.bootstrapMinister({ nombre, placa, correo, password });
        showAlert('success', 'Cuenta inicial creada correctamente. Ya puede iniciar sesión (personal por placa o administrativo por correo).');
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

  document.addEventListener('DOMContentLoaded', async () => {
    bindTabs();
    bindPasswordToggles();
    bindLogin();
    bindActivation();
    bindSetup();
    setLoginMode('personal');
    try {
      await redirectIfLogged();
      await setupCheck();
    } catch (e) {
      console.error(e);
      showAlert('error', 'No se pudo inicializar la pantalla de acceso. Verifique la conexión y la configuración de Firebase/Firestore.');
    }
  });
})();
