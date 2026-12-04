'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../main/app');
const { createLogger } = require('../main/logger');
const { createPengajuanController } = require('../main/controllers/pengajuanController');
const { PengajuanService } = require('../main/services/pengajuanService');
const { InMemoryPengajuanRepository } = require('../main/repositories/inMemoryPengajuanRepository');
const { InMemoryProgramRepository } = require('../main/repositories/inMemoryProgramRepository');

const PROGRAM = {
  id: 'BSW-2026-1',
  nama: 'Beasiswa Prestasi Akademik 2026',
  ipkMin: 3.0,
  buka: '2026-11-01',
  tutup: '2026-12-31',
  berkasWajib: ['KTM', 'TRANSKRIP', 'SURAT_PENGHASILAN'],
};

const logger = createLogger({ silent: true });
let server;
let base;

const berkas = (jenis) => ({ jenis, namaFile: `${jenis}.pdf`, mime: 'application/pdf', ukuranBytes: 100000 });
const body = (o = {}) => ({
  nim: '2341720001',
  nama: 'Budi Santoso',
  email: 'budi@example.ac.id',
  programId: 'BSW-2026-1',
  ipk: 3.5,
  semester: 5,
  penghasilanOrtu: 2000000,
  berkas: PROGRAM.berkasWajib.map(berkas),
  ...o,
});
const post = (payload, raw) =>
  fetch(`${base}/api/v1/pengajuan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ?? JSON.stringify(payload),
  });

before(async () => {
  const service = new PengajuanService({
    pengajuanRepo: new InMemoryPengajuanRepository(),
    programRepo: new InMemoryProgramRepository([PROGRAM]),
    clock: () => new Date('2026-12-02T03:00:00.000Z'),
    logger,
  });
  server = createApp({ controller: createPengajuanController(service), logger });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

test('POST /api/v1/pengajuan: data lengkap -> 201 dan header X-Request-Id', async () => {
  const res = await post(body());
  const json = await res.json();
  assert.equal(res.status, 201);
  assert.ok(res.headers.get('x-request-id'));
  assert.equal(json.data.status, 'TERKIRIM');
  assert.match(json.data.id, /^PGJ-2026-\d{6}$/);
});

test('GET /api/v1/pengajuan/{id}: mengembalikan pengajuan yang tersimpan', async () => {
  const created = await (await post(body({ nim: '2341720010' }))).json();
  const res = await fetch(`${base}/api/v1/pengajuan/${created.data.id}`);
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.data.nim, '2341720010');
});

test('POST: berkas tidak lengkap -> 422 BERKAS_TIDAK_LENGKAP', async () => {
  const res = await post(body({ nim: '2341720020', berkas: [berkas('KTM')] }));
  const json = await res.json();
  assert.equal(res.status, 422);
  assert.equal(json.error.code, 'BERKAS_TIDAK_LENGKAP');
  assert.equal(json.error.details.length, 2);
});

test('POST: pengajuan ganda -> 409', async () => {
  await post(body({ nim: '2341720030' }));
  const res = await post(body({ nim: '2341720030' }));
  assert.equal(res.status, 409);
});

test('POST: JSON rusak -> 400 BAD_JSON', async () => {
  const res = await post(undefined, '{ bukan json');
  const json = await res.json();
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'BAD_JSON');
});

test('GET: endpoint tidak dikenal -> 404, metode salah -> 405', async () => {
  assert.equal((await fetch(`${base}/api/v1/tidak-ada`)).status, 404);
  const res = await fetch(`${base}/api/v1/pengajuan/PGJ-2026-000001`, { method: 'DELETE' });
  assert.equal(res.status, 405);
});

test('GET /api/v1/pengajuan?nim=: memfilter berdasarkan NIM', async () => {
  const res = await fetch(`${base}/api/v1/pengajuan?nim=2341720010`);
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.total, 1);
});

test('GET /: menyajikan halaman antarmuka HTML', async () => {
  const res = await fetch(`${base}/`);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(html, /Pengajuan Beasiswa/);
});
