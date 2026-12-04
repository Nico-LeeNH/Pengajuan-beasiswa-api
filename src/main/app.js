'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { AppError } = require('./errors');

const MAX_BODY_BYTES = 1024 * 1024;
const INDEX_HTML = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(new AppError(413, 'PAYLOAD_TOO_LARGE', 'Ukuran body melebihi batas'));
      if (size === 0) return resolve(undefined);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new AppError(400, 'BAD_JSON', 'Body bukan JSON yang valid'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body, requestId) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'X-Request-Id': requestId,
  });
  res.end(payload);
}

function buildRoutes(controller) {
  return [
    { method: 'GET', pattern: /^\/health$/, handler: async () => ({ status: 200, body: { status: 'ok' } }) },
    { method: 'POST', pattern: /^\/api\/v1\/pengajuan$/, handler: controller.create },
    { method: 'GET', pattern: /^\/api\/v1\/pengajuan$/, handler: controller.list },
    { method: 'GET', pattern: /^\/api\/v1\/pengajuan\/([^/]+)$/, handler: controller.getById, params: ['id'] },
  ];
}

/** Membuat http.Server (belum listen) agar mudah diuji. */
function createApp({ controller, logger, maxBodyBytes = MAX_BODY_BYTES }) {
  const routes = buildRoutes(controller);

  return http.createServer(async (req, res) => {
    const started = process.hrtime.bigint();
    const incomingId = req.headers['x-request-id'];
    const requestId = typeof incomingId === 'string' && /^[\w-]{1,64}$/.test(incomingId) ? incomingId : randomUUID();
    const reqPath = (req.url || '').split('?')[0];
    let status = 500;

    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/') {
        status = 200;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'X-Request-Id': requestId });
        res.end(INDEX_HTML);
        return;
      }
      const candidates = routes.filter((r) => r.pattern.test(url.pathname));
      if (candidates.length === 0) throw new AppError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan');
      const route = candidates.find((r) => r.method === req.method);
      if (!route) throw new AppError(405, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan untuk endpoint ini');

      const match = url.pathname.match(route.pattern);
      const params = {};
      (route.params || []).forEach((name, i) => {
        params[name] = match[i + 1];
      });
      const body = req.method === 'POST' ? await readJsonBody(req, maxBodyBytes) : undefined;
      const result = await route.handler({ params, query: Object.fromEntries(url.searchParams), body });

      status = result.status;
      send(res, status, result.body, requestId);
    } catch (err) {
      const known = err instanceof AppError;
      status = known ? err.status : 500;
      if (!known) logger.error('unhandled_error', { requestId, message: err.message });
      send(
        res,
        status,
        {
          error: {
            code: known ? err.code : 'INTERNAL_ERROR',
            message: known ? err.message : 'Terjadi kesalahan pada server',
            ...(known && err.details ? { details: err.details } : {}),
          },
        },
        requestId,
      );
    } finally {
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      logger.info('request', { requestId, method: req.method, path: reqPath, status, durationMs: Math.round(durationMs * 10) / 10 });
    }
  });
}

module.exports = { createApp };
