/**
 * Capa de datos.
 * - Si Firebase está configurado: usa Firestore (persistente en la nube).
 * - Si no: usa localStorage (persistente en el navegador) para modo local.
 * Expone window.DB con una API uniforme basada en promesas.
 */
(function () {
  const LOCAL_KEY = 'fp_cr_db_v1';

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  function saveLocal(db) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
  }
  function emptyDB() {
    return {
      funcionarios: [],
      movimientos: [],
      sanciones: [],
      capacitaciones: [],
      novedades: [],
      bitacora: [],
      turnos: [],
      arrestos: [],
      config: { seeded: false }
    };
  }
  function ensureLocal() {
    let db = loadLocal();
    if (!db) { db = emptyDB(); saveLocal(db); }
    // ensure collections exist
    const base = emptyDB();
    for (const k of Object.keys(base)) { if (db[k] === undefined) db[k] = base[k]; }
    return db;
  }

  // ---------- Local provider ----------
  const localProvider = {
    mode: 'local',
    async getAll(col) {
      const db = ensureLocal();
      return clone(db[col] || []);
    },
    async getById(col, id) {
      const db = ensureLocal();
      return clone((db[col] || []).find(x => x.id === id) || null);
    },
    async findOne(col, field, value) {
      const db = ensureLocal();
      return clone((db[col] || []).find(x => x[field] === value) || null);
    },
    async findMany(col, field, value) {
      const db = ensureLocal();
      return clone((db[col] || []).filter(x => x[field] === value));
    },
    async add(col, data) {
      const db = ensureLocal();
      const rec = Object.assign({ id: uid(col) }, clone(data));
      if (!db[col]) db[col] = [];
      db[col].push(rec);
      saveLocal(db);
      return clone(rec);
    },
    async set(col, id, data) {
      const db = ensureLocal();
      if (!db[col]) db[col] = [];
      const idx = db[col].findIndex(x => x.id === id);
      const rec = Object.assign({ id }, clone(data));
      if (idx >= 0) db[col][idx] = rec; else db[col].push(rec);
      saveLocal(db);
      return clone(rec);
    },
    async update(col, id, patch) {
      const db = ensureLocal();
      if (!db[col]) db[col] = [];
      const idx = db[col].findIndex(x => x.id === id);
      if (idx < 0) throw new Error('Registro no encontrado');
      db[col][idx] = Object.assign({}, db[col][idx], clone(patch));
      saveLocal(db);
      return clone(db[col][idx]);
    },
    async remove(col, id) {
      const db = ensureLocal();
      if (!db[col]) db[col] = [];
      db[col] = db[col].filter(x => x.id !== id);
      saveLocal(db);
      return true;
    },
    async query(col, filters) {
      // filters: [{field, op:'==', value}]
      const db = ensureLocal();
      let rows = (db[col] || []).slice();
      (filters || []).forEach(f => {
        rows = rows.filter(r => {
          if (f.op === '==') return r[f.field] === f.value;
          if (f.op === '!=') return r[f.field] !== f.value;
          return true;
        });
      });
      return clone(rows);
    }
  };

  // ---------- Firebase provider ----------
  function buildFirebaseProvider() {
    const cfg = window.FB_CONFIG;
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    const fs = firebase.firestore();
    function colRef(col) { return fs.collection(col); }

    return {
      mode: 'firebase',
      async getAll(col) {
        const snap = await colRef(col).get();
        return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      },
      async getById(col, id) {
        const doc = await colRef(col).doc(id).get();
        return doc.exists ? Object.assign({ id: doc.id }, doc.data()) : null;
      },
      async findOne(col, field, value) {
        const snap = await colRef(col).where(field, '==', value).limit(1).get();
        if (snap.empty) return null;
        const d = snap.docs[0];
        return Object.assign({ id: d.id }, d.data());
      },
      async findMany(col, field, value) {
        const snap = await colRef(col).where(field, '==', value).get();
        return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      },
      async add(col, data) {
        const ref = await colRef(col).add(clone(data));
        const doc = await ref.get();
        return Object.assign({ id: doc.id }, doc.data());
      },
      async set(col, id, data) {
        await colRef(col).doc(id).set(clone(data), { merge: false });
        return Object.assign({ id }, clone(data));
      },
      async update(col, id, patch) {
        await colRef(col).doc(id).set(clone(patch), { merge: true });
        const doc = await colRef(col).doc(id).get();
        return Object.assign({ id: doc.id }, doc.data());
      },
      async remove(col, id) {
        await colRef(col).doc(id).delete();
        return true;
      },
      async query(col, filters) {
        let q = colRef(col);
        (filters || []).forEach(f => { q = q.where(f.field, f.op, f.value); });
        const snap = await q.get();
        return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      }
    };
  }

  let provider = null;
  function getProvider() {
    if (provider) return provider;
    if (window.firebaseConfigured && window.firebaseConfigured() && window.firebase && window.firebase.firestore) {
      try {
        provider = buildFirebaseProvider();
        console.info('[DB] Usando Firebase Firestore');
        return provider;
      } catch (e) {
        console.warn('[DB] Firebase no disponible, usando modo local.', e);
      }
    }
    provider = localProvider;
    console.info('[DB] Usando almacenamiento local persistente (modo local)');
    return provider;
  }

  // Public API
  window.DB = {
    mode() { return getProvider().mode; },
    getAll(col) { return getProvider().getAll(col); },
    getById(col, id) { return getProvider().getById(col, id); },
    findOne(col, field, value) { return getProvider().findOne(col, field, value); },
    findMany(col, field, value) { return getProvider().findMany(col, field, value); },
    add(col, data) { return getProvider().add(col, data); },
    set(col, id, data) { return getProvider().set(col, id, data); },
    update(col, id, patch) { return getProvider().update(col, id, patch); },
    remove(col, id) { return getProvider().remove(col, id); },
    query(col, filters) { return getProvider().query(col, filters); },
    uid
  };
})();
