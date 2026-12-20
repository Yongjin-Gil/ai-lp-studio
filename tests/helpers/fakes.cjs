'use strict';
// Test doubles shared by several *.test.cjs files (not a test file itself).
// FakeLockManager follows navigator.locks.request(name, {ifAvailable, steal}, callback) for exclusive locks:
//  - the lock is held until the callback's returned promise settles; request() resolves with the callback result
//  - ifAvailable: callback(null) at once when the name is held or queued
//  - steal: the current holder loses the lock at once and its request() promise rejects with an AbortError
//  - kill(clientId): a tab disappears; its locks are released, its queued requests dropped
class FakeLockManager {
  constructor() { this.held = new Map(); this.queue = new Map(); }
  client(clientId) {
    return {
      request: (name, opts, cb) => this.request(clientId, name, typeof opts === 'function' ? {} : opts, typeof opts === 'function' ? opts : cb),
      query: async () => ({held: [...this.held].map(([name, h]) => ({name, clientId: h.clientId, mode: 'exclusive'})), pending: [...this.queue].flatMap(([name, q]) => q.map(r => ({name, clientId: r.clientId})))}),
    };
  }
  isHeld(name) { return this.held.has(name); }
  holder(name) { return this.held.get(name)?.clientId ?? null; }
  request(clientId, name, opts = {}, cb) {
    return new Promise((resolve, reject) => {
      const req = {clientId, name, cb, resolve, reject};
      if (opts.steal) {
        const old = this.held.get(name);
        if (old) {
          this.held.delete(name);
          old.stolen = true;
          const e = new Error('lock stolen'); e.name = 'AbortError';
          old.reject(e);
        }
        return this._grant(req);
      }
      const busy = this.held.has(name) || (this.queue.get(name) || []).length > 0;
      if (opts.ifAvailable && busy) {
        Promise.resolve().then(() => cb(null)).then(resolve, reject);
        return;
      }
      if (!this.held.has(name)) return this._grant(req);
      if (!this.queue.has(name)) this.queue.set(name, []);
      this.queue.get(name).push(req);
    });
  }
  _grant(req) {
    this.held.set(req.name, req);
    let ret;
    try { ret = Promise.resolve(req.cb({name: req.name, mode: 'exclusive'})); } catch (e) { ret = Promise.reject(e); }
    ret.then(v => { if (!req.stolen && !req.dead) req.resolve(v); this._release(req); },
      e => { if (!req.stolen && !req.dead) req.reject(e); this._release(req); });
  }
  _release(req) {
    if (this.held.get(req.name) !== req) return;
    this.held.delete(req.name);
    const q = this.queue.get(req.name) || [];
    const next = q.shift();
    if (next) this._grant(next);
  }
  kill(clientId) {
    for (const [name, q] of this.queue) this.queue.set(name, q.filter(r => r.clientId !== clientId));
    for (const req of [...this.held.values()]) if (req.clientId === clientId) { req.dead = true; this._release(req); }
  }
}

class FakeStorage {
  constructor(init = {}) { this.data = new Map(Object.entries(init)); this.failWrites = 0; this.failAll = false; this.writes = []; }
  getItem(k) { return this.data.has(k) ? this.data.get(k) : null; }
  setItem(k, v) {
    if (this.failAll || this.failWrites > 0) {
      if (this.failWrites > 0) this.failWrites--;
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    }
    this.data.set(k, String(v)); this.writes.push(k);
  }
  removeItem(k) { this.data.delete(k); }
}

const tick = (n = 5) => new Promise(r => { let i = 0; const step = () => (++i >= n ? r() : setImmediate(step)); setImmediate(step); });

module.exports = {FakeLockManager, FakeStorage, tick};
