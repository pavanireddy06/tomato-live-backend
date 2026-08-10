# Food Delivery Web Application

A full-stack MERN Food Delivery application where users can register, log in with JWT authentication, browse food items, manage menu records, and persist a shopping cart in localStorage.

## Features

- User registration and login with JWT authentication.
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
JWT_SECRET=mysecretkey123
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
