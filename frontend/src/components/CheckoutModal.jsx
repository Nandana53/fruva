import { useState } from 'react';
import { api } from '../api/client.js';
import { money } from './CartDrawer.jsx';

export default function CheckoutModal({ onClose, onOrdered }) {
  const [order, setOrder] = useState(null), [tracked, setTracked] = useState(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      setOrder(await api.order(Object.fromEntries(new FormData(e.target))));
      onOrdered();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }
  async function track(e) {
    e.preventDefault(); setError(''); setTracked(null);
    try { setTracked(await api.track(new FormData(e.target).get('number').trim())); }
    catch (err) { setError(err.message); }
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Checkout">
      <div className="sheet">
        <div className="line"><h2>{order ? 'Order placed' : 'Checkout'}</h2><button onClick={onClose}>Close</button></div>
        {order ? <p>Your order number is <strong>{order.orderNumber}</strong>. Total {money(order.total)}.</p> : (
          <form onSubmit={submit}>
            <input name="name" placeholder="Full name" required />
            <input name="email" type="email" placeholder="Email" required />
            <textarea name="address" placeholder="Delivery address" rows="3" required />
            <p>No payment is collected. This records the order and reserves stock.</p>
            <button className="solid" disabled={busy}>{busy ? 'Placing…' : 'Place order'}</button>
          </form>
        )}
        <form onSubmit={track}>
          <input name="number" placeholder="Track an order, e.g. FRV-1234" required />
          <button>Track</button>
        </form>
        {tracked && <p>{tracked.orderNumber}: {tracked.status}, {money(tracked.total)}<br />{tracked.items.map((i) => `${i.title} × ${i.qty}`).join(', ')}</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </div>
  );
}
