import { Router } from 'express';
import { placeOrder, getOrder, HttpError } from '../db.js';

const r = Router();
r.post('/', (req, res) => {
  const clean = (v) => String(v ?? '').trim().slice(0, 300);
  const name = clean(req.body?.name), email = clean(req.body?.email), address = clean(req.body?.address);
  if (!name || !address || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a name, a valid email and an address');
  res.status(201).json(placeOrder(req.get('x-cart-id') || '', { name, email, address }));
});
r.get('/:orderNumber', (req, res) => res.json(getOrder(req.params.orderNumber.toUpperCase())));
export default r;
