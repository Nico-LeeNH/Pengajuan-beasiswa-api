# feat: pengajuan beasiswa - validasi kelengkapan dan penyimpanan (FR-05, FR-06)

Base: `develop` <- Compare: `feature/fr-05-fr-06-pengajuan-beasiswa`

## Ringkasan
Mengimplementasikan endpoint `POST /api/v1/pengajuan` (plus `GET` detail dan daftar) untuk modul Pengajuan Beasiswa. Sistem memvalidasi data dan kelengkapan berkas, menyimpan pengajuan berstatus `TERKIRIM`, lalu menerbitkan nomor/bukti pengajuan.

## Requirement terkait
| Req | Wujud di kode |
|---|---|
| FR-05 Validasi kelengkapan | `validator.js`, pemeriksaan `berkasWajib` di `pengajuanService.js` |
| FR-06 Simpan + bukti | `pengajuanService.ajukan()` -> `bukti` pada respons 201 |
| BR-01 Satu pengajuan aktif | respons `409 PENGAJUAN_SUDAH_ADA` |
| BR-02 Periode pendaftaran | respons `422 PERIODE_TIDAK_AKTIF` |
| BR-04 PDF/JPG, maks 2 MB | `VALIDATION_ERROR` pada `berkas[i]` |
| NFR-MNT-01 | coverage baris 97,94% (target >= 70%) |
| NFR-SEC-01 | log JSON tanpa data sensitif, pesan error aman |

## Desain
Pola Controller -> Service -> Repository (in-memory, mudah diganti DB). Urutan pemeriksaan mengikuti Activity Diagram "Pengajuan Beasiswa".

## Pengujian
- 19 test (`node --test`): 12 unit service, 7 API. Menjalankan: `npm test`.
- CI: lint -> test (coverage) -> build -> unggah artefak `dist`.

## Dokumentasi
`docs/API.md` (kontrak, contoh, kode error) dan `docs/DEMO.md`.

## Di luar lingkup / tindak lanjut
FR-04 (unggah file fisik), FR-07 (cek IPK), FR-08/09 (verifikasi & keputusan), penyimpanan database.

## Checklist
- [x] Lint, test, dan build lulus di CI
- [x] Unit test (>= 3 kasus) ditambahkan
- [x] Dokumentasi API diperbarui
- [x] Tidak ada data sensitif di kode/log
