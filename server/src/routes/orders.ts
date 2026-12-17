import { Router, type Request } from 'express';
import type { Knex } from 'knex';
import { AppError } from '../errors.js';
import { findOrderById, type Order } from '../db/orders.js';
import { currentUser } from '../middleware/auth.js';
import { createOrder, queryOrders } from '../services/orders.js';
import {
  backToCooking,
  cancelOrder,
  completeOrder,
  editOrder,
  markReady,
  reopenOrder,
  restoreOrder,
} from '../services/orderChanges.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.');

function orderId(req: Request): number {
  const raw = String(req.params.id);
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id)) throw notFound();
  return id;
}

// API.md bagian 5.
export function ordersRouter(db: Knex): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const { order, created } = await createOrder(db, req.body, currentUser(res).id);
    res.status(created ? 201 : 200).json(order);
  });

  router.get('/', async (req, res) => {
    res.json({ orders: await queryOrders(db, req.query as Record<string, unknown>) });
  });

  router.get('/:id', async (req, res) => {
    const order = await findOrderById(db, orderId(req));
    if (!order) throw notFound();
    res.json(order);
  });

  router.patch('/:id', async (req, res) => {
    res.json(await editOrder(db, orderId(req), req.body));
  });

  const actions: Record<string, (db: Knex, id: number, body: unknown) => Promise<Order>> = {
    ready: markReady,
    'back-to-cooking': backToCooking,
    complete: completeOrder,
    reopen: reopenOrder,
    cancel: cancelOrder,
    restore: restoreOrder,
  };
  for (const [path, action] of Object.entries(actions)) {
    router.post(`/:id/${path}`, async (req, res) => {
      res.json(await action(db, orderId(req), req.body));
    });
  }

  return router;
}
