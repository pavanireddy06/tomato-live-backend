# Tomato Live backend

The `/api` routes in `server/src/routes/tomato.js` provide the Round 2 challenge contract. The existing food delivery application remains available under its original routes. Demo mode stores runtime data in memory and is intended for a single process; use `TOMATO_DEMO=true` to start without MongoDB.

## Run

```sh
cd server
npm install
TOMATO_DEMO=true ENABLE_EVAL_HOOKS=true npm start
```

Set `WEBHOOK_SECRET` for deployments (default test hook secret: `whsec_aiopen_r2_test`). Set `ENABLE_EVAL_HOOKS=true` only where the evaluator needs `/api/eval/actors`.

## Contract

- `POST /api/eval/actors` (evaluation hook): creates role tokens.
- `POST /api/orders` with a customer bearer token and `Idempotency-Key`.
- `POST /api/orders/:id/status` with a restaurant token; legal states are `PLACED → ACCEPTED → READY → PICKED_UP → DELIVERED`, with cancellation before pickup.
- `POST /api/riders/:id/location` accepts `{lat,lng}`; locations older than 60 seconds are excluded from dispatch.
- `GET /api/riders/:id/offers`; `POST /api/riders/:id/offers/:offerId/accept` accepts an offer for 30 seconds.
- `GET /api/orders/:id`; `GET /api/orders/:id/track` emits a Server Sent Event snapshot.
- `POST /api/payments/webhook` verifies `X-Signature: t=<unix seconds>,v1=<HMAC-SHA256>` over `<timestamp>.<raw body>` and tolerates retries.
- `POST /api/support/ask` takes `{order_id,question}` and uses stored order state.

Errors use `{error,message}`. The in-memory demo mode is not a multi-instance production datastore; replace its maps with Redis and a transactional database for production scale.
