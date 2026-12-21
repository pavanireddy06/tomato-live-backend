export const openApi = {
  openapi: "3.1.0",
  info: { title: "Tomato Live API", version: "1.0.0", description: "Order, dispatch, payment, and tracking API." },
  servers: [{ url: "/api" }],
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
  paths: {
    "/eval/actors": { post: { summary: "Create evaluation actors", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["riders", "restaurants", "customers", "near"], properties: { riders: { type: "integer" }, restaurants: { type: "integer" }, customers: { type: "integer" }, near: { type: "object", properties: { lat: { type: "number" }, lng: { type: "number" } } }, rider_capacity: { type: "integer", default: 2 } } } } } }, responses: { "200": { description: "Role IDs and bearer tokens" }, "404": { description: "Hook disabled" } } } },
    "/orders": { post: { summary: "Create an idempotent order", security: [{ bearerAuth: [] }], parameters: [{ in: "header", name: "Idempotency-Key", required: true, schema: { type: "string" } }], responses: { "201": { description: "Order created" }, "200": { description: "Existing idempotent order" } } } },
    "/orders/{id}": { get: { summary: "Get order", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Order" }, "404": { description: "Not found" } } } },
    "/orders/{id}/status": { post: { summary: "Advance order state", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Updated order" }, "409": { description: "Illegal transition or payment required" } } } },
    "/orders/{id}/track": { get: { summary: "Subscribe to order tracking with SSE", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "text/event-stream" } } } },
    "/riders/{id}/location": { post: { summary: "Ingest rider location", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Location accepted" } } } },
    "/riders/{id}/offers": { get: { summary: "List rider offers", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Offer list" } } } },
    "/riders/{id}/offers/{offerId}/accept": { post: { summary: "Accept a dispatch offer", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }, { in: "path", name: "offerId", required: true, schema: { type: "string" } }], responses: { "200": { description: "Assigned order" }, "409": { description: "Expired or already assigned" } } } },
    "/payments/webhook": { post: { summary: "Receive signed payment event", parameters: [{ in: "header", name: "X-Signature", required: true, schema: { type: "string" } }], responses: { "200": { description: "Event processed" }, "401": { description: "Invalid or expired signature" } } } },
    "/support/ask": { post: { summary: "Answer order status and delay questions", security: [{ bearerAuth: [] }], responses: { "200": { description: "Grounded support answer and delay reason" } } } }
  }
};
