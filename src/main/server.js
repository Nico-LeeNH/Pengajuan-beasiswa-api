'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('./app');
const { createLogger } = require('./logger');
const { createPengajuanController } = require('./controllers/pengajuanController');
const { PengajuanService } = require('./services/pengajuanService');
const { InMemoryPengajuanRepository } = require('./repositories/inMemoryPengajuanRepository');
const { InMemoryProgramRepository } = require('./repositories/inMemoryProgramRepository');

const appEnv = process.env.APP_ENV || 'dev';
const port = Number(process.env.PORT || 3000);
const logger = createLogger({ level: process.env.LOG_LEVEL || 'info' });

const programsFile = path.join(__dirname, '..', '..', 'configs', `programs.${appEnv}.json`);
const programs = JSON.parse(fs.readFileSync(programsFile, 'utf8'));

const service = new PengajuanService({
  pengajuanRepo: new InMemoryPengajuanRepository(),
  programRepo: new InMemoryProgramRepository(programs),
  logger,
});
const server = createApp({ controller: createPengajuanController(service), logger });

server.listen(port, () => logger.info('server_started', { port, appEnv }));

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
