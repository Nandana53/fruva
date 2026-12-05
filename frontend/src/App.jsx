import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api/client.js';
import { PALETTES } from './palettes.js';
import Backdrop from './components/Backdrop.jsx';
import Fx from './components/Fx.jsx';
import useCursorLetters from './useCursorLetters.js';
import CanScene3D from './components/CanScene3D.jsx';
import FlavorSwitcher from './components/FlavorSwitcher.jsx';
import CartDrawer, { money } from './components/CartDrawer.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import AdminInventoryModal from './components/AdminInventoryModal.jsx';

const VIEWS = ['Showcase', 'Ingredients & Fizz', '360° Nutrition & Shop'];
const CALLOUTS = [['Real Fruit Extract', 'Flavour that starts with fruit.'], ['Zero Artificial Dyes', 'Nothing synthetic for colour.'], ['Crisp Candy Fizz', 'Sweet up front, sharp and clean after.']];

export default function App() {
  const [flavors, setFlavors] = useState([]), [cart, setCart] = useState([]);
  const [index, setIndex] = useState(0), [view, setView] = useState(0), [pack, setPack] = useState('6');
  const [drawer, setDrawer] = useState(false), [modal, setModal] = useState(null);
  const [popCount, setPopCount] = useState(0), [error, setError] = useState('');
  const lock = useRef(0), touch = useRef(null);

  const load = useCallback(async () => setFlavors(await api.flavors()), []);
  const run = (promise) => promise.then(() => setError('')).catch((e) => setError(e.message));
  useEffect(() => {
    run(Promise.all([load(), api.cart().then(setCart)]));
  }, [load]);
  useCursorLetters();

  const blocked = drawer || modal;
  const go = useCallback((v) => setView(Math.max(0, Math.min(2, v))), []);
  const onWheel = (e) => {
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (blocked || Math.abs(d) < 12) return;
    const now = Date.now();
    if (now > lock.current) go(view + Math.sign(d));
    lock.current = now + 350;
  };
  const onTouchStart = (e) => {
    touch.current = e.target.closest('canvas,button,input,textarea,.drawer,.modal') ? null : [e.touches[0].clientX, e.touches[0].clientY];
  };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const x = e.changedTouches[0].clientX - touch.current[0], y = e.changedTouches[0].clientY - touch.current[1];
    const d = Math.abs(x) > Math.abs(y) ? x : y;
    if (Math.abs(d) > 50) go(view - Math.sign(d));
  };

  const f = flavors[index];
  if (!f) return <div className="loading">{error ? `${error}. Is the backend running on port 5000?` : 'Chilling the cans…'}</div>;

  const price = pack === 'variety' ? 1099 : f[`price_${pack}`];
  const addToCart = () => run(api.addToCart({ flavorId: f.id, pack }).then((c) => { setCart(c); setDrawer(true); }));

  return (
    <main style={{ '--acc': PALETTES[index % PALETTES.length].c }} onWheel={onWheel} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <Backdrop index={index} view={view} />
      <CanScene3D flavors={flavors} slug={f.slug} view={view} popCount={popCount} />

      <div className="track" style={{ transform: `translateX(${(-view * 100) / 3}%)` }}>
        <section className="page" inert={view === 0 ? undefined : ''}>
          <div className="hero"><h1><Fx key={f.slug}>{f.name}</Fx></h1><p>{f.notes}</p></div>
          <p className="hint">Drag the can to rotate 360°. Scroll or swipe to turn the page.</p>
        </section>
        <section className="page" inert={view === 1 ? undefined : ''}>
          <div className="side"><h2><Fx>Ingredients & Fizz</Fx></h2><p>{f.notes}</p></div>
          <div className="panel">
            {CALLOUTS.map(([t, d]) => <div className="card" key={t}><h3><Fx>{t}</Fx></h3><p>{d}</p></div>)}
          </div>
        </section>
        <section className="page" inert={view === 2 ? undefined : ''}>
          <div className="side">
            <h2><Fx>Turn it around.</Fx></h2>
            <p>{f.nutrition.calories} calories per can.</p>
            <div><button onClick={() => setPopCount((n) => n + 1)}>Pop Tab</button></div>
          </div>
          <div className="panel">
            <h2><Fx>Take it home</Fx></h2>
            <div className="row">
              {[['6', '6-Pack'], ['12', '12-Pack'], ['variety', 'Variety Box']].map(([v, t]) => (
                <button key={v} aria-pressed={pack === v} onClick={() => setPack(v)}>{t}</button>
              ))}
            </div>
            <div className="price">{money(price)}</div>
            <p>{f.stock > 0 ? `${f.stock} cans of this flavour in stock` : 'This flavour is sold out'}</p>
            <div className="row"><button className="solid" onClick={addToCart}>Add to Cart</button></div>
          </div>
        </section>
      </div>

      <header>
        <div className="logo"><Fx>FRUVA</Fx></div>
        <nav>
          {VIEWS.map((v, i) => <button key={v} aria-current={view === i} onClick={() => go(i)}>{v}</button>)}
          <button onClick={() => setModal('checkout')}>Track</button>
          <button onClick={() => setModal('admin')}>Admin</button>
          <button onClick={() => setDrawer(true)}>Cart ({cart.reduce((s, i) => s + i.qty, 0)})</button>
        </nav>
      </header>
      <div className="bar"><FlavorSwitcher flavors={flavors} index={index} onChange={setIndex} /></div>
      {error && <p className="notice error" role="alert">{error}</p>}

      <CartDrawer open={drawer} items={cart} onClose={() => setDrawer(false)}
        onRemove={(id) => run(api.removeFromCart(id).then(setCart))}
        onCheckout={() => { setDrawer(false); setModal('checkout'); }} />
      {modal === 'checkout' && <CheckoutModal onClose={() => setModal(null)} onOrdered={() => { setCart([]); run(load()); }} />}
      {modal === 'admin' && <AdminInventoryModal flavors={flavors} onClose={() => setModal(null)} onSaved={load} />}
    </main>
  );
}
