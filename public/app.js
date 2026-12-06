const $ = s => document.querySelector(s), app = $('#app');
const fmt = n => '₹' + Number(n).toLocaleString('en-IN');
let cart = JSON.parse(localStorage.cart || '[]'), user = JSON.parse(localStorage.user || 'null'), token = localStorage.token || '';
const CATS = { Fashion: '👗', Electronics: '📱', Beauty: '💄', Home: '🏠' };

 function imageFor(p) {
  const name = p.name.toLowerCase();

  if (name.includes('headphone'))
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600';

  if (name.includes('shoe') || name.includes('sneaker'))
    return 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600';

  if (name.includes('laptop'))
    return 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600';

  if (name.includes('watch'))
    return 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600';

  const images = {
    Fashion: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600',
    Electronics: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=600',
    Beauty: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600',
    Home: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=600'
  };

  return images[p.category] || images.Fashion;
}

async function api(url, opt = {}) {
  const r = await fetch('/api' + url, { ...opt, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: opt.body && JSON.stringify(opt.body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
function saveCart() { localStorage.cart = JSON.stringify(cart); $('#badge').textContent = cart.reduce((a, c) => a + c.qty, 0); }
function header() { $('#acct').textContent = user ? `Hi, ${user.name.split(' ')[0]} (Log out)` : 'Log in'; $('#acct').href = user ? '#/logout' : '#/login'; }

const stock = p => p.stock > 10 ? '<span class="ok">In stock</span>' : p.stock > 0 ? `<span class="no">Only ${p.stock} left</span>` : '<span class="no">Out of stock</span>';
const card = p => `<div class="card">
  <a class="thumb" href="#/product/${p.id}">
    <img
      src="${imageFor(p)}"
      alt="${p.name}"
      onerror="this.src='https://placehold.co/400x400?text=Image+Not+Found'">
  </a>
  <div class="in">
    <span class="meta">${p.category} · ★ ${p.rating}</span>
    <h3>${p.name}</h3>
    <div>
      <span class="price">${fmt(p.price)}</span>
      ${p.old_price ? `<span class="old">${fmt(p.old_price)}</span>` : ''}
    </div>
    <div class="meta">${stock(p)}</div>
    <button class="btn" ${p.stock ? '' : 'disabled'}
      onclick="addToCart(${p.id},1)">Add to cart</button>
  </div>
</div>`;
async function addToCart(id, qty) {
  const p = await api('/products/' + id), line = cart.find(c => c.id === id), have = line ? line.qty : 0;
  if (have + qty > p.stock) return toast(`Only ${p.stock} available.`);
  line ? line.qty += qty : cart.push({
  id,
  qty,
  name: p.name,
  price: p.price,
  image: imageFor(p),
  stock: p.stock
});
  saveCart(); toast('Added to cart');
}
function changeQty(id, d) {
  const l = cart.find(c => c.id === id); l.qty += d;
  if (l.qty > l.stock) { l.qty = l.stock; toast('Stock limit reached.'); }
  if (l.qty < 1) cart = cart.filter(c => c.id !== id);
  saveCart(); route();
}

const pages = {
  async home() {
    const top = (await api('/products?sort=rating')).slice(0, 4);
    app.innerHTML = `<section class="hero"><div><h1>Discover more. Shop smarter.</h1><p>Fashion, electronics, beauty and home essentials — clear prices, secure checkout and fast delivery in one clean store.</p><a class="btn" href="#/shop">Shop now</a></div><div class="art" aria-hidden="true">🎧👟🕯️</div></section>
    <h2>Shop by category</h2><div class="cats">${Object.entries(CATS).map(([c, e]) => `<a class="cat" href="#/shop?cat=${c}"><i>${e}</i>${c}</a>`).join('')}</div>
    <h2>Top-rated products</h2><div class="grid">${top.map(card).join('')}</div>
    <h2>Why ShopSphere</h2><div class="trust"><div><b>Secure checkout</b><p class="meta">Totals are verified on the server.</p></div><div><b>Free shipping</b><p class="meta">On orders above ₹999.</p></div><div><b>Easy returns</b><p class="meta">7-day return window.</p></div><div><b>Order tracking</b><p class="meta">See every order in your account.</p></div></div>`;
  },
  async shop(qs) {
    const p = new URLSearchParams(qs), cat = p.get('cat') || '', q = p.get('q') || '', sort = p.get('sort') || '';
    const list = await api(`/products?category=${encodeURIComponent(cat)}&q=${encodeURIComponent(q)}&sort=${sort}`);
    const go = (k, v) => { p.set(k, v); location.hash = '#/shop?' + p; };
    window.go = go;
    app.innerHTML = `<h1>${cat || 'All products'}${q ? ` – results for "${q}"` : ''}</h1><div class="tools" style="margin-top:14px">
      <select onchange="go('cat',this.value)" aria-label="Category"><option value="">All categories</option>${Object.keys(CATS).map(c => `<option ${c === cat ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <select onchange="go('sort',this.value)" aria-label="Sort"><option value="">Sort: Featured</option><option value="low" ${sort === 'low' ? 'selected' : ''}>Price: low to high</option><option value="high" ${sort === 'high' ? 'selected' : ''}>Price: high to low</option><option value="rating" ${sort === 'rating' ? 'selected' : ''}>Top rated</option></select></div>
      ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : '<div class="empty"><h3>No products found</h3><p>Try a different keyword or category.</p></div>'}`;
  },
  async product(id) {
    const p = await api('/products/' + id); window.q = 1;
    app.innerHTML = `<div class="detail"><div class="thumb">
  <img
    src="${imageFor(p)}"
    alt="${p.name}"
    onerror="this.src='https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600'"
  >
  </div><span class="meta">${p.category} · ★ ${p.rating}</span><h1>${p.name}</h1>
      <p><span class="price">${fmt(p.price)}</span>${p.old_price ? `<span class="old">${fmt(p.old_price)}</span>` : ''}</p><p class="meta" style="margin:10px 0">${stock(p)}</p>
      <p style="margin-bottom:22px">${p.description}</p>
      <div class="qty"><button onclick="q=Math.max(1,q-1);$('#qv').textContent=q" aria-label="Decrease">−</button><span id="qv">1</span><button onclick="q=Math.min(${p.stock},q+1);$('#qv').textContent=q" aria-label="Increase">+</button></div>
      <p style="margin-top:20px"><button class="btn" ${p.stock ? '' : 'disabled'} onclick="addToCart(${p.id},q)">Add to cart</button> <a class="btn alt" href="#/cart">Go to cart</a></p></div></div>`;
  },
  cart() {
    if (!cart.length) return app.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><p>Add something you like.</p><br><a class="btn" href="#/shop">Browse products</a></div>';
    const sub = cart.reduce((a, c) => a + c.price * c.qty, 0), ship = sub >= 999 ? 0 : 49;
    app.innerHTML = `<h1>Shopping cart</h1><div class="layout" style="margin-top:18px"><div class="panel">${cart.map(c => `<div class="row"><div class="e">
  <img
    src="${imageFor(c)}"
    alt="${c.name}"
    onerror="this.src='https://placehold.co/200x200?text=Product'">
</div>
    <div class="g"><b>${c.name}</b><div class="meta">${fmt(c.price)} each</div></div>
      <div class="qty"><button onclick="changeQty(${c.id},-1)" aria-label="Decrease">−</button><span>${c.qty}</span><button onclick="changeQty(${c.id},1)" aria-label="Increase">+</button></div>
      <b style="width:90px;text-align:right">${fmt(c.price * c.qty)}</b><button class="btn alt" onclick="changeQty(${c.id},-999)">Remove</button></div>`).join('')}</div>
      <div class="panel sum"><h3>Order summary</h3><p><span>Subtotal</span><span>${fmt(sub)}</span></p><p><span>Shipping</span><span>${ship ? fmt(ship) : 'Free'}</span></p><p class="t"><span>Total</span><span>${fmt(sub + ship)}</span></p><a class="btn" style="width:100%;text-align:center" href="#/checkout">Proceed to checkout</a></div></div>`;
  },
  checkout() {
    if (!user) { toast('Log in to place your order.'); return location.hash = '#/login'; }
    if (!cart.length) return location.hash = '#/cart';
    const sub = cart.reduce((a, c) => a + c.price * c.qty, 0), ship = sub >= 999 ? 0 : 49;
    app.innerHTML = `<h1>Checkout</h1><div class="layout" style="margin-top:18px"><form class="panel f" id="co"><label>Delivery address<textarea id="addr" rows="4" required placeholder="House no., street, city, state, PIN code"></textarea></label>
      <label>Payment method<select id="pay"><option>Cash on Delivery</option><option>UPI (demo)</option><option>Card (demo)</option></select></label>
      <p class="meta">Demo store: no real payment is taken.</p><button class="btn" id="po">Place order</button></form>
      <div class="panel sum"><h3>Order summary</h3>${cart.map(c => `<p><span>${c.name} × ${c.qty}</span><span>${fmt(c.price * c.qty)}</span></p>`).join('')}<p><span>Shipping</span><span>${ship ? fmt(ship) : 'Free'}</span></p><p class="t"><span>Total</span><span>${fmt(sub + ship)}</span></p></div></div>`;
    $('#co').onsubmit = async e => {
      e.preventDefault(); $('#po').disabled = true;
      try {
        const r = await api('/orders', { method: 'POST', body: { items: cart.map(c => ({ id: c.id, qty: c.qty })), address: $('#addr').value, payment: $('#pay').value } });
        cart = []; saveCart();
        app.innerHTML = `<div class="empty"><h1 class="ok" style="color:var(--green)">Order placed!</h1><p>Order #${r.id} · Total ${fmt(r.total)}</p><br><a class="btn" href="#/orders">View my orders</a></div>`;
      } catch (err) { toast(err.message); $('#po').disabled = false; }
    };
  },
  login(_, mode = 'login') {
    const reg = mode === 'register';
    app.innerHTML = `<form class="panel f authbox" id="af"><h2 style="margin:0">${reg ? 'Create account' : 'Log in'}</h2>
      ${reg ? '<label>Full name<input id="n" required></label>' : ''}<label>Email<input id="e" type="email" required></label><label>Password<input id="p" type="password" minlength="6" required></label>
      <button class="btn">${reg ? 'Create account' : 'Log in'}</button><p class="meta">${reg ? 'Already registered? <a href="#/login">Log in</a>' : 'New here? <a href="#/register">Create an account</a>'}</p></form>`;
    $('#af').onsubmit = async e => {
      e.preventDefault();
      try {
        const d = await api(reg ? '/register' : '/login', { method: 'POST', body: { name: reg ? $('#n').value : undefined, email: $('#e').value, password: $('#p').value } });
        token = localStorage.token = d.token; user = d.user; localStorage.user = JSON.stringify(user); header(); toast('Welcome, ' + user.name); location.hash = cart.length ? '#/checkout' : '#/';
      } catch (err) { toast(err.message); }
    };
  },
  register() { pages.login('', 'register'); },
  logout() { token = ''; user = null; localStorage.removeItem('token'); localStorage.removeItem('user'); header(); toast('Logged out'); location.hash = '#/'; },
  async orders() {
    if (!user) { location.hash = '#/login'; return; }
    const os = await api('/orders');
    app.innerHTML = `<h1>My orders</h1><div style="margin-top:18px;display:grid;gap:16px">${os.length ? os.map(o => `<div class="panel"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px"><b>Order #${o.id}</b><span class="badge">${o.status}</span></div>
      <p class="meta">${new Date(o.created + 'Z').toLocaleString()} · ${o.payment}</p>${o.items.map(i => `<p>${i.name} × ${i.qty} — ${fmt(i.price * i.qty)}</p>`).join('')}<p><b>Total: ${fmt(o.total)}</b></p><p class="meta">Ship to: ${o.address}</p></div>`).join('') : '<div class="empty"><h3>No orders yet</h3><a class="btn" href="#/shop">Start shopping</a></div>'}</div>`;
  }
};

async function route() {
  const [path, qs = ''] = (location.hash.slice(2) || 'home').split('?'), [name, arg] = path.split('/');
  window.scrollTo(0, 0);
  try { await (pages[name] || pages.home)(name === 'shop' ? qs : arg); }
  catch (e) { app.innerHTML = `<div class="empty"><h3>${e.message}</h3><a href="#/">Back to home</a></div>`; }
}
$('#sf').onsubmit = e => { e.preventDefault(); location.hash = '#/shop?q=' + encodeURIComponent($('#q').value); };
window.addEventListener('hashchange', route);
header(); saveCart(); route();
