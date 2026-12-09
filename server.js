'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3002);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

const CARD_NUMBER = process.env.CARD_NUMBER || '4916 9903 3485 5399';
const CARD_OWNER = process.env.CARD_OWNER || 'M2';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';
const PAYMENT_SECRET = process.env.PAYMENT_SECRET || '';
const MIN_TOPUP = 5000;

/* ---------- helpers ---------- */

function uid() {
  return crypto.randomBytes(8).toString('hex');
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}

function checkPassword(password, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const hash = crypto.scryptSync(password, rec.salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(rec.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function publicUser(user) {
  return { id: user.id, username: user.username, balance: user.balance, isAdmin: !!user.isAdmin };
}

/* ---------- storage ---------- */

function mkProduct(data) {
  return {
    id: uid(),
    category: 'PUBG Mobile',
    tier: 'Ace',
    level: 60,
    evo: 0,
    weaponSkins: 0,
    suits: 0,
    emotes: 0,
    tags: [],
    image: '',
    description: '',
    createdAt: Date.now(),
    sold: 0,
    ...data,
    stock: (data.stock || []).map(([login, password]) => ({ login, password })),
  };
}

function seedProducts() {
  const seeds = [
    {
      title: 'Level 56 · Diamond',
      price: 280000, level: 56, tier: 'Diamond', evo: 200, weaponSkins: 40, suits: 7, emotes: 5,
      description: "7x Gun-Lab (4x Lv.3) · Mythic Lobby + Hoverboard Skate · 32x Classic Crates · 200 EVO · to'liq email dostupi",
      image: '/images/acc6.jpg', tags: ['Mythic', 'Vehicle'],
      stock: [['pubg_l56_a', 'Dia#56aa'], ['pubg_l56_b', 'Dia#56bb']],
    },
    {
      title: 'Level 60 · Gold',
      price: 320000, level: 60, tier: 'Gold', evo: 350, weaponSkins: 45, suits: 10, emotes: 16,
      description: '3x Kill Msg qurol · JS9 Lv.3 · Godzilla Kar98K · Bear Pet · 2x Mythic ryukzak · 14 Mythic',
      image: '/images/acc4.jpg', tags: ['Mythic', 'Kill Message'],
      stock: [['pubg_l60_a', 'Gold#60aa'], ['pubg_l60_b', 'Gold#60bb']],
    },
    {
      title: 'Level 54 · Platinum',
      price: 390000, level: 54, tier: 'Platinum', evo: 260, weaponSkins: 40, suits: 4, emotes: 5,
      description: "Ace Master · Glacier M416 Lv.2 · Kar98K Lv.3 · 5 Mythic · 260 EVO",
      image: '/images/acc5.jpg', tags: ['Glacier', 'M416', 'Mythic'],
      stock: [['pubg_l54_a', 'Plat#54aa']],
    },
    {
      title: 'Level 63 · Gold',
      price: 450000, level: 63, tier: 'Gold', evo: 400, weaponSkins: 36, suits: 47, emotes: 71,
      description: 'Galadria X-Suit · Mystic Protector Set · Wedding Tuxedo · Bunny Munchkin AKM · 11x Mythic · 8x Gun-Lab',
      image: '/images/acc2.jpg', tags: ['X-Suit', 'Mythic', 'All Skins'],
      stock: [['pubg_l63_a', 'Gold#63aa'], ['pubg_l63_b', 'Gold#63bb']],
    },
    {
      title: 'Level 66 · Crown',
      price: 560000, level: 66, tier: 'Crown', evo: 500, weaponSkins: 50, suits: 8, emotes: 18,
      description: 'UZI Pharaoh Lv.4 · M16A4 Lv.3 · AKM Dragon Lv.2 · Code Breaker · Pharaoh Buggy · 18 Mythic',
      image: '/images/acc3.jpg', tags: ['M416', 'Mythic', 'Vehicle'],
      stock: [['pubg_l66_a', 'Crown#66aa']],
    },
    {
      title: 'Level 65 · Ace',
      price: 720000, level: 65, tier: 'Ace', evo: 350, weaponSkins: 45, suits: 9, emotes: 22,
      description: '4x Lv.3 Kill Msg (M24, UZI, Bizon, SLR) · M762 Unicorn Lv.3 · 9x Lab Guns · Ace Master · 22 Mythic',
      image: '/images/acc1.jpg', tags: ['M416', 'Kill Message', 'Mythic'],
      stock: [['pubg_l65_a', 'Ace#65aa'], ['pubg_l65_b', 'Ace#65bb']],
    },
    {
      title: 'Level 72 · Ace',
      price: 980000, level: 72, tier: 'Ace', evo: 500, weaponSkins: 50, suits: 3, emotes: 21,
      description: 'Old S4 akkaunt · Vector Rose (Kill Message) · Glacier Jeep · S2 Emote · 3x Lab Guns · 500 EVO',
      image: '/images/acc6.jpg', tags: ['Glacier', 'Vehicle', 'Kill Message'],
      stock: [['pubg_l72_a', 'Ace#72aa']],
    },
    {
      title: 'Level 71 · Ace',
      price: 1250000, level: 71, tier: 'Ace', evo: 800, weaponSkins: 60, suits: 18, emotes: 61,
      description: "59 Mythic to'plam · SCAR-L Lv.4 + M762 Unicorn Lv.4 + DP Lv.3 · Metro Pants & Red Blindfold · Skeleton Bike",
      image: '/images/acc1.jpg', tags: ['M416', 'Mythic', 'All Skins'],
      stock: [['pubg_l71_a', 'Ace#71aa'], ['pubg_l71_b', 'Ace#71bb']],
    },
    {
      title: 'Level 75 · Ace',
      price: 1400000, level: 75, tier: 'Ace', evo: 800, weaponSkins: 55, suits: 20, emotes: 49,
      description: '60 Mythics · DP-28 Lv.4 + M24, M762, SCAR-L, SLR & UMP Lv.3 · 409K Pop · Lv.75 Collection',
      image: '/images/acc5.jpg', tags: ['Mythic', 'All Skins', 'Conqueror'],
      stock: [['pubg_l75_a', 'Ace#75aa']],
    },
    {
      title: 'Level 77 · Conqueror',
      price: 1890000, level: 77, tier: 'Conqueror', evo: 800, weaponSkins: 60, suits: 20, emotes: 58,
      description: 'Dravion X-Suit · M762 & UMP45 Lv.4 · 2x Upgradable Vehicle · 20x Lab Guns · 58 Mythic',
      image: '/images/acc3.jpg', tags: ['X-Suit', 'Vehicle', 'Conqueror'],
      stock: [['pubg_l77_a', 'Cq#77aa']],
    },
    {
      title: 'Level 82 · Conqueror',
      price: 2400000, level: 82, tier: 'Conqueror', evo: 1000, weaponSkins: 65, suits: 27, emotes: 115,
      description: '115 Mythic Fashion · Glacier Lv.5 + AKM Codebreaker Lv.4 + UMP Outlawed Lv.4 · 27x Lab Guns · Old S9',
      image: '/images/acc2.jpg', tags: ['Glacier', 'X-Suit', 'All Skins', 'Conqueror'],
      stock: [['pubg_l82_a', 'Cq#82aa']],
    },
    {
      title: 'Level 88 · Conqueror',
      price: 3100000, level: 88, tier: 'Conqueror', evo: 800, weaponSkins: 62, suits: 100, emotes: 100,
      description: 'Silver Guru Lv.7 · Glacier Lv.5 · 127/300 Mythic Fashion · McLaren supercar · Multiple Conqueror frames',
      image: '/images/acc4.jpg', tags: ['Glacier', 'X-Suit', 'All Skins', 'Conqueror'],
      stock: [['pubg_l88_a', 'Cq#88aa']],
    },
  ];

  const now = Date.now();
  return seeds.map((seed, index) => mkProduct({
    ...seed,
    createdAt: now - (seeds.length - index) * 86400000,
  }));
}

function seedDb() {
  return {
    users: [
      {
        id: uid(),
        username: ADMIN_USER,
        ...hashPassword(ADMIN_PASS),
        balance: 0,
        isAdmin: true,
        createdAt: Date.now(),
      },
    ],
    products: seedProducts(),
    orders: [],
    topups: [],
    sessions: {},
  };
}

function readDb() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (err) {
    const fresh = seedDb();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2));
    return fresh;
  }
}

const db = readDb();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

/* ---------- app ---------- */

const app = express();
const jsonParser = express.json({ limit: '200kb' });

// webhook imzosini tekshirish uchun xom (raw) body kerak
app.use((req, res, next) => {
  if (req.path === '/api/payments/webhook') return next();
  return jsonParser(req, res, next);
});

app.use((req, res, next) => {
  // cookie bloklangan holatlar uchun (masalan preview iframe) Bearer token ham qabul qilinadi
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = parseCookies(req).sid || bearer;
  if (token && db.sessions[token]) {
    req.user = db.users.find((u) => u.id === db.sessions[token]);
    req.token = token;
  }
  next();
});

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Avval tizimga kiring' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Avval tizimga kiring' });
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Ruxsat yo\u2018q' });
  next();
}

/* ---------- auth ---------- */

app.post('/api/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  if (!/^[a-zA-Z0-9_.@-]{3,32}$/.test(username)) {
    return res.status(400).json({ error: 'Login 3-32 belgidan iborat bo\u2018lishi kerak' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Parol kamida 4 belgi bo\u2018lsin' });
  }
  if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ error: 'Bu login band' });
  }

  const user = {
    id: uid(),
    username,
    ...hashPassword(password),
    balance: 0,
    isAdmin: false,
    createdAt: Date.now(),
  };
  db.users.push(user);

  const token = uid() + uid();
  db.sessions[token] = user.id;
  save();

  res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ user: publicUser(user), token });
});

app.post('/api/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  const user = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());

  if (!user || !checkPassword(password, user)) {
    return res.status(401).json({ error: 'Login yoki parol noto\u2018g\u2018ri' });
  }

  const token = uid() + uid();
  db.sessions[token] = user.id;
  save();

  res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ user: publicUser(user), token });
});

app.post('/api/logout', (req, res) => {
  if (req.token) {
    delete db.sessions[req.token];
    save();
  }
  res.clearCookie('sid');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Kirilmagan' });
  res.json({ user: publicUser(req.user) });
});

/* ---------- catalog ---------- */

app.get('/api/config', (req, res) => {
  res.json({
    card: { number: CARD_NUMBER, owner: CARD_OWNER },
    minTopup: MIN_TOPUP,
    autoPayments: Boolean(PAYMENT_SECRET),
  });
});

app.get('/api/products', (req, res) => {
  res.json({
    products: db.products.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      tier: p.tier,
      level: p.level,
      evo: p.evo,
      weaponSkins: p.weaponSkins,
      suits: p.suits,
      emotes: p.emotes,
      tags: p.tags || [],
      image: p.image || '',
      description: p.description,
      price: p.price,
      inStock: p.stock.length,
      sold: p.sold,
      createdAt: p.createdAt,
    })),
  });
});

/* ---------- balance top-up ---------- */

app.get('/api/topups', requireUser, (req, res) => {
  res.json({
    topups: db.topups
      .filter((t) => t.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt),
  });
});

app.post('/api/topups', requireUser, (req, res) => {
  const amount = Math.round(Number(req.body.amount));
  const senderCard = String(req.body.senderCard || '').replace(/\s+/g, '');
  const code = String(req.body.code || '').trim();

  if (!Number.isFinite(amount) || amount < MIN_TOPUP) {
    return res.status(400).json({ error: `Eng kam to\u2018ldirish ${MIN_TOPUP} so\u2018m` });
  }
  if (senderCard.replace(/\D/g, '').length < 4) {
    return res.status(400).json({ error: 'O\u2018tkazma qilingan karta raqamini kiriting' });
  }

  const topup = {
    id: uid(),
    userId: req.user.id,
    username: req.user.username,
    amount,
    senderCard,
    code,
    status: 'pending',
    createdAt: Date.now(),
  };
  db.topups.push(topup);
  save();

  res.json({ topup });
});

/**
 * To'lov provayderi (Payme / Click / boshqa) uchun webhook.
 * Provayder pul o'tkazmasi haqida shu yerga xabar beradi va balans
 * avtomatik qo'shiladi.
 *
 *   POST /api/payments/webhook
 *   header: x-signature = HMAC-SHA256(rawBody, PAYMENT_SECRET)
 *   body:   { "username": "...", "amount": 50000, "transactionId": "..." }
 */
app.post('/api/payments/webhook', express.raw({ type: '*/*' }), (req, res) => {
  if (!PAYMENT_SECRET) {
    return res.status(503).json({ error: 'To\u2018lov provayderi ulanmagan (PAYMENT_SECRET yo\u2018q)' });
  }

  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
  const signature = req.headers['x-signature'] || '';
  const expected = crypto.createHmac('sha256', PAYMENT_SECRET).update(raw).digest('hex');

  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Imzo noto\u2018g\u2018ri' });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (err) {
    return res.status(400).json({ error: 'JSON xato' });
  }

  const amount = Math.round(Number(payload.amount));
  const user = db.users.find((u) => u.username.toLowerCase() === String(payload.username || '').toLowerCase());

  if (!user) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Summa xato' });

  const transactionId = String(payload.transactionId || uid());
  if (db.topups.some((t) => t.transactionId === transactionId)) {
    return res.json({ ok: true, duplicated: true, balance: user.balance });
  }

  user.balance += amount;
  db.topups.push({
    id: uid(),
    userId: user.id,
    username: user.username,
    amount,
    senderCard: 'provider',
    code: transactionId,
    transactionId,
    status: 'paid',
    source: 'provider',
    createdAt: Date.now(),
  });
  save();

  res.json({ ok: true, balance: user.balance });
});

/* ---------- orders ---------- */

app.get('/api/orders', requireUser, (req, res) => {
  res.json({
    orders: db.orders
      .filter((o) => o.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt),
  });
});

app.post('/api/buy', requireUser, (req, res) => {
  const product = db.products.find((p) => p.id === String(req.body.productId || ''));
  if (!product) return res.status(404).json({ error: 'Mahsulot topilmadi' });
  if (!product.stock.length) return res.status(409).json({ error: 'Bu AK tugagan' });
  if (req.user.balance < product.price) {
    return res.status(400).json({ error: 'Balans yetarli emas, avval balans to\u2018ldiring' });
  }

  const cred = product.stock.shift();
  product.sold += 1;
  req.user.balance -= product.price;

  const order = {
    id: uid(),
    userId: req.user.id,
    productId: product.id,
    title: product.title,
    price: product.price,
    login: cred.login,
    password: cred.password,
    createdAt: Date.now(),
  };
  db.orders.push(order);
  save();

  res.json({ order, balance: req.user.balance });
});

/* ---------- admin ---------- */

app.get('/api/admin/topups', requireAdmin, (req, res) => {
  res.json({
    topups: db.topups.sort((a, b) => b.createdAt - a.createdAt),
  });
});

app.post('/api/admin/topups/:id/:action', requireAdmin, (req, res) => {
  const topup = db.topups.find((t) => t.id === req.params.id);
  if (!topup) return res.status(404).json({ error: 'So\u2018rov topilmadi' });
  if (topup.status !== 'pending') return res.status(400).json({ error: 'Bu so\u2018rov allaqachon ko\u2018rib chiqilgan' });

  const action = req.params.action;
  const user = db.users.find((u) => u.id === topup.userId);

  if (action === 'approve') {
    if (!user) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    user.balance += topup.amount;
    topup.status = 'paid';
  } else if (action === 'reject') {
    topup.status = 'rejected';
  } else {
    return res.status(400).json({ error: 'Noto\u2018g\u2018ri amal' });
  }

  save();
  res.json({ topup });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const title = String(req.body.title || '').trim();
  const price = Math.round(Number(req.body.price));
  const category = String(req.body.category || 'PUBG Mobile').trim();
  const tier = String(req.body.tier || 'Ace').trim();
  const level = Math.round(Number(req.body.level)) || 0;
  const description = String(req.body.description || '').trim();
  const image = String(req.body.image || '').trim();

  if (!title) return res.status(400).json({ error: 'Nom kiriting' });
  if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'Narx xato' });

  const tags = String(req.body.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const product = {
    id: uid(),
    title,
    category,
    tier,
    level,
    evo: Math.round(Number(req.body.evo)) || 0,
    weaponSkins: Math.round(Number(req.body.weaponSkins)) || 0,
    suits: Math.round(Number(req.body.suits)) || 0,
    emotes: Math.round(Number(req.body.emotes)) || 0,
    tags,
    image,
    description,
    createdAt: Date.now(),
    sold: 0,
    stock: [],
  };
  db.products.push(product);
  save();
  res.json({ product });
});

app.post('/api/admin/stock', requireAdmin, (req, res) => {
  const product = db.products.find((p) => p.id === String(req.body.productId || ''));
  if (!product) return res.status(404).json({ error: 'Mahsulot topilmadi' });

  const lines = String(req.body.items || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let added = 0;
  for (const line of lines) {
    const [login, password] = line.split(/[:|]/).map((s) => (s || '').trim());
    if (!login || !password) continue;
    product.stock.push({ login, password });
    added += 1;
  }

  save();
  res.json({ added, inStock: product.stock.length });
});

/* ---------- static ---------- */

app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res) => res.status(404).json({ error: 'Topilmadi' }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`M2 ishga tushdi: http://0.0.0.0:${PORT}`);
});
