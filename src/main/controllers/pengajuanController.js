'use strict';

/**
 * Controller: menerjemahkan request ke pemanggilan service dan mengembalikan
 * { status, body }. Tidak ada logika bisnis di sini.
 */
function createPengajuanController(service) {
  return {
    create: async ({ body }) => ({ status: 201, body: { data: await service.ajukan(body) } }),

    getById: async ({ params }) => ({ status: 200, body: { data: await service.ambil(params.id) } }),

    list: async ({ query }) => {
      const data = await service.daftar({ nim: query.nim, status: query.status });
      return { status: 200, body: { data, total: data.length } };
    },
  };
}

module.exports = { createPengajuanController };
