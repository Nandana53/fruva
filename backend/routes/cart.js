import { Router } from 'express';
import { db, getCart, checkLine, HttpError } from '../db.js';

const r = Router();
r.use((req, _res, next) => {
  req.cartId = req.get('x-cart-id') || '';
  next(/^[\w-]{8,64}$/.test(req.cartId) ? undefined : new HttpError(400, 'Missing cart id'));
});
r.get('/', (req, res) => res.json(getCart(req.cartId)));
r.post('/', (req, res) => {
  const { pack, qty = 1 } = req.body || {};
  const flavorId = pack === 'variety' ? null : req.body?.flavorId;
  checkLine({ flavorId, pack, qty });
  const same = db.prepare('SELECT id, qty FROM cart_items WHERE cart_id=? AND flavor_id IS ? AND pack=?').get(req.cartId, flavorId, pack);
  if (same) db.prepare('UPDATE cart_items SET qty=? WHERE id=?').run(Math.min(20, same.qty + qty), same.id);
  else db.prepare('INSERT INTO cart_items (cart_id,flavor_id,pack,qty) VALUES (?,?,?,?)').run(req.cartId, flavorId, pack, qty);
  res.status(201).json(getCart(req.cartId));
});
r.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE id=? AND cart_id=?').run(Number(req.params.id), req.cartId);
  res.json(getCart(req.cartId));
});
export default r;
