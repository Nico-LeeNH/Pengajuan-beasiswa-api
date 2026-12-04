'use strict';

const MAX_BERKAS_BYTES = 2 * 1024 * 1024; // BR-04: maksimal 2 MB per berkas
const MIME_DIIZINKAN = ['application/pdf', 'image/jpeg']; // BR-04: PDF/JPG
const NIM_REGEX = /^\d{8,12}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isNonEmptyString = (v) => typeof v === 'string' && v.trim() !== '';

/**
 * Validasi bentuk dan format payload pengajuan (tanpa aturan yang butuh data program).
 * @returns {{field: string, message: string}[]} daftar kesalahan (kosong jika valid)
 */
function validatePayload(body) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    add('body', 'Body harus berupa objek JSON');
    return errors;
  }

  if (typeof body.nim !== 'string' || !NIM_REGEX.test(body.nim)) add('nim', 'NIM harus 8-12 digit angka');
  if (!isNonEmptyString(body.programId)) add('programId', 'programId wajib diisi');
  if (!isNonEmptyString(body.nama)) add('nama', 'Nama wajib diisi');
  if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email)) add('email', 'Format email tidak valid');

  if (typeof body.ipk !== 'number' || !Number.isFinite(body.ipk) || body.ipk < 0 || body.ipk > 4) {
    add('ipk', 'IPK harus berupa angka 0.00 sampai 4.00');
  }
  if (!Number.isInteger(body.semester) || body.semester < 1 || body.semester > 14) {
    add('semester', 'Semester harus bilangan bulat 1 sampai 14');
  }
  if (typeof body.penghasilanOrtu !== 'number' || !Number.isFinite(body.penghasilanOrtu) || body.penghasilanOrtu < 0) {
    add('penghasilanOrtu', 'Penghasilan orang tua harus angka >= 0');
  }

  if (!Array.isArray(body.berkas)) {
    add('berkas', 'berkas harus berupa daftar');
  } else {
    body.berkas.forEach((b, i) => {
      const f = `berkas[${i}]`;
      if (b === null || typeof b !== 'object') return add(f, 'Item berkas harus berupa objek');
      if (!isNonEmptyString(b.jenis)) add(f, 'jenis berkas wajib diisi');
      if (!isNonEmptyString(b.namaFile)) add(f, 'namaFile wajib diisi');
      if (!MIME_DIIZINKAN.includes(b.mime)) add(f, 'Format berkas harus PDF atau JPG');
      if (!Number.isInteger(b.ukuranBytes) || b.ukuranBytes <= 0) {
        add(f, 'ukuranBytes harus bilangan bulat positif');
      } else if (b.ukuranBytes > MAX_BERKAS_BYTES) {
        add(f, 'Ukuran berkas melebihi 2 MB');
      }
    });
  }

  return errors;
}

module.exports = { validatePayload, MAX_BERKAS_BYTES, MIME_DIIZINKAN };
