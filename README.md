# Pengajuan Beasiswa API

Implementasi fitur **FR-05 (validasi kelengkapan)** dan **FR-06 (simpan pengajuan + bukti)** dari SRS modul Pengajuan Beasiswa. Tanpa dependensi runtime; hanya ESLint sebagai dev dependency.

## Prasyarat
Node.js LTS (>= 20).

## Menjalankan
```bash
npm install            # pasang ESLint; hasilkan package-lock.json
cp .env.example .env   # opsional (PORT, LOG_LEVEL, APP_ENV)
npm start              # http://localhost:3000
```

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run lint` | ESLint |
| `npm test` | Unit test + API test (`node:test`) |
| `npm run test:coverage` | Test dengan laporan coverage |
| `npm run build` | Paket ke `dist/` + `build-info.json` + smoke test |
| `npm run ci` | lint + test + build (sama seperti pipeline CI) |

## Struktur
```
src/main/        kode sumber (app, controllers, services, repositories, validator, logger)
src/test/        unit test service dan API test
configs/         konfigurasi per lingkungan (data program beasiswa dev)
scripts/         build.js (build & package)
docs/            API.md, DEMO.md, PR_DESCRIPTION.md
.github/         workflow CI dan template PR
```

## Dokumentasi
Kontrak endpoint dan kode error: [docs/API.md](docs/API.md).

## Alur Git (GitFlow sederhana)
Urutan commit yang disarankan (pesan commit memuat ID requirement):

```bash
npm install                                  # menghasilkan package-lock.json
git init -b main
git add .gitignore package.json package-lock.json eslint.config.js .env.example README.md
git commit -m "chore: inisialisasi proyek pengajuan beasiswa"
git switch -c develop
git switch -c feature/fr-05-fr-06-pengajuan-beasiswa

git add src/main/errors.js src/main/validator.js
git commit -m "feat(validasi): validasi payload dan aturan berkas BR-04 (FR-05)"

git add src/main/repositories configs
git commit -m "feat(repository): repository pengajuan dan program in-memory (FR-06)"

git add src/main/services
git commit -m "feat(service): validasi kelengkapan, BR-01/BR-02, simpan dan bukti (FR-05, FR-06)"

git add src/main/logger.js src/main/controllers src/main/app.js src/main/server.js
git commit -m "feat(api): endpoint POST/GET pengajuan, error handling, log JSON (FR-06)"

git add src/test
git commit -m "test: unit test service dan API test (FR-05, FR-06)"

git add scripts .github/workflows
git commit -m "ci: pipeline lint, test, build, dan unggah artefak"

git add docs .github/pull_request_template.md
git commit -m "docs: dokumentasi API, skrip demo, dan deskripsi PR"
```

Lalu buat repositori di GitHub dan kirim:

```bash
git remote add origin https://github.com/<username>/pengajuan-beasiswa-api.git
git push -u origin main
git push -u origin develop
git push -u origin feature/fr-05-fr-06-pengajuan-beasiswa
```

Buka **Pull Request** dari `feature/fr-05-fr-06-pengajuan-beasiswa` ke `develop` (isi dari `docs/PR_DESCRIPTION.md`), tunggu CI hijau, minta review, lalu merge. Rilis: merge `develop` ke `main` dan beri tag `v0.1.0`.
