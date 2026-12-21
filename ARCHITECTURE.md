# Tomato Live architecture

Tomato Live is a small Express API mounted at `/api`, deployed as a Vercel Node function alongside the existing Vite client. Business logic lives in `server/src/routes/tomato.js`; the rest of the food-delivery app remains in its existing route modules.

```mermaid
flowchart LR
  Client[Customer, restaurant, rider clients] -->|HTTPS JSON| API[Express API]
  API --> Auth[Role token middleware]
  Auth --> Orders[Order state machine]
  Orders --> Queue[Dispatch queue]
  Queue --> Dispatch[Nearest rider worker]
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

The current deployment keeps actors, orders, offers, idempotency keys, and the dispatch queue in process memory. Dispatch runs asynchronously after the status response, but the queue is not durable or shared across Vercel instances. This is not production-safe and cannot guarantee the simulator's zero-double-assignment target. A production deployment needs Redis GEO for rider discovery and atomic offer claims, a durable queue, and shared pub/sub for SSE updates. Payment webhook verification uses HMAC-SHA256 over `<timestamp>.<raw request body>` with a five-minute timestamp window.

## Run locally

```sh
cd server
npm install
$env:TOMATO_DEMO="true"
$env:ENABLE_EVAL_HOOKS="true"
npm start
```

The actor setup route is hidden unless `ENABLE_EVAL_HOOKS=true`. Set `WEBHOOK_SECRET` to a deployment secret; the challenge test default is `whsec_aiopen_r2_test`.
