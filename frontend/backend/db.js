
// SQLite via Node's built-in module
import { DatabaseSync } from 'node:sqlite';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Database path for local development and Vercel
const file = process.env.VERCEL
  ? '/tmp/fruva.db'
  : (process.env.DB_FILE || fileURLToPath(new URL('./fruva.db', import.meta.url)));

export const db = new DatabaseSync(file);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS flavors (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  notes TEXT NOT NULL,
  bg_from TEXT,
  bg_to TEXT,
  accent TEXT,
  label TEXT,
  price_6 INTEGER NOT NULL,
  price_12 INTEGER NOT NULL,
  nutrition TEXT NOT NULL,
  stock INTEGER NOT NULL CHECK (stock >= 0)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY,
  cart_id TEXT NOT NULL,
  flavor_id INTEGER REFERENCES flavors(id),
  pack TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  name TEXT,
  email TEXT,
  address TEXT,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id),
  title TEXT,
  qty INTEGER,
  unit_price INTEGER
);
`);

// Sample nutrition values
const nutrition = JSON.stringify({
  calories: 60,
  fat: '0g',
  sodium: '25mg',
  carbs: '15g',
  sugars: '14g',
  protein: '0g'
});

// Sample flavour data
const SEED = [
  [
    'blue-raspberry',
    'Electric Blue Raspberry',
    'Blue raspberry · rock candy · cool finish',
    '#051937',
    '#00d2ff',
    '#00f0ff',
    '#0866c6'
  ],
  [
    'watermelon-fizz',
    'Sour Watermelon Fizz',
    'Ripe melon · sour candy · lively snap',
    '#3b041e',
    '#ff2a7a',
    '#39ff14',
    '#c41458'
  ],
  [
    'mango-peach',
    'Mango Peach Pop',
    'Golden mango · soft peach · honeyed',
    '#4a1500',
    '#ff9a00',
    '#ffd000',
    '#c96200'
  ],
  [
    'grape-rush',
    'Grape Soda Rush',
    'Concord grape · violet candy · deep',
    '#180438',
    '#9d00ff',
    '#d580ff',
    '#5b0fa8'
  ],
  [
    'strawberry-lemonade',
    'Strawberry Lemonade Twist',
    'Strawberry · lemon zest · bright',
    '#470615',
    '#ff4b5c',
    '#fff01f',
    '#c81d35'
  ]
];

export function seed() {
  const add = db.prepare(`
    INSERT OR IGNORE INTO flavors
    (slug, name, notes, bg_from, bg_to, accent, label,
     price_6, price_12, nutrition, stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, 540, 999, ?, 240)
  `);

  for (const f of SEED) {
    add.run(...f, nutrition);
  }
}

export const VARIETY_PRICE = 1099;

const VARIETY_MIX = [3, 3, 2, 2, 2];

export const PACKS = ['6', '12', 'variety'];

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const toFlavor = (r) => ({
  ...r,
  nutrition: JSON.parse(r.nutrition)
});

export const listFlavors = () =>
  db.prepare('SELECT * FROM flavors ORDER BY id')
    .all()
    .map(toFlavor);

export function checkLine({ flavorId, pack, qty }) {
  if (!PACKS.includes(pack)) {
    throw new HttpError(400, 'Unknown pack size');
  }

  if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
    throw new HttpError(400, 'Quantity must be 1 to 20');
  }

  if (
    pack !== 'variety' &&
    !db.prepare('SELECT 1 FROM flavors WHERE id=?')
      .get(flavorId ?? 0)
  ) {
    throw new HttpError(400, 'Unknown flavour');
  }
}

export const getCart = (cartId) =>
  db.prepare(`
    SELECT
      c.id,
      c.flavor_id AS flavorId,
      c.pack,
      c.qty,
      CASE
        WHEN c.pack = 'variety' THEN 'Variety Box'
        ELSE f.name || ' · ' || c.pack || '-Pack'
      END AS title,
      CASE
        WHEN c.pack = 'variety' THEN ${VARIETY_PRICE}
        WHEN c.pack = '6' THEN f.price_6
        ELSE f.price_12
      END AS unitPrice
    FROM cart_items c
    LEFT JOIN flavors f ON f.id = c.flavor_id
    WHERE c.cart_id = ?
    ORDER BY c.id
  `).all(cartId);

// Place order and update stock
export function placeOrder(cartId, { name, email, address }) {
  db.exec('BEGIN IMMEDIATE');

  try {
    const items = getCart(cartId);

    if (!items.length) {
      throw new HttpError(400, 'Your cart is empty');
    }

    const flavors = listFlavors();
    const need = new Map();

    const take = (id, n) =>
      need.set(id, (need.get(id) || 0) + n);

    for (const i of items) {
      if (i.pack === 'variety') {
        flavors.forEach((f, k) =>
          take(f.id, VARIETY_MIX[k] * i.qty)
        );
      } else {
        take(i.flavorId, Number(i.pack) * i.qty);
      }
    }

    const deduct = db.prepare(`
      UPDATE flavors
      SET stock = stock - ?
      WHERE id = ? AND stock >= ?
    `);

    for (const [id, n] of need) {
      if (!deduct.run(n, id, n).changes) {
        const flavor = flavors.find((f) => f.id === id);

        throw new HttpError(
          409,
          `Not enough stock for ${flavor?.name || 'this flavour'}`
        );
      }
    }

    const total = items.reduce(
      (s, i) => s + i.unitPrice * i.qty,
      0
    );

    let orderNumber;

    do {
      orderNumber = `FRV-${randomInt(1000, 10000)}`;
    } while (
      db.prepare(
        'SELECT 1 FROM orders WHERE order_number=?'
      ).get(orderNumber)
    );

    const id = db.prepare(`
      INSERT INTO orders
      (order_number, name, email, address, total)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      orderNumber,
      name,
      email,
      address,
      total
    ).lastInsertRowid;

    const line = db.prepare(`
      INSERT INTO order_items
      (order_id, title, qty, unit_price)
      VALUES (?, ?, ?, ?)
    `);

    for (const i of items) {
      line.run(id, i.title, i.qty, i.unitPrice);
    }

    db.prepare(
      'DELETE FROM cart_items WHERE cart_id=?'
    ).run(cartId);

    db.exec('COMMIT');

    return {
      orderNumber,
      total,
      status: 'confirmed'
    };

  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// Public order tracking
export function getOrder(number) {
  const o = db.prepare(`
    SELECT
      id,
      order_number AS orderNumber,
      total,
      status,
      created_at AS createdAt
    FROM orders
    WHERE order_number=?
  `).get(number);

  if (!o) {
    throw new HttpError(404, 'Order not found');
  }

  const { id, ...rest } = o;

  return {
    ...rest,
    items: db.prepare(`
      SELECT
        title,
        qty,
        unit_price AS unitPrice
      FROM order_items
      WHERE order_id=?
    `).all(id)
  };
}

// Seed initial data
seed();

// Reset database when explicitly requested
if (process.argv.includes('--reset')) {
  db.exec(`
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM cart_items;
    DELETE FROM flavors;
  `);

  seed();

  console.log('Database reset and seeded.');
}
