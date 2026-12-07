import { Router } from 'express';
import { db, listFlavors, toFlavor, HttpError } from '../db.js';

const r = Router();
r.get('/', (_req, res) => res.json(listFlavors()));
r.get('/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM flavors WHERE slug=?').get(req.params.slug);
  if (!row) throw new HttpError(404, 'Flavour not found');
  res.json(toFlavor(row));
});
r.patch('/:id/stock', (req, res) => {
  if (req.get('x-admin-key') !== process.env.ADMIN_KEY) throw new HttpError(401, 'Wrong admin key');
  const stock = req.body?.stock;
  if (!Number.isInteger(stock) || stock < 0 || stock > 1e6) throw new HttpError(400, 'Stock must be a whole number, 0 or more');
  if (!db.prepare('UPDATE flavors SET stock=? WHERE id=?').run(stock, Number(req.params.id)).changes)
    throw new HttpError(404, 'Flavour not found');
  res.json({ id: Number(req.params.id), stock });
});
export default r;
