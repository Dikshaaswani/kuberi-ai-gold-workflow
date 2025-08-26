# KuberiAI-like Gold Investment Workflow (Two APIs)

This project emulates the **KuberiAI** flow for **gold investments** with **two APIs**:

1. **NLP + Nudge API** (`POST /ask`): Classifies if a user query is related to **gold investing**.  
   - If **yes** → returns an educational **fact** + a **nudge** to purchase digital gold.  
   - If the user expresses buying intent (e.g., “buy”, “yes”) → returns a **redirect hint** to `/purchase` with a suggested payload.
2. **Purchase API** (`POST /purchase`): Mocks a **digital gold purchase** (default min ₹10), writes a record in **SQLite**, and returns a **success** response.  
   - You can view purchases at `GET /purchases/:userId`.

> ⚠️ Prices are **mocked** for demo (`₹7000/g`). Replace with a real feed if needed.  
> ⚠️ This is a **demo**; not financial advice or a real investment system.

---

## Quickstart (Local)

```bash
# 1) Extract files and install
npm install

# 2) Run
npm start
# Server will bind to PORT (default 8080)
```

### Health
```bash
curl -s http://localhost:8080/health
```

### Create/Ensure a User
```bash
curl -s -X POST http://localhost:8080/user \
  -H "Content-Type: application/json" \
  -d '{"userId":"u123","name":"Diksha","phone":"+91XXXXXXXXXX"}'
```

### API 1 — Ask (NLP + Nudge)
```bash
# Gold question
curl -s -X POST http://localhost:8080/ask \
  -H "Content-Type: application/json" \
  -d '{"userId":"u123","question":"Is digital gold a good investment today?"}'
```

```bash
# Same message expressing buying intent (auto-redirect payload)
curl -s -X POST http://localhost:8080/ask \
  -H "Content-Type: application/json" \
  -d '{"userId":"u123","question":"What is gold price and buy ₹10"}'
```

### API 2 — Purchase
```bash
# Use suggested payload (or any amount >= 10)
curl -s -X POST http://localhost:8080/purchase \
  -H "Content-Type: application/json" \
  -d '{"userId":"u123","amount":10}'
```

### View Purchases
```bash
curl -s http://localhost:8080/purchases/u123
```

---

## Deploy (Render/Railway/Vercel)

### Render (Free)
1. **New Web Service** → **Connect repo** or **Deploy from public Git**.
2. Build command: `npm install`  
   Start command: `npm start`
3. Runtime: Node 18+
4. Add **Disk** (Persistent) if you want to retain the `goldai.db` file.

### Railway
1. Create a new project → **Node.js** template.
2. Upload this folder or connect to a repo.
3. Variables not required. Start command: `npm start`.
4. Add a **Volume** to persist SQLite.

### Vercel
- Use a **Serverless** build, but SQLite writes need filesystem persistence.  
- For demo, prefer **Render/Railway/Fly.io**. Alternatively, replace DB with a hosted SQLite (e.g., Turso) or Postgres.

---

## Postman Collection

Import `postman_collection.json` to test endpoints quickly.

---

## Customize

- **Keywords/Intent**: Edit `GOLD_KEYWORDS` and `isGoldQuery()`.
- **Facts**: Edit `GOLD_FACTS`.
- **Pricing**: Replace `getMockPricePerGram()` with a real API and cache response.

---

## Notes

- This assignment mimics the **SimplifyMoney → KuberiAI** flow: ask a **gold** question → receive **fact** + **nudge** → confirm → **purchase** recorded.
- All prices are mocked; tailor messages and nudges to match your product tone.
