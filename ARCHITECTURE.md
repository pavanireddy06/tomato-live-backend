# Tomato Live architecture

Tomato Live is a small Express API mounted at `/api`, deployed as a Vercel Node function alongside the existing Vite client. Business logic lives in `server/src/routes/tomato.js`; the rest of the food-delivery app remains in its existing route modules.

```mermaid
flowchart LR
  Client[Customer, restaurant, rider clients] -->|HTTPS JSON| API[Express API]
  API --> Auth[Role token middleware]
  Auth --> Orders[Order state machine]
  Orders --> Dispatch[Nearest rider offer queue]
  Riders[Rider location pings] --> Dispatch
  Orders --> Track[SSE tracking snapshot]
  Provider[Payment provider] -->|HMAC signed webhook| API
  Support[Support ask] --> Orders
```

## Data model

An order has `id`, `customer_id`, `restaurant_id`, `items`, `total`, `location`, `status`, optional `rider_id`, and `payment_status`. Actors have an id, role, bearer token, capacity, current coordinates, and last-seen timestamp. Dispatch offers have an id, order id, rider id, and 30-second expiry. Idempotency keys map to the original order response.

## Status and dispatch

Legal transitions are `PLACED → ACCEPTED → READY → PICKED_UP → DELIVERED`; cancellation is allowed before pickup. Moving to READY offers the order to the nearest rider seen within 60 seconds. An offer can be accepted once before its 30-second expiry. The rider capacity is captured from the actor setup hook; the demo dispatcher keeps one offer per order.

## Trade-offs and limits

The challenge implementation stores actors, orders, offers, and idempotency keys in process memory so it can run without external services. That is suitable for a single-instance walkthrough, but Vercel functions can be recycled or run concurrently, so it is not durable or race-safe in production. A production deployment should move order state and idempotency into a transactional database, use Redis GEO for rider discovery and atomic offer claims, and publish tracking events through a shared event bus. Payment webhook verification uses HMAC-SHA256 over `<timestamp>.<raw request body>` with a five-minute timestamp window.

## Run locally

```sh
cd server
npm install
$env:TOMATO_DEMO="true"
$env:ENABLE_EVAL_HOOKS="true"
npm start
```

The actor setup route is hidden unless `ENABLE_EVAL_HOOKS=true`. Set `WEBHOOK_SECRET` to a deployment secret; the challenge test default is `whsec_aiopen_r2_test`.
