const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function cartId() {
  let id = localStorage.getItem('fruva-cart');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('fruva-cart', id); }
  return id;
}
async function call(path, { method = 'GET', body, headers } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-cart-id': cartId(), ...headers },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
export const api = {
  flavors: () => call('/flavors'),
  cart: () => call('/cart'),
  addToCart: (body) => call('/cart', { method: 'POST', body }),
  removeFromCart: (id) => call(`/cart/${id}`, { method: 'DELETE' }),
  order: (body) => call('/orders', { method: 'POST', body }),
  track: (n) => call(`/orders/${encodeURIComponent(n)}`),
  setStock: (id, stock, key) => call(`/flavors/${id}/stock`, { method: 'PATCH', body: { stock }, headers: { 'x-admin-key': key } }),
};
