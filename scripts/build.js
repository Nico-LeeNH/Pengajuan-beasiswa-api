'use strict';

// Build & package: salin kode produksi ke dist/, tulis build-info.json, lalu smoke test.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const pkg = require('../package.json');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'src'), { recursive: true });
fs.cpSync(path.join(root, 'src', 'main'), path.join(dist, 'src', 'main'), { recursive: true });
fs.cpSync(path.join(root, 'configs'), path.join(dist, 'configs'), { recursive: true });
fs.writeFileSync(
  path.join(dist, 'package.json'),
  JSON.stringify({ name: pkg.name, version: pkg.version, main: 'src/main/server.js', scripts: { start: 'node src/main/server.js' }, engines: pkg.engines }, null, 2) + '\n',
);
fs.writeFileSync(
  path.join(dist, 'build-info.json'),
  JSON.stringify({ name: pkg.name, version: pkg.version, builtAt: new Date().toISOString(), commit: process.env.GITHUB_SHA || 'local' }, null, 2) + '\n',
);

// Smoke test: modul hasil build harus dapat dimuat.
require(path.join(dist, 'src', 'main', 'app.js'));
console.log(`Build OK -> ${path.relative(root, dist)}/ (v${pkg.version})`);
