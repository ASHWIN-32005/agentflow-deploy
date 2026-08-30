/**
 * Lightweight in-memory data layer used as a drop-in fallback when MongoDB
 * is not configured/reachable. It mimics the subset of the Mongoose Model
 * API this codebase relies on (create, find, findOne, findById,
 * findByIdAndUpdate, findByIdAndDelete, deleteOne, countDocuments) closely
 * enough that services and controllers do not need to know which backend
 * is active. See models/index.js for how this is wired up behind a Proxy
 * that picks Mongoose vs. this store per-call based on live connection
 * state, so local dev "just works" without Mongo/Redis installed.
 */
const crypto = require('crypto');

function fakeObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function normalizeSort(spec) {
  if (!spec) return null;
  if (typeof spec === 'string') {
    const out = {};
    spec
      .split(/\s+/)
      .filter(Boolean)
      .forEach((token) => {
        if (token.startsWith('-')) out[token.slice(1)] = -1;
        else out[token] = 1;
      });
    return out;
  }
  return spec;
}

function sortRecords(records, spec) {
  const sortSpec = normalizeSort(spec);
  if (!sortSpec) return records;
  const entries = Object.entries(sortSpec);
  return [...records].sort((a, b) => {
    for (const [field, dir] of entries) {
      const av = a[field];
      const bv = b[field];
      if (av === bv) continue;
      if (av === undefined) return 1;
      if (bv === undefined) return -1;
      const cmp = av > bv ? 1 : -1;
      return dir === -1 ? -cmp : cmp;
    }
    return 0;
  });
}

function matchOne(record, filter = {}) {
  return Object.entries(filter).every(([key, cond]) => {
    if (key === '$or') return cond.some((sub) => matchOne(record, sub));
    if (key === '$and') return cond.every((sub) => matchOne(record, sub));
    const value = record[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      return Object.entries(cond).every(([op, opVal]) => {
        switch (op) {
          case '$regex': {
            const flags = cond.$options || 'i';
            try {
              return new RegExp(opVal, flags).test(String(value ?? ''));
            } catch {
              return false;
            }
          }
          case '$options':
            return true;
          case '$in':
            return Array.isArray(opVal) && opVal.map(String).includes(String(value));
          case '$nin':
            return Array.isArray(opVal) && !opVal.map(String).includes(String(value));
          case '$ne':
            return String(value) !== String(opVal);
          case '$gte':
            return value !== undefined && new Date(value) >= new Date(opVal);
          case '$lte':
            return value !== undefined && new Date(value) <= new Date(opVal);
          case '$exists':
            return opVal ? value !== undefined : value === undefined;
          default:
            return true;
        }
      });
    }
    if (value === undefined || value === null) return false;
    return String(value) === String(cond);
  });
}

function wrap(record, model) {
  if (!record) return record;
  if (!Object.getOwnPropertyDescriptor(record, 'save')) {
    Object.defineProperty(record, 'save', {
      value: async function save() {
        record.updatedAt = new Date().toISOString();
        model._data.set(String(record._id), record);
        return record;
      },
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(record, 'toObject', {
      value: () => ({ ...record }),
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(record, 'toJSON', {
      value: () => ({ ...record }),
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(record, 'id', {
      get() {
        return String(record._id);
      },
      enumerable: false,
      configurable: true,
    });
  }
  return record;
}

class ListQuery {
  constructor(records, model) {
    this._records = records;
    this._model = model;
    this._selectPassword = false;
  }

  select(fields) {
    if (typeof fields === 'string' && fields.includes('+password')) this._selectPassword = true;
    if (Array.isArray(fields) && fields.includes('+password')) this._selectPassword = true;
    return this;
  }

  sort(spec) {
    this._records = sortRecords(this._records, spec);
    return this;
  }

  skip(n) {
    if (Number.isFinite(n)) this._records = this._records.slice(n);
    return this;
  }

  limit(n) {
    if (Number.isFinite(n)) this._records = this._records.slice(0, n);
    return this;
  }

  lean() {
    return this;
  }

  populate() {
    return this;
  }

  _materialize() {
    return this._records.map((r) => {
      if (this._selectPassword) return wrap({ ...r }, this._model);
      const { password, ...rest } = r;
      return wrap(rest, this._model);
    });
  }

  then(resolve, reject) {
    try {
      resolve(this._materialize());
    } catch (e) {
      reject(e);
    }
  }

  catch(reject) {
    return Promise.resolve().then(() => this._materialize()).catch(reject);
  }
}

class SingleQuery {
  constructor(record, model) {
    this._record = record;
    this._model = model;
    this._selectPassword = false;
  }

  select(fields) {
    if (typeof fields === 'string' && fields.includes('+password')) this._selectPassword = true;
    if (Array.isArray(fields) && fields.includes('+password')) this._selectPassword = true;
    return this;
  }

  lean() {
    return this;
  }

  populate() {
    return this;
  }

  _materialize() {
    if (!this._record) return null;
    if (this._selectPassword) return wrap(this._record, this._model);
    const { password, ...rest } = this._record;
    return wrap(rest, this._model);
  }

  then(resolve, reject) {
    try {
      resolve(this._materialize());
    } catch (e) {
      reject(e);
    }
  }

  catch(reject) {
    return Promise.resolve().then(() => this._materialize()).catch(reject);
  }
}

class MemoryModel {
  constructor(name, defaults = {}) {
    this.modelName = name;
    this._data = new Map();
    this._defaults = defaults;
  }

  async create(doc) {
    const now = new Date().toISOString();
    const record = {
      ...this._defaults,
      ...doc,
      _id: doc._id || fakeObjectId(),
      createdAt: doc.createdAt || now,
      updatedAt: now,
    };
    this._data.set(String(record._id), record);
    return wrap(record, this);
  }

  find(filter = {}) {
    const records = [...this._data.values()].filter((r) => matchOne(r, filter));
    return new ListQuery(records, this);
  }

  findOne(filter = {}) {
    const record = [...this._data.values()].find((r) => matchOne(r, filter)) || null;
    return new SingleQuery(record, this);
  }

  findById(id) {
    const record = this._data.get(String(id)) || null;
    return new SingleQuery(record, this);
  }

  async findByIdAndUpdate(id, update = {}, opts = {}) {
    const record = this._data.get(String(id));
    if (!record) return null;
    const $set = update.$set || update;
    Object.assign(record, $set);
    record.updatedAt = new Date().toISOString();
    this._data.set(String(id), record);
    return wrap(record, this);
  }

  async findByIdAndDelete(id) {
    const record = this._data.get(String(id)) || null;
    this._data.delete(String(id));
    return record ? wrap(record, this) : null;
  }

  async deleteOne(filter = {}) {
    const record = [...this._data.values()].find((r) => matchOne(r, filter));
    if (record) this._data.delete(String(record._id));
    return { deletedCount: record ? 1 : 0 };
  }

  async deleteMany(filter = {}) {
    const matches = [...this._data.values()].filter((r) => matchOne(r, filter));
    matches.forEach((r) => this._data.delete(String(r._id)));
    return { deletedCount: matches.length };
  }

  async countDocuments(filter = {}) {
    return [...this._data.values()].filter((r) => matchOne(r, filter)).length;
  }
}

function createMemoryModel(name, defaults) {
  return new MemoryModel(name, defaults);
}

module.exports = { createMemoryModel, fakeObjectId };
