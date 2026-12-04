# Skrip Demo (5 menit)

Siapkan dua terminal dan satu tab browser (halaman PR di GitHub + tab Actions).

| Waktu | Apa yang ditunjukkan | Perintah / layar |
|---|---|---|
| 0:00-0:40 | Fitur yang dipilih: **FR-05 + FR-06** dari SRS (validasi kelengkapan + simpan pengajuan), aturan BR-01/02/04, dan branch `feature/fr-05-fr-06-pengajuan-beasiswa` | Tampilkan `git log --oneline --graph --all` |
| 0:40-1:30 | Struktur proyek dan layering Controller -> Service -> Repository | Buka `src/main/` |
| 1:30-2:15 | Unit test (19 kasus) dan coverage | `npm run test:coverage` |
| 2:15-3:15 | Server berjalan, request **berhasil** (201) lalu **berkas tidak lengkap** (422) dan **duplikat** (409) | `npm start`, lalu `curl` di bawah |
| 3:15-4:15 | CI: lint -> test -> build lulus, artefak `dist` terunggah; PR ke `develop` | Tab Actions dan halaman PR |
| 4:15-5:00 | Penutup: traceability FR-05/06 -> kode -> test, dan rencana FR berikutnya (FR-07 cek IPK) | `docs/PR_DESCRIPTION.md` |

## Perintah curl

```bash
# 201 - berhasil
curl -s -X POST http://localhost:3000/api/v1/pengajuan -H 'Content-Type: application/json' -d '{
  "nim":"2341720001","nama":"Budi Santoso","email":"budi@example.ac.id","programId":"BSW-2026-1",
  "ipk":3.65,"semester":5,"penghasilanOrtu":3500000,
  "berkas":[
    {"jenis":"KTM","namaFile":"ktm.pdf","mime":"application/pdf","ukuranBytes":120000},
    {"jenis":"TRANSKRIP","namaFile":"transkrip.pdf","mime":"application/pdf","ukuranBytes":340000},
    {"jenis":"SURAT_PENGHASILAN","namaFile":"slip.jpg","mime":"image/jpeg","ukuranBytes":210000}]}'

# 422 - berkas tidak lengkap (NIM berbeda agar tidak bentrok BR-01)
curl -s -X POST http://localhost:3000/api/v1/pengajuan -H 'Content-Type: application/json' -d '{
  "nim":"2341720002","nama":"Siti","email":"siti@example.ac.id","programId":"BSW-2026-1",
  "ipk":3.4,"semester":3,"penghasilanOrtu":1000000,
  "berkas":[{"jenis":"KTM","namaFile":"ktm.pdf","mime":"application/pdf","ukuranBytes":120000}]}'

# 409 - ulangi request pertama
# 200 - lihat hasil
curl -s http://localhost:3000/api/v1/pengajuan/PGJ-2026-000001
```

Tips: tunjukkan juga satu baris log JSON di terminal server (ada `requestId`, tanpa NIM/email).
