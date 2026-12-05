import { useState } from 'react';
import { api } from '../api/client.js';

export default function AdminInventoryModal({ flavors, onClose, onSaved }) {
  const [key, setKey] = useState(''), [message, setMessage] = useState('');

  async function save(e, f) {
    e.preventDefault();
    const stock = Number(new FormData(e.target).get('stock'));
    try { await api.setStock(f.id, stock, key); await onSaved(); setMessage(`Saved ${f.name}: ${stock} cans`); }
    catch (err) { setMessage(err.message); }
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Inventory">
      <div className="sheet">
        <div className="line"><h2>FRUVA Inventory</h2><button onClick={onClose}>Close</button></div>
        <input type="password" placeholder="Admin key (printed in the backend terminal)" value={key} onChange={(e) => setKey(e.target.value)} />
        {flavors.map((f) => (
          <form className="line" key={f.id} onSubmit={(e) => save(e, f)}>
            <span>{f.name}</span>
            <input key={f.stock} name="stock" type="number" min="0" defaultValue={f.stock} aria-label={`${f.name} stock in cans`} />
            <button>Save</button>
          </form>
        ))}
        <p role="status">{message}</p>
      </div>
    </div>
  );
}
