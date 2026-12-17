import type { Knex } from 'knex';

// SCHEMA.md bagian 6.1 dan 6.2. sort_order dalam kategori mengikuti urutan baris tabel.
export const CATEGORIES = [
  { id: 1, name: 'Paket Hemat', sort_order: 1 },
  { id: 2, name: 'Paket Jumbo', sort_order: 2 },
  { id: 3, name: 'Lauk & Tambahan', sort_order: 3 },
];

const MENU_ROWS: [id: string, categoryId: number, name: string, price: number, hpp: number][] = [
  ['M004', 1, 'Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe', 15000, 8700],
  ['M005', 1, 'Ayam + Nasi + Lalap + Sambal', 13000, 7300],
  ['M006', 1, 'Ayam', 10000, 5500],
  ['M001', 2, 'Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe', 20000, 11600],
  ['M002', 2, 'Ayam + Nasi + Lalap + Sambal', 18000, 10100],
  ['M003', 2, 'Ayam', 15000, 8200],
  ['M007', 3, 'Ati Ampela Komplit', 12000, 6800],
  ['M008', 3, 'Telur Dadar/Ceplok Komplit', 12000, 6600],
  ['M009', 3, 'Telur Dadar/Ceplok', 5000, 2500],
  ['M010', 3, 'Ati/Ampela', 5000, 2600],
  ['M011', 3, 'Nasi', 5000, 2500],
  ['M012', 3, 'Tahu/Tempe', 1000, 500],
  ['M013', 3, 'Sambal', 3000, 1500],
  ['M014', 3, 'Kol Goreng Ekstra', 3000, 1600],
];

export const MENUS = MENU_ROWS.map(([id, category_id, name, price, hpp]) => ({
  id,
  category_id,
  name,
  price,
  hpp,
  is_active: 1,
  sort_order: MENU_ROWS.filter((r) => r[1] === category_id).findIndex((r) => r[0] === id) + 1,
}));

/** Mengisi kategori dan menu. Aman dijalankan ulang: baris yang sudah ada tidak diubah. */
export async function seedMenu(db: Knex): Promise<void> {
  await db.transaction(async (trx) => {
    await trx('categories').insert(CATEGORIES).onConflict('id').ignore();
    await trx('menus').insert(MENUS).onConflict('id').ignore();
  });
}
