export const money = (n) => `₹${n.toLocaleString('en-IN')}`;

export default function CartDrawer({ open, items, onClose, onRemove, onCheckout }) {
  const total = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  return (
    <aside className={`drawer ${open ? 'open' : ''}`} aria-label="Cart">
      <div className="line"><h2>Cart</h2><button onClick={onClose}>Close</button></div>
      {!items.length && <p>Your cart is empty. Choose a pack and add it.</p>}
      {items.map((i) => (
        <div className="line" key={i.id}>
          <span>{i.title} × {i.qty}<br />{money(i.unitPrice * i.qty)}</span>
          <button onClick={() => onRemove(i.id)}>Remove</button>
        </div>
      ))}
      <div className="price">{money(total)}</div>
      <button className="solid" disabled={!items.length} onClick={onCheckout}>Checkout</button>
    </aside>
  );
}
