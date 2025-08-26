import express from 'express';
import bodyParser from 'body-parser';
import morgan from 'morgan';
import cors from 'cors';
import Database from 'better-sqlite3';
import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 10);

const app = express();
const PORT = process.env.PORT || 8080;

// ----- Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));

// ----- DB setup (SQLite file)
const db = new Database('goldai.db');

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    phone TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS interactions (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    question TEXT,
    intent TEXT,
    answer TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    amount_inr REAL,
    price_per_gram REAL,
    grams REAL,
    status TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// ----- Helpers
function ensureUser(userId, name=null, phone=null) {
  const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
  let user = getUser.get(userId);
  if (!user) {
    const insert = db.prepare('INSERT INTO users (id, name, phone) VALUES (?, ?, ?)');
    insert.run(userId, name, phone);
    user = getUser.get(userId);
  }
  return user;
}

const GOLD_KEYWORDS = [
  'gold', 'digital gold', 'bullion', '24k', '24 karat', 'karat', 'kdm',
  'sovereign', 'hallmark', 'gold price', 'gold rate', 'aurum', 'gold sip',
  'buy gold', 'sell gold'
];

function isGoldQuery(text) {
  if (!text) return false;
  const t = text.toLowerCase();
  return GOLD_KEYWORDS.some(k => t.includes(k));
}

const GOLD_FACTS = [
  "Digital gold in India is typically 24K (99.9% purity) and can be bought in small amounts like ₹10.",
  "Gold is often used as a hedge against inflation and currency depreciation.",
  "You can accumulate digital gold in fractional grams and redeem for cash or physical delivery with supported partners.",
  "Diversifying 5–10% of your portfolio into gold is a common conservative allocation (not financial advice).",
  "Gold prices can be volatile short‑term but historically have preserved purchasing power over long periods."
];

function pickFact() {
  return GOLD_FACTS[Math.floor(Math.random() * GOLD_FACTS.length)];
}

// Simple price source (mock). For a more realistic demo, you can swap to a real feed.
function getMockPricePerGram() {
  // INR per gram (mock). Adjust if desired.
  return 7000; 
}

// ----- Routes

app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Create/Upsert a demo user quickly
app.post('/user', (req, res) => {
  const { userId, name, phone } = req.body || {};
  if (!userId) return res.status(400).json({ error: "userId is required" });
  const user = ensureUser(userId, name || null, phone || null);
  res.json({ status: 'ok', user });
});

/**
 * API 1: /ask
 * Input: { userId, question, name?, phone? }
 * Output:
 *  - If gold-related: { intent:'gold_inquiry', answer, nudge, next:'ask_to_buy', redirectTo:null }
 *  - If generic: { intent:'other', answer }
 *  - If user signals buying intent in same message: { action:'redirect', redirectTo:'/purchase', payload:{ userId, amount } }
 */
app.post('/ask', (req, res) => {
  let { userId, question, name, phone, amount } = req.body || {};
  if (!userId) return res.status(400).json({ error: "userId is required" });
  ensureUser(userId, name || null, phone || null);

  const lowerQ = (question || '').toLowerCase();
  const saysBuy = /\b(buy|purchase|yes|ok|sure|confirm|go ahead)\b/.test(lowerQ);
  const amountMatch = lowerQ.match(/(?:₹|rs\.?\s*|inr\s*)?(\d{2,6})\s*(?:rs|inr|rupees|₹)?/i);
  if (!amount && amountMatch) {
    amount = parseFloat(amountMatch[1]);
  }

  let intent = isGoldQuery(question) ? 'gold_inquiry' : 'other';
  let answer;
  let nudge;
  if (intent === 'gold_inquiry') {
    const fact = pickFact();
    answer = `${fact}`;
    nudge = "Would you like to purchase digital gold via SimplifyMoney-style flow now? You can start from ₹10.";
  } else {
    answer = "I can answer questions about gold investing and help you buy digital gold starting at ₹10. Ask me about gold price, benefits, or how to start.";
  }

  const insertIx = db.prepare('INSERT INTO interactions (id, user_id, question, intent, answer) VALUES (?, ?, ?, ?, ?)');
  insertIx.run(nanoid(), userId, question || '', intent, answer);

  if (intent === 'gold_inquiry' && saysBuy) {
    const amt = amount && amount >= 10 ? amount : 10;
    return res.json({
      action: 'redirect',
      redirectTo: '/purchase',
      payload: { userId, amount: amt },
      hint: 'Call POST /purchase with the payload to complete the transaction.'
    });
  }

  res.json({
    intent,
    answer,
    ...(intent === 'gold_inquiry' ? { nudge, next: 'ask_to_buy' } : {})
  });
});

/**
 * API 2: /purchase
 * Input: { userId, amount } (INR)
 * Behavior: computes grams using mock price, writes purchase row, returns success
 */
app.post('/purchase', (req, res) => {
  const { userId, amount } = req.body || {};
  if (!userId) return res.status(400).json({ error: "userId is required" });
  if (!amount || amount < 10) return res.status(400).json({ error: "Minimum purchase is ₹10" });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: "User not found. Create with POST /user" });

  const pricePerGram = getMockPricePerGram();
  const grams = +(amount / pricePerGram).toFixed(6);
  const id = 'TXN-' + nanoid();

  const insert = db.prepare('INSERT INTO purchases (id, user_id, amount_inr, price_per_gram, grams, status) VALUES (?, ?, ?, ?, ?, ?)');
  insert.run(id, userId, amount, pricePerGram, grams, 'SUCCESS');

  res.json({
    status: 'success',
    message: `Congratulations! Your purchase of ₹${amount} digital gold is complete.`,
    transactionId: id,
    userId,
    amountInr: amount,
    pricePerGram,
    gramsCredited: grams,
    createdAt: new Date().toISOString()
  });
});

// View history
app.get('/purchases/:userId', (req, res) => {
  const { userId } = req.params;
  const rows = db.prepare('SELECT * FROM purchases WHERE user_id = ? ORDER BY created_at DESC').all(userId);
  res.json({ userId, purchases: rows });
});

// Root
app.get('/', (req, res) => {
  res.json({
    name: "KuberiAI-like Gold Workflow APIs",
    health: "/health",
    ask: "POST /ask",
    purchase: "POST /purchase",
    history: "GET /purchases/:userId"
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
