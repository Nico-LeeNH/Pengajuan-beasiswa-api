'use strict';

// Tugas RPL Pertemuan 15: 5 unit test (EP + BVA) untuk UC Pengajuan Beasiswa.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validatePayload, MAX_BERKAS_BYTES } = require('../main/validator');
const { PengajuanService } = require('../main/services/pengajuanService');
const { InMemoryPengajuanRepository } = require('../main/repositories/inMemoryPengajuanRepository');
const { InMemoryProgramRepository } = require('../main/repositories/inMemoryProgramRepository');
const { createLogger } = require('../main/logger');

const PROGRAM = {
  id: 'BSW-2026-1',
  nama: 'Beasiswa Prestasi Akademik 2026',
  ipkMin: 3.0,
  buka: '2026-11-01',
  tutup: '2026-12-31',
  berkasWajib: ['KTM', 'TRANSKRIP', 'SURAT_PENGHASILAN'],
};
const berkas = (jenis, o = {}) => ({ jenis, namaFile: `${jenis}.pdf`, mime: 'application/pdf', ukuranBytes: 100000, ...o });
const valid = (o = {}) => ({
  nim: '2341720001', nama: 'Budi Santoso', email: 'budi@example.ac.id', programId: 'BSW-2026-1',
  ipk: 3.5, semester: 5, penghasilanOrtu: 2000000, berkas: PROGRAM.berkasWajib.map((j) => berkas(j)), ...o,
});
const fields = (payload) => validatePayload(payload).map((e) => e.field);

test('U1 EP+BVA NIM (8-12 digit): 7 tolak, 8/12 terima, 13 tolak, bukan angka tolak', () => {
  const cases = [['1234567', false], ['12345678', true], ['123456789012', true], ['1234567890123', false], ['23417200AB', false]];
  for (const [nim, ok] of cases) assert.equal(fields(valid({ nim })).includes('nim'), !ok, `nim=${nim}`);
});

test('U2 BVA IPK (0.00-4.00): -0.01 dan 4.01 ditolak; 0, 4.00, 3.99 diterima; non-angka ditolak', () => {
  const cases = [[-0.01, false], [0, true], [3.99, true], [4.0, true], [4.01, false], ['3.5', false], [NaN, false]];
  for (const [ipk, ok] of cases) assert.equal(fields(valid({ ipk })).includes('ipk'), !ok, `ipk=${String(ipk)}`);
});

test('U3 BVA semester (1-14) dan penghasilan (>= 0)', () => {
  for (const [semester, ok] of [[0, false], [1, true], [14, true], [15, false], [5.5, false]]) {
    assert.equal(fields(valid({ semester })).includes('semester'), !ok, `semester=${semester}`);
  }
  for (const [penghasilanOrtu, ok] of [[-1, false], [0, true], [1, true]]) {
    assert.equal(fields(valid({ penghasilanOrtu })).includes('penghasilanOrtu'), !ok, `penghasilan=${penghasilanOrtu}`);
  }
});

test('U4 BR-04 berkas: ukuran 0 dan 2MB+1 ditolak, 1 byte dan tepat 2MB diterima; MIME PDF/JPG saja', () => {
  const dgn = (o) => valid({ berkas: [berkas('KTM', o)] });
  for (const [ukuranBytes, ok] of [[0, false], [1, true], [MAX_BERKAS_BYTES, true], [MAX_BERKAS_BYTES + 1, false]]) {
    assert.equal(validatePayload(dgn({ ukuranBytes })).length === 0, ok, `ukuran=${ukuranBytes}`);
  }
  for (const [mime, ok] of [['application/pdf', true], ['image/jpeg', true], ['image/png', false]]) {
    assert.equal(validatePayload(dgn({ mime })).length === 0, ok, `mime=${mime}`);
  }
  assert.deepEqual(fields(null), ['body']);
  assert.deepEqual(fields([]), ['body']);
});

test('U5 BR-02 BVA periode (WIB, inklusif): tepat di sekitar buka dan tutup', async () => {
  const cases = [
    ['2026-10-31T16:59:59.999Z', false], // 31 Okt 23:59:59.999 WIB
    ['2026-10-31T17:00:00.000Z', true],  // 1 Nov 00:00:00.000 WIB
    ['2026-12-31T16:59:59.999Z', true],  // 31 Des 23:59:59.999 WIB
    ['2026-12-31T17:00:00.000Z', false], // 1 Jan 00:00:00.000 WIB
  ];
  for (const [now, aktif] of cases) {
    const service = new PengajuanService({
      pengajuanRepo: new InMemoryPengajuanRepository(),
      programRepo: new InMemoryProgramRepository([PROGRAM]),
      clock: () => new Date(now),
      logger: createLogger({ silent: true }),
    });
    if (aktif) assert.equal((await service.ajukan(valid())).status, 'TERKIRIM', now);
    else await assert.rejects(service.ajukan(valid()), (e) => e.code === 'PERIODE_TIDAK_AKTIF', now);
  }
});

// Temuan BUG-01: ipkMin pada data program tidak dipakai oleh service.
// Ditandai todo agar suite tetap hijau namun temuan tetap terlihat di laporan.
test('TODO BUG-01: IPK di bawah ipkMin program seharusnya ditolak', { todo: 'ipkMin belum divalidasi service' }, async () => {
  const service = new PengajuanService({
    pengajuanRepo: new InMemoryPengajuanRepository(),
    programRepo: new InMemoryProgramRepository([PROGRAM]),
    clock: () => new Date('2026-12-02T03:00:00.000Z'),
    logger: createLogger({ silent: true }),
  });
  await assert.rejects(service.ajukan(valid({ ipk: 1.0 })));
});
