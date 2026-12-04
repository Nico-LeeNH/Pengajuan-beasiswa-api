'use strict';

/** Repository pengajuan (in-memory). Kontrak sama dengan versi database kelak. */
class InMemoryPengajuanRepository {
  constructor() {
    this.items = new Map();
    this.counters = new Map();
  }

  async nextId(year) {
    const n = (this.counters.get(year) ?? 0) + 1;
    this.counters.set(year, n);
    return `PGJ-${year}-${String(n).padStart(6, '0')}`;
  }

  async save(record) {
    this.items.set(record.id, structuredClone(record));
    return structuredClone(record);
  }

  async findById(id) {
    const r = this.items.get(id);
    return r ? structuredClone(r) : null;
  }

  async findByNimAndProgram(nim, programId) {
    return [...this.items.values()]
      .filter((r) => r.nim === nim && r.programId === programId)
      .map((r) => structuredClone(r));
  }

  async list({ nim, status } = {}) {
    return [...this.items.values()]
      .filter((r) => (nim ? r.nim === nim : true) && (status ? r.status === status : true))
      .map((r) => structuredClone(r));
  }

  async updateStatus(id, status) {
    const r = this.items.get(id);
    if (!r) return null;
    r.status = status;
    return structuredClone(r);
  }
}

module.exports = { InMemoryPengajuanRepository };
