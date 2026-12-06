const express = require('express'), Database = require('better-sqlite3'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken'), path = require('path');
const SECRET = process.env.JWT_SECRET || 'shopsphere-dev-secret-change-me';
const PORT = process.env.PORT || 3000;
const db = new Database(path.join(__dirname, 'shopsphere.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, category TEXT, price INTEGER, old_price INTEGER, rating REAL, stock INTEGER, emoji TEXT, description TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, subtotal INTEGER, shipping INTEGER, total INTEGER, address TEXT, payment TEXT, status TEXT DEFAULT 'Placed', created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, name TEXT, price INTEGER, qty INTEGER);`);

if (!db.prepare('SELECT COUNT(*) c FROM products').get().c) {
  const ins = db.prepare('INSERT INTO products(name,category,price,old_price,rating,stock,emoji,description) VALUES(?,?,?,?,?,?,?,?)');
  [
    ['Classic Denim Jacket','Fashion',2499,2999,4.5,25,'🧥','Mid-weight denim jacket with a relaxed fit, metal buttons and two chest pockets. Pairs with almost everything.'],
    ['Urban Running Sneakers','Fashion',3299,null,4.6,40,'👟','Lightweight breathable mesh sneakers with cushioned sole for daily runs and all-day comfort.'],
    ['Leather Everyday Backpack','Fashion',1899,2299,4.3,18,'🎒','Water-resistant backpack with 15-inch laptop sleeve and organised inner pockets.'],
    ['Aviator Sunglasses','Fashion',999,null,4.2,60,'🕶️','UV400 polarised lenses in a lightweight metal frame.'],
    ['Wireless Noise-Cancelling Headphones','Electronics',7999,9999,4.7,30,'🎧','Active noise cancellation, 40-hour battery life and fast USB-C charging.'],
    ['Smart Fitness Watch','Electronics',4499,5499,4.4,35,'⌚','Heart-rate, SpO2 and sleep tracking with a bright AMOLED display and 7-day battery.'],
    ['Ultrabook Laptop 14"','Electronics',46999,52999,4.6,10,'💻','14-inch FHD display, 16GB RAM, 512GB SSD. Light, fast and ideal for work and study.'],
    ['Portable Bluetooth Speaker','Electronics',2199,null,4.3,50,'🔊','Waterproof speaker with deep bass and 12 hours of playtime.'],
    ['Vitamin C Face Serum','Beauty',649,799,4.5,80,'🧴','Brightening serum with 10% Vitamin C and hyaluronic acid. Suitable for all skin types.'],
    ['Hydrating Sunscreen SPF 50','Beauty',449,null,4.4,100,'🌞','Lightweight, non-greasy broad-spectrum sunscreen with no white cast.'],
    ['Aromatic Soy Candle Set','Home',799,999,4.6,45,'🕯️','Set of 3 hand-poured soy candles: lavender, vanilla and sandalwood.'],
    ['Ceramic Dinner Set (16 pcs)','Home',3499,3999,4.5,15,'🍽️','Microwave-safe ceramic dinner set for four, in a matte finish.'],
  ].forEach(p => ins.run(...p));
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const sign = u => jwt.sign({ id: u.id, name: u.name, email: u.email }, SECRET, { expiresIn: '7d' });
const auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET); next(); }
  catch { res.status(401).json({ error: 'Please log in to continue.' }); }
};

app.get('/api/products', (req, res) => {
  const { category, q, sort } = req.query;
  let sql = 'SELECT * FROM products WHERE 1=1'; const args = [];
  if (category) { sql += ' AND category=?'; args.push(category); }
  if (q) { sql += ' AND (name LIKE ? OR description LIKE ?)'; args.push(`%${q}%`, `%${q}%`); }
  sql += { low: ' ORDER BY price ASC', high: ' ORDER BY price DESC', rating: ' ORDER BY rating DESC' }[sort] || ' ORDER BY id ASC';
  res.json(db.prepare(sql).all(...args));
});
app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  p ? res.json(p) : res.status(404).json({ error: 'Product not found.' });
});

app.post('/api/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 6)
    return res.status(400).json({ error: 'Enter a name, a valid email and a password of at least 6 characters.' });
  if (db.prepare('SELECT id FROM users WHERE email=?').get(email.toLowerCase()))
    return res.status(400).json({ error: 'This email is already registered. Try logging in.' });
  const id = db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name, email.toLowerCase(), bcrypt.hashSync(password, 10)).lastInsertRowid;
  const u = { id, name, email: email.toLowerCase() };
  res.json({ token: sign(u), user: u });
});
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE email=?').get((email || '').toLowerCase());
  if (!u || !bcrypt.compareSync(password || '', u.password)) return res.status(401).json({ error: 'Incorrect email or password.' });
  res.json({ token: sign(u), user: { id: u.id, name: u.name, email: u.email } });
});

// Prices and totals are always calculated on the server
app.post('/api/orders', auth, (req, res) => {
  const { items, address, payment } = req.body || {};
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty.' });
  if (!address || address.length < 10) return res.status(400).json({ error: 'Enter a complete delivery address.' });
  try {
    const result = db.transaction(() => {
      let subtotal = 0; const lines = [];
      for (const it of items) {
        const p = db.prepare('SELECT * FROM products WHERE id=?').get(it.id), qty = parseInt(it.qty);
        if (!p || !(qty > 0)) throw new Error('Invalid item in cart.');
        if (p.stock < qty) throw new Error(`Only ${p.stock} left of "${p.name}".`);
        subtotal += p.price * qty; lines.push({ p, qty });
      }
      const shipping = subtotal >= 999 ? 0 : 49, total = subtotal + shipping;
      const oid = db.prepare('INSERT INTO orders(user_id,subtotal,shipping,total,address,payment) VALUES(?,?,?,?,?,?)')
        .run(req.user.id, subtotal, shipping, total, address, payment || 'Cash on Delivery').lastInsertRowid;
      for (const { p, qty } of lines) {
        db.prepare('INSERT INTO order_items(order_id,product_id,name,price,qty) VALUES(?,?,?,?,?)').run(oid, p.id, p.name, p.price, qty);
        db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(qty, p.id);
      }
      return { id: oid, total };
    })();
    res.json(result);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.get('/api/orders', auth, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(req.user.id);
  orders.forEach(o => o.items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id));
  res.json(orders);
});

app.listen(PORT, () => console.log(`ShopSphere running at http://localhost:${PORT}`));
