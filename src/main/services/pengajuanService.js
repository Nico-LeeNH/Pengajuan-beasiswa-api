'use strict';

const { AppError } = require('../errors');
const { validatePayload } = require('../validator');

const STATUS = Object.freeze({ TERKIRIM: 'TERKIRIM', DITOLAK: 'DITOLAK' });
const WIB = '+07:00';

/** BR-02: pengajuan hanya dapat dikirim selama periode pendaftaran dibuka (WIB, inklusif). */
function isPeriodeAktif(program, now) {
  const buka = new Date(`${program.buka}T00:00:00.000${WIB}`);
  const tutup = new Date(`${program.tutup}T23:59:59.999${WIB}`);
  return now >= buka && now <= tutup;
}

class PengajuanService {
  constructor({ pengajuanRepo, programRepo, clock = () => new Date(), logger }) {
    this.pengajuanRepo = pengajuanRepo;
    this.programRepo = programRepo;
    this.clock = clock;
    this.logger = logger;
  }

  /**
   * FR-05 (validasi kelengkapan) dan FR-06 (simpan + bukti pengajuan).
   * Urutan pemeriksaan mengikuti Activity Diagram: format -> program -> periode -> kelengkapan -> duplikasi -> simpan.
   */
  async ajukan(payload) {
    const errors = validatePayload(payload);
    if (errors.length > 0) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Data pengajuan tidak valid', errors);
    }

    const program = await this.programRepo.findById(payload.programId);
    if (!program) {
      throw new AppError(404, 'PROGRAM_TIDAK_DITEMUKAN', 'Program beasiswa tidak ditemukan');
    }

    const now = this.clock();
    if (!isPeriodeAktif(program, now)) {
      throw new AppError(422, 'PERIODE_TIDAK_AKTIF', 'Periode pendaftaran program tidak sedang dibuka');
    }

    const dikirim = new Set(payload.berkas.map((b) => b.jenis));
    const kurang = program.berkasWajib.filter((jenis) => !dikirim.has(jenis));
    if (kurang.length > 0) {
      throw new AppError(
        422,
        'BERKAS_TIDAK_LENGKAP',
        'Berkas wajib belum lengkap',
        kurang.map((jenis) => ({ field: 'berkas', jenis, message: `Berkas ${jenis} belum diunggah` })),
      );
    }

    // BR-01: satu pengajuan aktif per mahasiswa per program
    const sebelumnya = await this.pengajuanRepo.findByNimAndProgram(payload.nim, payload.programId);
    if (sebelumnya.some((p) => p.status !== STATUS.DITOLAK)) {
      throw new AppError(409, 'PENGAJUAN_SUDAH_ADA', 'Mahasiswa sudah memiliki pengajuan aktif untuk program ini');
    }

    const id = await this.pengajuanRepo.nextId(now.getUTCFullYear());
    const record = {
      id,
      status: STATUS.TERKIRIM,
      nim: payload.nim,
      nama: payload.nama.trim(),
      email: payload.email,
      programId: payload.programId,
      ipk: payload.ipk,
      semester: payload.semester,
      penghasilanOrtu: payload.penghasilanOrtu,
      berkas: payload.berkas.map((b) => ({
        jenis: b.jenis,
        namaFile: b.namaFile,
        mime: b.mime,
        ukuranBytes: b.ukuranBytes,
      })),
      diajukanPada: now.toISOString(),
    };
    await this.pengajuanRepo.save(record);
    this.logger.info('pengajuan_dibuat', { id, programId: record.programId });

    return { ...record, bukti: { nomor: id, program: program.nama, diajukanPada: record.diajukanPada } };
  }

  async ambil(id) {
    const record = await this.pengajuanRepo.findById(id);
    if (!record) {
      throw new AppError(404, 'PENGAJUAN_TIDAK_DITEMUKAN', 'Pengajuan tidak ditemukan');
    }
    return record;
  }

  async daftar({ nim, status } = {}) {
    return this.pengajuanRepo.list({ nim, status });
  }
}

module.exports = { PengajuanService, STATUS };
