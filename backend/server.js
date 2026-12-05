import express from 'express';
import cors from 'cors';
import { randomBytes } from 'node:crypto';
import products from './routes/products.js';
import cart from './routes/cart.js';
import orders from './routes/orders.js';

const PORT = process.env.PORT || 5000;
if (!process.env.ADMIN_KEY) {
  process.env.ADMIN_KEY = randomBytes(6).toString('hex');
  console.log(`Admin key for this run: ${process.env.ADMIN_KEY}`);
}
const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));
app.use('/api/flavors', products);
app.use('/api/cart', cart);
app.use('/api/orders', orders);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message });
});
app.listen(PORT, () => console.log(`FRUVA API on http://localhost:${PORT}/api`));
