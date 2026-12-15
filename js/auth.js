/**
 * Autenticación, sesiones, permisos y utilidades de seguridad.
 * - Contraseñas: hash SHA-256 con sal (nunca texto plano).
 * - Sesión: sessionStorage (sesión del navegador) + registro de sesión activa.
 * - Activación: código de un solo uso.
 */
(function () {
  const SESSION_KEY = 'fp_session';
  const DIVISIONS = [
    'Fuerza Pública – Dirección General',
    'GAO – Grupo de Apoyo Operacional',
    'SVA – Servicio de Vigilancia Aérea',
    'UMT – Unidad Médica Táctica'
  ];
  // Jerarquía oficial Fuerza Pública (de mayor a menor) + autoridad ministerial del sistema
  const RANKS = [
    'Ministro de Seguridad Pública',
    'Comisario',
    'Comisionado',
    'Comandante',
    'Capitán',
    'Intendente',
    'Subintendente',
    'Sargento',
    'Inspector',
    'Agente 1',
    'Agente 2'
  ];

  function nowISO() { return new Date().toISOString(); }
  function fmtDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' });
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-CR', { dateStyle: 'medium' });
  }
  function todayStr() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
  }
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function randomCode(len) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    const arr = new Uint32Array(len);
    (window.crypto || window.msCrypto).getRandomValues(arr);
    for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
    return out;
  }
  function generateActivationCode() {
    // Formato: FP-XXXX-XXXX
    return 'FP-' + randomCode(4) + '-' + randomCode(4);
  }
  function generateTempPassword() {
    // legible pero robusta
    return 'Fp-' + randomCode(4) + '-' + randomCode(4);
  }
  function generateSalt() {
    const arr = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function sha256(text) {
    // Web Crypto (secure context). Fallback for file:// local use.
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      try {
        const enc = new TextEncoder().encode(text);
        const buf = await crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        // fall through to fallback
      }
    }
    // Fallback (non-crypto, for local/offline demo only). Still stores hashed value, not plain text.
    // FNV-1a 256-bit-ish expansion for deterministic hashing in non-secure contexts.
    function fnv1a(str, seed){
      let h = 2166136261 ^ seed;
      for (let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h>>>0).toString(16).padStart(8,'0');
    }
    let out = '';
    for (let s=0; s<8; s++) out += fnv1a(text + '|' + s, s * 1013904223);
    return out;
  }
  async function hashPassword(password, salt) {
    return await sha256(salt + '::' + password);
  }
  async function verifyPassword(password, salt, hash) {
    if (!salt || !hash) return false;
    const h = await hashPassword(password, salt);
    return h === hash;
  }

  function normalizePlaca(p) {
    return String(p || '').trim().toUpperCase().replace(/\s+/g, '');
  }
  function normalizeEmail(e) {
    return String(e || '').trim().toLowerCase();
  }

  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; }
  }
  function setSession(sess) { sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess)); }
  function clearSession() { sessionStorage.removeItem(SESSION_KEY); }

  async function currentUser() {
    const sess = getSession();
    if (!sess || !sess.userId) return null;
    const user = await DB.getById('funcionarios', sess.userId);
    if (!user) { clearSession(); return null; }
    if (user.estadoCuenta !== 'Activa') { clearSession(); return null; }
    return user;
  }

  function roleOf(user) {
    if (!user) return 'none';
    if (user.rango === 'Ministro de Seguridad Pública') return 'ministro';
    if (hasAdminAccess(user)) return 'alto_mando';
    // Jerarquía operativa (mandos intermedios)
    const jefes = new Set(['Comisario','Comisionado','Comandante','Capitán','Intendente','Subintendente']);
    if (jefes.has(user.rango)) return 'jefe_division';
    return 'oficial';
  }
  function isMinistro(user) { return roleOf(user) === 'ministro'; }
  function hasAdminAccess(user) {
    if (!user) return false;
    if (isMinistro(user)) return true;
    // Acceso administrativo SOLO por designación explícita del Ministro
    if (user.accesoAdministrativo === true) return true;
    // Compatibilidad con registros antiguos ya existentes
    if (user.rango === 'Director General' || user.rango === 'Subdirector General') return true;
    return false;
  }
  function isAltoMando(user) { return hasAdminAccess(user); }
  function isDireccion(user) { return hasAdminAccess(user); }
  function isJefeDivision(user) { return roleOf(user) === 'jefe_division'; }

  function canSeeAll(user) { return isDireccion(user); }
  function canManageDivision(user, division) {
    if (isDireccion(user)) return true;
    if (isJefeDivision(user)) return user.division === division;
    return false;
  }
  function canManageOfficers(user) { return isMinistro(user); }
  function canManageAccess(user) { return isMinistro(user); }
  function canManagePersonnel(user) { return hasAdminAccess(user); }
  function canViewDiscipline(user) {
    // Acceso disciplinario sensible: Ministro o altos mandos designados
    return hasAdminAccess(user);
  }

  async function logAction(action) {
    // action: {tipo, descripcion, registroAfectado, usuarioId, usuarioNombre}
    const sess = getSession();
    const entry = {
      tipo: action.tipo || 'modificacion',
      descripcion: action.descripcion || '',
      registroAfectado: action.registroAfectado || '',
      usuarioId: action.usuarioId || (sess && sess.userId) || '',
      usuarioNombre: action.usuarioNombre || (sess && sess.nombre) || 'Sistema',
      fechaHora: nowISO()
    };
    try { await DB.add('bitacora', entry); } catch (e) { console.warn('No se pudo registrar bitácora', e); }
  }

  async function login(identifier, password, opts) {
    const mode = opts && opts.mode ? opts.mode : 'placa';
    const raw = String(identifier || '').trim();
    if (!raw || !password) {
      throw new Error(mode === 'admin' ? 'Ingrese su correo institucional y contraseña.' : 'Ingrese su número de placa y contraseña.');
    }

    let user = null;
    if (mode === 'admin') {
      const email = normalizeEmail(raw);
      const all = await DB.getAll('funcionarios');
      user = (all || []).find(u => normalizeEmail(u.correo) === email) || null;
      if (!user) throw new Error('Credenciales administrativas inválidas o correo no autorizado.');
      if (!hasAdminAccess(user)) throw new Error('Este acceso administrativo es exclusivo para altos mandos designados por el Ministro.');
    } else {
      const p = normalizePlaca(raw);
      user = await DB.findOne('funcionarios', 'placa', p);
      if (!user) throw new Error('Credenciales inválidas o cuenta no autorizada.');
    }

    if (user.estadoCuenta === 'Suspendida') throw new Error('La cuenta se encuentra suspendida. Contacte al Ministro de Seguridad Pública.');
    if (user.estadoActivacion !== 'Activada') throw new Error('La cuenta no ha sido activada. Utilice su código de activación.');
    if (!user.passwordHash || !user.passwordSalt) throw new Error('La cuenta no tiene una contraseña asignada. Contacte al Ministro.');
    const ok = await verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!ok) throw new Error(mode === 'admin' ? 'Credenciales administrativas inválidas o correo no autorizado.' : 'Credenciales inválidas o cuenta no autorizada.');
    await DB.update('funcionarios', user.id, { ultimoAcceso: nowISO() });
    setSession({ userId: user.id, placa: user.placa, nombre: user.nombre, rango: user.rango, division: user.division, at: nowISO() });
    await logAction({ tipo: 'acceso', descripcion: `Inicio de sesión (${mode === 'admin' ? 'administrativo/correo' : 'placa'}): ${user.nombre} (${user.placa})`, registroAfectado: user.placa, usuarioId: user.id, usuarioNombre: user.nombre });
    return user;
  }

  async function activateAccount(placa, code, newPassword) {
    const p = normalizePlaca(placa);
    const c = String(code || '').trim().toUpperCase();
    if (!p || !c) throw new Error('Complete la placa y el código de activación.');
    const user = await DB.findOne('funcionarios', 'placa', p);
    if (!user) throw new Error('No se encontró un funcionario autorizado con esa placa.');
    if (user.estadoCuenta === 'Suspendida') throw new Error('La cuenta está suspendida. Contacte al Ministro.');
    if (user.estadoActivacion === 'Activada' && user.activationCodeUsed) throw new Error('Esta cuenta ya fue activada. Inicie sesión o solicite restablecimiento al Ministro.');
    if (!user.activationCode || user.activationCode.toUpperCase() !== c) throw new Error('El código de activación no es válido.');
    if (user.activationCodeUsed) throw new Error('Este código de activación ya fue utilizado.');

    const patch = {
      activationCodeUsed: true,
      activationUsedAt: nowISO(),
      activationVerified: true
    };

    // Flujo principal (según procedimiento): el código se verifica y el Ministro asigna la contraseña inicial.
    // Si el funcionario define contraseña en este paso (opcional), se acepta y la cuenta queda activada.
    if (newPassword && String(newPassword).trim().length > 0) {
      if (String(newPassword).length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      const salt = generateSalt();
      const hash = await hashPassword(String(newPassword), salt);
      patch.passwordSalt = salt;
      patch.passwordHash = hash;
      patch.passwordChangedAt = nowISO();
      patch.passwordChangedBy = 'Activación del funcionario';
      patch.estadoActivacion = 'Activada';
    } else {
      // Código verificado; queda pendiente la contraseña inicial asignada por el Ministro.
      patch.estadoActivacion = user.passwordHash ? 'Activada' : 'Pendiente';
      patch.pendingPasswordAssignment = !user.passwordHash;
    }

    await DB.update('funcionarios', user.id, patch);
    await logAction({ tipo: 'activacion', descripcion: `Código de activación verificado para ${user.nombre} (${user.placa}).${patch.passwordHash ? ' Contraseña definida por el funcionario.' : ' Pendiente de contraseña inicial asignada por el Ministro.'}`, registroAfectado: user.placa, usuarioNombre: user.nombre, usuarioId: user.id });
    return { verified: true, passwordSet: !!patch.passwordHash };
  }

  async function logout() {
    const sess = getSession();
    if (sess) {
      await logAction({ tipo: 'acceso', descripcion: `Cierre de sesión: ${sess.nombre} (${sess.placa})`, registroAfectado: sess.placa });
    }
    clearSession();
  }

  async function requireAuth(opts) {
    // opts: { roles?:[], ministro?:bool, divisions?:[], redirect?:string }
    const user = await currentUser();
    const loginPage = opts && opts.loginPage ? opts.loginPage : '../index.html';
    if (!user) {
      window.location.href = loginPage;
      return null;
    }
    if (opts && opts.ministro && !isMinistro(user)) {
      window.location.href = 'dashboard.html';
      return null;
    }
    if (opts && opts.roles && opts.roles.length) {
      const r = roleOf(user);
      if (!opts.roles.includes(r)) {
        window.location.href = 'dashboard.html';
        return null;
      }
    }
    return user;
  }

  // Inicialización segura (sin cuentas de ejemplo).
  // Si no existen funcionarios, la UI de acceso solicita crear la cuenta inicial del Ministro.
  async function hasAnyUser() {
    const all = await DB.getAll('funcionarios');
    return Array.isArray(all) && all.length > 0;
  }

  async function bootstrapMinister(data) {
    const nombre = String(data.nombre || '').trim();
    const placa = normalizePlaca(data.placa);
    const correo = normalizeEmail(data.correo);
    const password = String(data.password || '');
    if (!nombre || !placa || !correo || !password) throw new Error('Complete nombre, placa, correo institucional y contraseña.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Ingrese un correo institucional válido.');
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');

    const exists = await hasAnyUser();
    if (exists) throw new Error('El sistema ya fue inicializado. Inicie sesión con una cuenta autorizada.');

    const salt = generateSalt();
    const hash = await hashPassword(password, salt);
    const ministro = {
      nombre,
      placa,
      correo,
      rango: 'Ministro de Seguridad Pública',
      division: 'Fuerza Pública – Dirección General',
      estadoCuenta: 'Activa',
      estadoActivacion: 'Activada',
      activationCode: null,
      activationCodeUsed: true,
      passwordSalt: salt,
      passwordHash: hash,
      passwordChangedAt: nowISO(),
      passwordChangedBy: 'Inicialización del sistema',
      createdAt: nowISO(),
      createdBy: 'Inicialización del sistema',
      mustChangePassword: false
    };
    const created = await DB.add('funcionarios', ministro);
    await DB.add('bitacora', { tipo: 'sistema', descripcion: `Inicialización del sistema. Cuenta de Ministro creada (${placa}).`, registroAfectado: placa, usuarioNombre: nombre, usuarioId: created.id || '', fechaHora: nowISO() });
    return created;
  }

  // Compatibilidad con llamadas existentes
  async function seedIfNeeded() { return; }

  window.Auth = {
    DIVISIONS, RANKS,
    nowISO, fmtDateTime, fmtDate, todayStr, escapeHtml,
    normalizePlaca, generateActivationCode, generateTempPassword, generateSalt, hashPassword, verifyPassword,
    getSession, setSession, clearSession, currentUser,
    roleOf, isMinistro, hasAdminAccess, isAltoMando, isDireccion, isJefeDivision,
    canSeeAll, canManageDivision, canManageOfficers, canManageAccess, canManagePersonnel, canViewDiscipline,
    logAction, login, activateAccount, logout, requireAuth, seedIfNeeded, hasAnyUser, bootstrapMinister
  };
})();
