'use strict';

// Tugas RPL Pertemuan 15: 2 integration test (Controller <-> Service <-> Repository lewat HTTP nyata).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../main/app');
const { createLogger } = require('../main/logger');
const { createPengajuanController } = require('../main/controllers/pengajuanController');
const { PengajuanService } = require('../main/services/pengajuanService');
const { InMemoryPengajuanRepository } = require('../main/repositories/inMemoryPengajuanRepository');
const { InMemoryProgramRepository } = require('../main/repositories/inMemoryProgramRepository');

const PROGRAM = {
  id: 'BSW-2026-1', nama: 'Beasiswa Prestasi Akademik 2026', ipkMin: 3.0,
  buka: '2026-11-01', tutup: '2026-12-31', berkasWajib: ['KTM', 'TRANSKRIP', 'SURAT_PENGHASILAN'],
};
const berkas = (jenis) => ({ jenis, namaFile: `${jenis}.pdf`, mime: 'application/pdf', ukuranBytes: 100000 });
const body = (o = {}) => ({
  nim: '2341720001', nama: 'Budi Santoso', email: 'budi@example.ac.id', programId: 'BSW-2026-1',
  ipk: 3.5, semester: 5, penghasilanOrtu: 2000000, berkas: PROGRAM.berkasWajib.map(berkas), ...o,
});

let server, base, repo, nowIso = '2026-12-02T03:00:00.000Z';
const post = (p) => fetch(`${base}/api/v1/pengajuan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });

before(async () => {
  repo = new InMemoryPengajuanRepository();
  const logger = createLogger({ silent: true });
  const service = new PengajuanService({ pengajuanRepo: repo, programRepo: new InMemoryProgramRepository([PROGRAM]), clock: () => new Date(nowIso), logger });
  server = createApp({ controller: createPengajuanController(service), logger });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));

test('I1 alur sukses: POST -> tersimpan di repository -> GET by id -> GET list filter -> duplikat 409', async () => {
  const res = await post(body());
  const created = (await res.json()).data;
  assert.equal(res.status, 201);
  assert.equal(created.bukti.program, PROGRAM.nama);

  assert.equal((await repo.findById(created.id)).nim, '2341720001'); // bukti persist di repository

  const get = await fetch(`${base}/api/v1/pengajuan/${created.id}`);
  assert.equal(get.status, 200);
  assert.equal((await get.json()).data.id, created.id);

  const list = await (await fetch(`${base}/api/v1/pengajuan?nim=2341720001&status=TERKIRIM`)).json();
  assert.equal(list.total, 1);

  const dup = await post(body());
  assert.equal(dup.status, 409);
  assert.equal((await dup.json()).error.code, 'PENGAJUAN_SUDAH_ADA');
});

test('I2 urutan pemeriksaan & kode error: format -> program -> periode -> kelengkapan; ditolak boleh ajukan ulang', async () => {
  const err = async (o) => { const r = await post(body(o)); return [r.status, (await r.json()).error.code]; };

  // format salah menang atas program tidak ada
  assert.deepEqual(await err({ nim: '2341720101', ipk: 9, programId: 'TIDAK-ADA' }), [422, 'VALIDATION_ERROR']);
  // program tidak ada menang atas kelengkapan
  assert.deepEqual(await err({ nim: '2341720102', programId: 'TIDAK-ADA', berkas: [] }), [404, 'PROGRAM_TIDAK_DITEMUKAN']);
  // berkas kurang
  assert.deepEqual(await err({ nim: '2341720103', berkas: [berkas('KTM')] }), [422, 'BERKAS_TIDAK_LENGKAP']);

  // periode ditutup menang atas kelengkapan berkas
  nowIso = '2027-01-05T03:00:00.000Z';
  assert.deepEqual(await err({ nim: '2341720104', berkas: [] }), [422, 'PERIODE_TIDAK_AKTIF']);
  nowIso = '2026-12-02T03:00:00.000Z';

  // BR-01: pengajuan DITOLAK tidak memblokir pengajuan baru
  const pertama = (await (await post(body({ nim: '2341720105' }))).json()).data;
  await repo.updateStatus(pertama.id, 'DITOLAK');
  const kedua = await post(body({ nim: '2341720105' }));
  assert.equal(kedua.status, 201);
  const ditolak = await (await fetch(`${base}/api/v1/pengajuan?status=DITOLAK`)).json();
  assert.equal(ditolak.total, 1);
});
