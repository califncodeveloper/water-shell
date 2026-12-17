/**
 * Minimal in-memory stand-in for the firebase-admin Firestore surface used by
 * functions/services/smsJobs.js and scheduledJobs.js (doc get/create/update/set, simple where queries,
 * transactions). Offline only; not a general emulator.
 *
 * Transactions run one at a time, which models the serialisable result real Firestore gives (it retries
 * a transaction whose reads changed). That is what makes the "overlapping runs" tests meaningful.
 */

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function setPath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (const p of parts.slice(0, -1)) {
    if (typeof cur[p] !== 'object' || cur[p] === null) cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

function snapshot(ref, data) {
  return {
    id: ref.id,
    ref,
    exists: data !== undefined,
    data: () => clone(data),
    get: (field) => (data === undefined ? undefined : field.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data)),
  };
}

export class FakeFirestore {
  constructor(seed = {}) {
    this.store = new Map(Object.entries(seed).map(([k, v]) => [k, clone(v)]));
    this._txChain = Promise.resolve();
  }

  doc(collection, id) {
    const key = `${collection}/${id}`;
    const db = this;
    return {
      id,
      key,
      async get() {
        return snapshot(this, db.store.get(key));
      },
      async create(data) {
        if (db.store.has(key)) throw Object.assign(new Error('ALREADY_EXISTS'), { code: 6 });
        db.store.set(key, clone(data));
      },
      async set(data, opts) {
        db.store.set(key, opts && opts.merge ? { ...(db.store.get(key) || {}), ...clone(data) } : clone(data));
      },
      async update(patch) {
        const current = db.store.get(key);
        if (!current) throw Object.assign(new Error('NOT_FOUND'), { code: 5 });
        for (const [k, v] of Object.entries(patch)) setPath(current, k, clone(v));
      },
    };
  }

  collection(name) {
    return this._query(name, []);
  }

  _query(name, filters, max = Infinity) {
    const db = this;
    return {
      doc: (id) => db.doc(name, id),
      where: (field, op, value) => db._query(name, [...filters, { field, op, value }], max),
      limit: (n) => db._query(name, filters, n),
      async get() {
        const docs = [];
        for (const [key, data] of db.store) {
          if (!key.startsWith(`${name}/`)) continue;
          const ok = filters.every(({ field, op, value }) => {
            const v = data[field];
            if (op === '==') return v === value;
            // Firestore inequality filters only match values of the same type (null/missing never match a string bound).
            if (op === '<=') return typeof v === typeof value && v !== null && v <= value;
            if (op === 'in') return value.includes(v);
            throw new Error(`Unsupported op ${op}`);
          });
          if (ok) docs.push(snapshot(db.doc(name, key.slice(name.length + 1)), data));
          if (docs.length >= max) break;
        }
        return { docs, empty: docs.length === 0 };
      },
    };
  }

  runTransaction(fn) {
    const run = async () => {
      const writes = [];
      const tx = {
        get: (ref) => ref.get(),
        create: (ref, data) => writes.push(() => ref.create(data)),
        update: (ref, data) => writes.push(() => ref.update(data)),
        set: (ref, data, opts) => writes.push(() => ref.set(data, opts)),
      };
      const result = await fn(tx);
      for (const w of writes) await w();
      return result;
    };
    const result = this._txChain.then(run, run);
    this._txChain = result.catch(() => {});
    return result;
  }

  data(path) {
    return clone(this.store.get(path));
  }

  keys(prefix) {
    return [...this.store.keys()].filter((k) => k.startsWith(prefix));
  }
}
