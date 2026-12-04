'use strict';

/** Repository program beasiswa (in-memory). Mudah diganti dengan implementasi database. */
class InMemoryProgramRepository {
  constructor(programs = []) {
    this.programs = new Map(programs.map((p) => [p.id, p]));
  }

  async findById(id) {
    const p = this.programs.get(id);
    return p ? structuredClone(p) : null;
  }
}

module.exports = { InMemoryProgramRepository };
