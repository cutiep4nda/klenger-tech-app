import { Router } from 'express';
import type { Knex } from 'knex';
import { listActiveMenus } from '../db/menus.js';

// API.md bagian 4. HPP tidak dikirim ke klien. Kategori tanpa menu aktif tidak ditampilkan.
export function menusRouter(db: Knex): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    const categories: { id: number; name: string; menus: { id: string; name: string; price: number }[] }[] = [];
    for (const m of await listActiveMenus(db)) {
      let cat = categories.at(-1);
      if (cat?.id !== m.category_id) categories.push((cat = { id: m.category_id, name: m.category_name, menus: [] }));
      cat.menus.push({ id: m.id, name: m.name, price: m.price });
    }
    res.json({ categories });
  });
  return router;
}
