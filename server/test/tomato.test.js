import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createServer } from "node:http";
import test from "node:test";

process.env.ENABLE_EVAL_HOOKS = "true";
process.env.JWT_SECRET = "integration-test-only-secret";
process.env.WEBHOOK_SECRET = "whsec_aiopen_r2_test";
process.env.OFFER_TIMEOUT_MS = "100";
const { default: app } = await import("../src/index.js");

test("payment gate and parallel rider acceptance assign an order once", async (t) => {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = (path, options = {}) => fetch(`${base}${path}`, options);
  const json = (body) => ({ body: JSON.stringify(body) });
  assert.equal((await fetch(`${base}/openapi.json`)).status, 200);
  assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/docs`)).status, 200);

  const actorsResponse = await call("/eval/actors", { method: "POST", headers: { "Content-Type": "application/json" }, ...json({ riders: 2, restaurants: 1, customers: 2, near: { lat: 12.97, lng: 77.59 }, rider_capacity: 2 }) });
  const actors = await actorsResponse.json();
  assert.equal(actorsResponse.status, 200);
  const orderHeaders = { Authorization: `Bearer ${actors.customers[0].token}`, "Idempotency-Key": "race-test-order" };
  const payload = { restaurant_id: actors.restaurants[0].id, items: [{ name: "Tomato rice", quantity: 1 }], total: 240, location: { lat: 12.97, lng: 77.59 } };
  const firstResponse = await call("/orders", { method: "POST", headers: { ...orderHeaders, "Content-Type": "application/json" }, ...json(payload) });
  const order = await firstResponse.json();
  const duplicate = await (await call("/orders", { method: "POST", headers: { ...orderHeaders, "Content-Type": "application/json" }, ...json(payload) })).json();
  assert.equal(duplicate.id, order.id);
  assert.equal(order.total, 240);

  const restaurantHeaders = { Authorization: `Bearer ${actors.restaurants[0].token}` };
  const premature = await call(`/orders/${order.id}/status`, { method: "POST", headers: { ...restaurantHeaders, "Content-Type": "application/json" }, ...json({ status: "ACCEPTED" }) });
  assert.equal(premature.status, 409);

  const body = JSON.stringify({ id: "evt-race-1", type: "payment.succeeded", data: { order_id: order.id, amount: order.total } });
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = crypto.createHmac("sha256", process.env.WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest("hex");
  const paid = await call("/payments/webhook", { method: "POST", headers: { "X-Signature": `t=${timestamp},v1=${digest}`, "Content-Type": "application/json" }, body });
  assert.equal(paid.status, 200);
  const duplicatePayment = await call("/payments/webhook", { method: "POST", headers: { "X-Signature": `t=${timestamp},v1=${digest}`, "Content-Type": "application/json" }, body });
  assert.deepEqual(await duplicatePayment.json(), { received: true, duplicate: true });
  for (const status of ["ACCEPTED", "READY"]) {
    const response = await call(`/orders/${order.id}/status`, { method: "POST", headers: { ...restaurantHeaders, "Content-Type": "application/json" }, ...json({ status }) });
    assert.equal(response.status, 200);
  }

  const rider = actors.riders[0];
  const offers = await (await call(`/riders/${rider.id}/offers`, { headers: { Authorization: `Bearer ${rider.token}` } })).json();
  assert.equal(offers.offers.length, 1);
  const accept = () => call(`/riders/${rider.id}/offers/${offers.offers[0].offer_id}/accept`, { method: "POST", headers: { Authorization: `Bearer ${rider.token}`, "Content-Type": "application/json" }, body: "{}" });
  const results = await Promise.all([accept(), accept()]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
  const outsiderTrack = await call(`/orders/${order.id}/track`, { headers: { Authorization: `Bearer ${actors.customers[1].token}` } });
  assert.equal(outsiderTrack.status, 404);
  for (const status of ["PICKED_UP", "DELIVERED"]) {
    const update = await call(`/orders/${order.id}/status`, { method: "POST", headers: { Authorization: `Bearer ${rider.token}`, "Content-Type": "application/json" }, ...json({ status }) });
    assert.equal(update.status, 200);
  }
  const tracked = await call(`/orders/${order.id}/track`, { headers: orderHeaders });
  assert.match(tracked.headers.get("content-type"), /text\/event-stream/);
  const reader = tracked.body.getReader();
  const firstEvent = await reader.read();
  await reader.cancel();
  assert.match(new TextDecoder().decode(firstEvent.value), /event: order/);
});

test("expired dispatch offer advances to the next rider without polling", async (t) => {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = (path, options = {}) => fetch(`${base}${path}`, options);
  const actors = await (await call("/eval/actors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ riders: 2, restaurants: 1, customers: 1, near: { lat: 12.97, lng: 77.59 }, rider_capacity: 1 }) })).json();
  const customer = actors.customers[0];
  const order = await (await call("/orders", { method: "POST", headers: { Authorization: `Bearer ${customer.token}`, "Idempotency-Key": "timeout-test", "Content-Type": "application/json" }, body: JSON.stringify({ restaurant_id: actors.restaurants[0].id, items: [{ name: "Meal", quantity: 1 }], total: 100, location: { lat: 12.97, lng: 77.59 } }) })).json();
  const body = JSON.stringify({ id: "timeout-payment", type: "payment.succeeded", data: { order_id: order.id, amount: 100 } });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac("sha256", process.env.WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest("hex");
  assert.equal((await call("/payments/webhook", { method: "POST", headers: { "X-Signature": `t=${timestamp},v1=${signature}`, "Content-Type": "application/json" }, body })).status, 200);
  const restaurantAuth = { Authorization: `Bearer ${actors.restaurants[0].token}`, "Content-Type": "application/json" };
  for (const status of ["ACCEPTED", "READY"]) assert.equal((await call(`/orders/${order.id}/status`, { method: "POST", headers: restaurantAuth, body: JSON.stringify({ status }) })).status, 200);
  assert.equal((await (await call("/riders/rider-1/offers", { headers: { Authorization: `Bearer ${actors.riders[0].token}` } })).json()).offers.length, 1);
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal((await (await call("/riders/rider-2/offers", { headers: { Authorization: `Bearer ${actors.riders[1].token}` } })).json()).offers.length, 1);
});
