# Dokumentasi API - Pengajuan Beasiswa (v1)

Base URL (dev): `http://localhost:3000` - Format: JSON (UTF-8) - Versi: `/api/v1`

Setiap respons membawa header `X-Request-Id` (dapat dikirim klien, atau dibuat server) untuk pelacakan di log.

## Ringkasan endpoint

| Metode | Path | Deskripsi | Requirement |
|---|---|---|---|
| POST | `/api/v1/pengajuan` | Kirim pengajuan: validasi kelengkapan, simpan, terbitkan bukti | FR-05, FR-06 |
| GET | `/api/v1/pengajuan/{id}` | Detail pengajuan | FR-11 (dasar) |
| GET | `/api/v1/pengajuan?nim=&status=` | Daftar pengajuan, dapat difilter | FR-11 (dasar) |
| GET | `/health` | Cek layanan hidup | NFR-REL-01 |

## POST /api/v1/pengajuan

### Body

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `nim` | string | ya | 8-12 digit angka |
| `nama` | string | ya | tidak kosong |
| `email` | string | ya | format email valid |
| `programId` | string | ya | harus terdaftar |
| `ipk` | number | ya | 0.00 - 4.00 |
| `semester` | integer | ya | 1 - 14 |
| `penghasilanOrtu` | number | ya | >= 0 |
| `berkas` | array | ya | metadata berkas hasil unggah (FR-04) |
| `berkas[].jenis` | string | ya | harus mencakup seluruh `berkasWajib` program (mis. `KTM`, `TRANSKRIP`, `SURAT_PENGHASILAN`) |
| `berkas[].namaFile` | string | ya | tidak kosong |
| `berkas[].mime` | string | ya | `application/pdf` atau `image/jpeg` (BR-04) |
| `berkas[].ukuranBytes` | integer | ya | 1 - 2.097.152 (2 MB, BR-04) |

### Contoh request

```json
{
  "nim": "2341720001",
  "nama": "Budi Santoso",
  "email": "budi@example.ac.id",
  "programId": "BSW-2026-1",
  "ipk": 3.65,
  "semester": 5,
  "penghasilanOrtu": 3500000,
  "berkas": [
    { "jenis": "KTM", "namaFile": "ktm.pdf", "mime": "application/pdf", "ukuranBytes": 120000 },
    { "jenis": "TRANSKRIP", "namaFile": "transkrip.pdf", "mime": "application/pdf", "ukuranBytes": 340000 },
    { "jenis": "SURAT_PENGHASILAN", "namaFile": "slip.jpg", "mime": "image/jpeg", "ukuranBytes": 210000 }
  ]
}
```

### Respons sukses - `201 Created`

```json
{
  "data": {
    "id": "PGJ-2026-000001",
    "status": "TERKIRIM",
    "nim": "2341720001",
    "programId": "BSW-2026-1",
    "diajukanPada": "2026-12-03T01:24:06.238Z",
    "bukti": {
      "nomor": "PGJ-2026-000001",
      "program": "Beasiswa Prestasi Akademik 2026",
      "diajukanPada": "2026-12-03T01:24:06.238Z"
    }
  }
}
```

(Respons aslinya juga memuat `nama`, `email`, `ipk`, `semester`, `penghasilanOrtu`, dan `berkas`; dipersingkat di sini.)

### Respons gagal - contoh berkas tidak lengkap `422`

```json
{
  "error": {
    "code": "BERKAS_TIDAK_LENGKAP",
    "message": "Berkas wajib belum lengkap",
    "details": [
      { "field": "berkas", "jenis": "TRANSKRIP", "message": "Berkas TRANSKRIP belum diunggah" },
      { "field": "berkas", "jenis": "SURAT_PENGHASILAN", "message": "Berkas SURAT_PENGHASILAN belum diunggah" }
    ]
  }
}
```

## GET /api/v1/pengajuan/{id}

`200` -> `{ "data": { ...pengajuan } }`. `404 PENGAJUAN_TIDAK_DITEMUKAN` jika ID tidak ada.

## GET /api/v1/pengajuan

Query opsional: `nim`, `status` (`TERKIRIM` | `DITOLAK`). `200` -> `{ "data": [ ... ], "total": 1 }`.

## Kode error

| HTTP | `error.code` | Penyebab |
|---|---|---|
| 400 | `BAD_JSON` | Body bukan JSON valid |
| 404 | `NOT_FOUND` | Endpoint tidak dikenal |
| 404 | `PROGRAM_TIDAK_DITEMUKAN` | `programId` tidak terdaftar |
| 404 | `PENGAJUAN_TIDAK_DITEMUKAN` | ID pengajuan tidak ada |
| 405 | `METHOD_NOT_ALLOWED` | Metode salah untuk path tersebut |
| 409 | `PENGAJUAN_SUDAH_ADA` | Sudah ada pengajuan aktif untuk program yang sama (BR-01) |
| 413 | `PAYLOAD_TOO_LARGE` | Body lebih dari 1 MB |
| 422 | `VALIDATION_ERROR` | Format/rentang field salah (termasuk BR-04); lihat `details` |
| 422 | `PERIODE_TIDAK_AKTIF` | Di luar periode pendaftaran (BR-02, zona WIB) |
| 422 | `BERKAS_TIDAK_LENGKAP` | Berkas wajib program belum semua ada (FR-05) |
| 500 | `INTERNAL_ERROR` | Kesalahan server; pesan sengaja generik |

## Urutan pemeriksaan (selaras Activity Diagram)

format payload -> program ada -> periode aktif -> kelengkapan berkas -> duplikasi (BR-01) -> simpan + bukti.

## Catatan

- Pengunggahan file fisik (FR-04) di luar fitur ini; API menerima metadata berkas.
- Penyimpanan saat ini in-memory (data hilang saat server restart). Repository dapat diganti implementasi database tanpa mengubah service.
