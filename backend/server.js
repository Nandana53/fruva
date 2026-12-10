
import express from 'express';
import cors from 'cors';
import { randomBytes } from 'node:crypto';

import products from './routes/products.js';
import cart from './routes/cart.js';
import orders from './routes/orders.js';

const PORT = process.env.PORT || 5000;

if (!process.env.ADMIN_KEY) {
  process.env.ADMIN_KEY = randomBytes(32).toString('hex');
  console.warn('ADMIN_KEY was not configured. A temporary key was generated.');
}

const app = express();

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173'
}));

// Middleware
app.use(express.json({ limit: '20kb' }));

// API routes
app.use('/api/flavors', products);
app.use('/api/cart', cart);
app.use('/api/orders', orders);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'OK',
    message: 'FRUVA backend is running!'
  });
});

// Not found
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handling
app.use((err, _req, res, _next) => {
  const status = err.status || 500;

  console.error(err);

  res.status(status).json({
    error: status === 500 ? 'Something went wrong' : err.message
  });
});

// Start local Express server
app.listen(PORT, () => {
  console.log(`FRUVA API running on port ${PORT}`);
});
