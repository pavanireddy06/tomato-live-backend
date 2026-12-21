const base = (process.env.TOMATO_API_URL || "http://localhost:5000").replace(/\/$/, "");
const api = `${base}/api`;
const count = async () => {
  const response = await fetch(`${api}/eval/actors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ riders: 100, restaurants: 1, customers: 200, near: { lat: 12.9716, lng: 77.5946 }, rider_capacity: 2 })
  });
  if (!response.ok) throw new Error(`actor setup failed: ${response.status} ${await response.text()}`);
  return response.json();
};

const actors = await count();
const restaurant = actors.restaurants[0];
const started = Date.now();
const pingAll = () => Promise.all(actors.riders.map((rider, i) => fetch(`${api}/riders/${rider.id}/location`, {
  method: "POST",
  headers: { Authorization: `Bearer ${rider.token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ lat: 12.94 + (i % 10) * 0.006, lng: 77.56 + (i % 10) * 0.006 })
})));

await pingAll();
const orders = await Promise.all(actors.customers.map((customer, index) => fetch(`${api}/orders`, {
  method: "POST",
  headers: { Authorization: `Bearer ${customer.token}`, "Idempotency-Key": `sim-${Date.now()}-${index}`, "Content-Type": "application/json" },
  body: JSON.stringify({ restaurant_id: restaurant.id, items: [{ name: "Tomato meal", quantity: 1 }], total: 250, location: { lat: 12.9716 + (index % 20) * 0.001, lng: 77.5946 + (index % 15) * 0.001 } })
})));
const failedOrders = orders.filter((response) => !response.ok);
await new Promise((resolve) => setTimeout(resolve, 5000));
const pings = await pingAll();
const failedPings = pings.filter((response) => !response.ok);
console.log(JSON.stringify({ riders: actors.riders.length, orders: orders.length - failedOrders.length, failedOrders: failedOrders.length, movingRiderPingFailures: failedPings.length, elapsedMs: Date.now() - started }));
