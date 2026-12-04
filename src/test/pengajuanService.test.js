'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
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

function makeService(now = '2026-12-02T03:00:00.000Z') {
  const pengajuanRepo = new InMemoryPengajuanRepository();
  const service = new PengajuanService({
    pengajuanRepo,
    programRepo: new InMemoryProgramRepository([PROGRAM]),
    clock: () => new Date(now),
    logger: createLogger({ silent: true }),
  });
  return { service, pengajuanRepo };
}

function berkas(jenis, overrides = {}) {
  return { jenis, namaFile: `${jenis.toLowerCase()}.pdf`, mime: 'application/pdf', ukuranBytes: 500000, ...overrides };
}

function payload(overrides = {}) {
  return {
    nim: '2341720001',
    nama: 'Budi Santoso',
    email: 'budi@example.ac.id',
    programId: 'BSW-2026-1',
    ipk: 3.65,
    semester: 5,
    penghasilanOrtu: 3500000,
    berkas: PROGRAM.berkasWajib.map((j) => berkas(j)),
    ...overrides,
  };
}

async function assertAppError(promise, status, code) {
  await assert.rejects(promise, (err) => {
    assert.equal(err.status, status);
    assert.equal(err.code, code);
    return true;
  });
}

test('ajukan: data lengkap -> status TERKIRIM, ID berformat, dan ada bukti pengajuan', async () => {
  // Arrange
  const { service } = makeService();
  // Act
  const hasil = await service.ajukan(payload());
  // Assert
  assert.equal(hasil.status, 'TERKIRIM');
  assert.equal(hasil.id, 'PGJ-2026-000001');
  assert.equal(hasil.bukti.nomor, hasil.id);
  assert.equal(hasil.bukti.program, PROGRAM.nama);
});

test('ajukan: ID pengajuan bertambah berurutan', async () => {
  const { service } = makeService();
  const a = await service.ajukan(payload());
  const b = await service.ajukan(payload({ nim: '2341720002' }));
  assert.equal(a.id, 'PGJ-2026-000001');
  assert.equal(b.id, 'PGJ-2026-000002');
});

test('ajukan: berkas wajib kurang -> BERKAS_TIDAK_LENGKAP dan menyebut jenis yang kurang', async () => {
  const { service } = makeService();
  const kurang = payload({ berkas: [berkas('KTM')] });
  await assert.rejects(service.ajukan(kurang), (err) => {
    assert.equal(err.status, 422);
    assert.equal(err.code, 'BERKAS_TIDAK_LENGKAP');
    assert.deepEqual(err.details.map((d) => d.jenis), ['TRANSKRIP', 'SURAT_PENGHASILAN']);
    return true;
  });
});

test('ajukan: IPK di luar rentang -> VALIDATION_ERROR pada field ipk', async () => {
  const { service } = makeService();
  await assert.rejects(service.ajukan(payload({ ipk: 4.5 })), (err) => {
    assert.equal(err.code, 'VALIDATION_ERROR');
    assert.ok(err.details.some((d) => d.field === 'ipk'));
    return true;
  });
});

test('ajukan: berkas bukan PDF/JPG atau lebih dari 2 MB -> VALIDATION_ERROR (BR-04)', async () => {
  const { service } = makeService();
  const salahFormat = payload({ berkas: [berkas('KTM', { mime: 'image/png' }), berkas('TRANSKRIP'), berkas('SURAT_PENGHASILAN')] });
  await assertAppError(service.ajukan(salahFormat), 422, 'VALIDATION_ERROR');

  const terlaluBesar = payload({ berkas: [berkas('KTM', { ukuranBytes: 3 * 1024 * 1024 }), berkas('TRANSKRIP'), berkas('SURAT_PENGHASILAN')] });
  await assertAppError(service.ajukan(terlaluBesar), 422, 'VALIDATION_ERROR');
});

test('ajukan: di luar periode pendaftaran -> PERIODE_TIDAK_AKTIF (BR-02)', async () => {
  const { service } = makeService('2027-01-05T03:00:00.000Z');
  await assertAppError(service.ajukan(payload()), 422, 'PERIODE_TIDAK_AKTIF');
});

test('ajukan: hari terakhir periode masih diterima (batas inklusif, WIB)', async () => {
  // 31 Des 2026 23:30 WIB = 16:30 UTC
  const { service } = makeService('2026-12-31T16:30:00.000Z');
  const hasil = await service.ajukan(payload());
  assert.equal(hasil.status, 'TERKIRIM');
});

test('ajukan: program tidak ada -> 404 PROGRAM_TIDAK_DITEMUKAN', async () => {
  const { service } = makeService();
  await assertAppError(service.ajukan(payload({ programId: 'TIDAK-ADA' })), 404, 'PROGRAM_TIDAK_DITEMUKAN');
});

test('ajukan: pengajuan aktif ganda untuk program yang sama -> 409 (BR-01)', async () => {
  const { service } = makeService();
  await service.ajukan(payload());
  await assertAppError(service.ajukan(payload()), 409, 'PENGAJUAN_SUDAH_ADA');
});

test('ajukan: boleh mengajukan lagi jika pengajuan sebelumnya DITOLAK', async () => {
  const { service, pengajuanRepo } = makeService();
  const pertama = await service.ajukan(payload());
  await pengajuanRepo.updateStatus(pertama.id, 'DITOLAK');
  const kedua = await service.ajukan(payload());
  assert.equal(kedua.status, 'TERKIRIM');
  assert.notEqual(kedua.id, pertama.id);
});

test('ambil: ID tidak ada -> 404 PENGAJUAN_TIDAK_DITEMUKAN', async () => {
  const { service } = makeService();
  await assertAppError(service.ambil('PGJ-2026-999999'), 404, 'PENGAJUAN_TIDAK_DITEMUKAN');
});

test('daftar: filter berdasarkan NIM', async () => {
  const { service } = makeService();
  await service.ajukan(payload({ nim: '2341720001' }));
  await service.ajukan(payload({ nim: '2341720002' }));
  const hasil = await service.daftar({ nim: '2341720002' });
  assert.equal(hasil.length, 1);
  assert.equal(hasil[0].nim, '2341720002');
});
