# Food Delivery Web Application

> This repository also contains the **Tomato Live** Round 2 backend challenge implementation. The challenge API contract is documented below; its architecture and trade-offs are in [ARCHITECTURE.md](ARCHITECTURE.md).

A full-stack MERN Food Delivery application where users can register, log in with JWT authentication, browse food items, manage menu records, and persist a shopping cart in localStorage.

## Features

- User registration and login with JWT authentication.
- Public GitHub Pages demo supports login/register with any Gmail address and a 6+ character password.
- User/admin roles with admin-only food create/update/delete routes.
- Password hashing with bcryptjs and JWT-protected account, order, coupon, and review routes.
- Food CRUD APIs for name, description, price, category, image URL, and Cloudinary public ID.
- Food search, category filters, ratings, and customer reviews.
- Responsive React UI with Home, Menu, Add/Edit Food, Cart, Login, and Register views.
- Cart state management with add, remove, increase, decrease, clear, coupons, totals, and localStorage persistence.
- User profile, email verification state, phone number, and delivery address management.
- Order placement, order history, and admin order-status management.
- Demo payment intent endpoint for Stripe/Razorpay integration readiness.
- Axios-style API helper that automatically sends `Authorization: Bearer TOKEN`.
- Demo fallback menu so the frontend remains reviewable before MongoDB is connected.
- Browser localStorage fallback lets signed-in demo users add their own food items on the hosted page.

## Tech Stack

- Frontend: React, Vite, CSS, lucide-react
- Backend: Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs, dotenv, cors
- Tooling: Playwright demo recorder, Git, GitHub

## Local Setup

Install dependencies:

```bash
npm run install:all
```

Create `server/.env` from `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/fooddeliverydb
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:5173
```

Create `client/.env` from `client/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

Run both apps:

```bash
npm run dev
```

Frontend: `http://localhost:5173`

Backend health check: `http://localhost:5000/api/health`

## API Overview

Base path: `/api`

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| PUT | `/auth/profile` | Authenticated |
| POST | `/auth/verify-email` | Authenticated |
| GET | `/foods` | Public |
| POST | `/foods` | Admin |
| GET | `/foods/:id` | Public |
| PUT | `/foods/:id` | Admin |
| DELETE | `/foods/:id` | Admin |
| POST | `/foods/:id/reviews` | Authenticated |
| POST | `/coupons` | Admin |
| POST | `/coupons/validate` | Authenticated |
| POST | `/orders` | Authenticated |
| GET | `/orders/my` | Authenticated |
| GET | `/orders` | Admin |
| PUT | `/orders/:id/status` | Admin |
| POST | `/payments/intent` | Authenticated |

## Demo Assets

- Demo video: `demo-video/food-delivery-demo.webm`
- Project report: `PROJECT_REPORT.md`

## Production Build

```bash
npm run build
npm start
```

The server serves the compiled React app from `client/dist` in production.

## Tomato Live challenge API

### Deployment

- GitHub: https://github.com/pavanireddy06/tomato-live-backend (branch `codex/tomato-live-backend`)
- Live Vercel app: https://tomato-live-backend.vercel.app
- Vercel builds the Vite frontend and exposes the Express API through `api/[...path].js`.
- Local API-only mode: set `TOMATO_DEMO=true`; set `ENABLE_EVAL_HOOKS=true` to expose the evaluator actor setup endpoint. Set `WEBHOOK_SECRET` in the host environment for signed payment events.

### Required endpoints

All endpoints below are under `/api` and return JSON errors with `error` and `message` fields.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/eval/actors` | Evaluation hook; returns rider, restaurant, and customer IDs and bearer tokens when enabled. |
| POST | `/orders` | Creates an order with a customer token and required `Idempotency-Key` header. |
| POST | `/orders/:id/status` | Restaurant status update with legal transition checks. READY triggers rider dispatch. |
| POST | `/riders/:id/location` | Validates and records rider latitude and longitude. |
| GET | `/riders/:id/offers` | Lists outstanding offers for the authenticated rider. |
| POST | `/riders/:id/offers/:offerId/accept` | Accepts a rider offer before its 30-second timeout. |
| GET | `/orders/:id` | Returns the order record. |
| GET | `/orders/:id/track` | Sends an SSE order snapshot. |
| POST | `/payments/webhook` | Verifies the `X-Signature` HMAC and processes payment success idempotently. |
| POST | `/support/ask` | Answers order status and delay questions from stored order data. |

### Request examples

Create an order using the customer token returned by `/eval/actors`:

```sh
curl -X POST https://tomato-live-backend.vercel.app/api/orders \
  -H "Authorization: Bearer CUSTOMER_TOKEN" \
  -H "Idempotency-Key: order-demo-001" \
  -H "Content-Type: application/json" \
  -d '{"restaurant_id":"restaurant-1","items":[{"name":"Tomato rice","quantity":1}],"total":240,"location":{"lat":12.9716,"lng":77.5946}}'
```

### Feature status

- Implemented: role-token authentication, input checks, idempotent order creation, legal status transitions, stale rider exclusion, nearest rider offer, offer expiry, location pings, tracking snapshot, signed payment webhook, and order-grounded support responses.
- Demo limitation: state is in memory. Vercel may restart or run multiple function instances, so data does not persist reliably and parallel dispatch is not production-safe. See [ARCHITECTURE.md](ARCHITECTURE.md) for the production storage design.
- Evaluator setup: `/api/eval/actors` is hidden unless `ENABLE_EVAL_HOOKS=true` is set in the deployment environment.

### Test log

- `npm run build` — passed locally and in the Vercel production build.
- JavaScript syntax checks for the API entrypoint and Tomato Live route — passed.
- Production smoke checks — `/api/health`, evaluator actor creation, idempotent order creation, signed payment webhook, payment-gated status changes, READY dispatch, and rider offer acceptance returned expected results.
- Browser check — Vercel homepage and JS bundle loaded after correcting the Vite asset base path.
- Limitation found — a multi-step smoke flow lost actor state between function invocations, confirming that process-memory state is not durable across Vercel instances. Persistent storage is required before relying on full workflow tests.

### AI usage log

ChatGPT was used to help draft and review the route implementation, deployment configuration, and project documentation. The support endpoint itself is deterministic and reads order state; it does not call an LLM. Review and understand every line before submitting, as required by the walkthrough.
