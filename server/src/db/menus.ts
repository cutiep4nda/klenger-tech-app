import type { Knex } from 'knex';

export interface MenuRow {
  id: string;
  name: string;
  price: number;
  hpp: number;
  is_active: number;
  category_id: number;
  category_name: string;
}

/** Menu aktif, urut kategori lalu menu (SCHEMA.md 2.2–2.3). */
export async function listActiveMenus(db: Knex): Promise<MenuRow[]> {
  return db('menus as m')
    .join('categories as c', 'c.id', 'm.category_id')
    .where('m.is_active', 1)
    .orderBy([{ column: 'c.sort_order' }, { column: 'm.sort_order' }])
    .select('m.id', 'm.name', 'm.price', 'm.hpp', 'm.is_active', 'm.category_id', 'c.name as category_name');
}

export async function findMenusByIds(db: Knex, ids: string[]): Promise<MenuRow[]> {
  return db('menus as m')
    .join('categories as c', 'c.id', 'm.category_id')
    .whereIn('m.id', ids)
    .select('m.id', 'm.name', 'm.price', 'm.hpp', 'm.is_active', 'm.category_id', 'c.name as category_name');
}
