# Food Delivery Web Application Report

## Objective

The project implements a MERN stack Food Delivery web application. It allows users to register, log in securely, browse food items, add and manage food records, and maintain a persistent cart using browser localStorage.

## Implemented Scope

- React frontend with Home, Menu, Login, Register, Add/Edit Food, Cart, Profile, and Orders views.
- JWT authentication stored in localStorage.
- User/admin roles with protected admin-only Add Food, Edit Food, Delete Food, coupon creation, and order-status actions.
- Express backend with `/api/auth`, `/api/foods`, `/api/coupons`, `/api/orders`, and `/api/payments` route groups.
- MongoDB models for users, food items, coupons, and orders.
- bcryptjs password hashing and JWT validation middleware.
- Responsive UI for desktop, tablet, and mobile.
- Cart operations: add to cart, increase quantity, decrease quantity, remove item, clear cart, and total price calculation.
- Food search, category filtering, reviews, ratings, and Cloudinary image metadata fields.
- Profile management with phone number, delivery address, and email verification state.
- Coupon validation and order placement with Stripe/Razorpay-ready demo payment intent flow.
- Demo fallback food data so reviewers can inspect the UI before connecting MongoDB.

## Architecture

The application is split into a root workspace with `client` and `server` packages. The frontend is built with Vite and React. The backend is an Express API using Mongoose for MongoDB persistence. Authentication is handled by issuing a signed JWT after register/login, then sending that token as a bearer token for protected food mutation routes.

## Data Models

User:

- `name`
- `email`
- `password`
- timestamps

Food:

- `name`
- `description`
- `price`
- `category`
- `image`
- `imagePublicId`
- `reviews`
- `averageRating`
- `reviewCount`
- timestamps

Order:

- `user`
- `items`
- `deliveryAddress`
- `paymentProvider`
- `paymentStatus`
- `status`
- `couponCode`
- `subtotal`
- `discount`
- `total`

Coupon:

- `code`
- `discountPercent`
- `active`

## API Summary

- `POST /api/auth/register`: creates a user after validation and duplicate-email checks.
- `POST /api/auth/login`: validates credentials and returns a JWT.
- `GET /api/auth/me`: returns the authenticated user.
- `PUT /api/auth/profile`: updates user profile and delivery address.
- `POST /api/auth/verify-email`: marks email as verified for the demo workflow.
- `POST /api/foods`: creates a food item, protected by JWT.
- `GET /api/foods`: returns all food items.
- `GET /api/foods/:id`: returns one food item.
- `PUT /api/foods/:id`: updates a food item, protected by JWT.
- `DELETE /api/foods/:id`: deletes a food item, protected by JWT.
- `POST /api/foods/:id/reviews`: saves a customer rating and review.
- `POST /api/coupons/validate`: validates a coupon and returns the discount.
- `POST /api/orders`: places an order.
- `GET /api/orders/my`: returns user order history.
- `GET /api/orders`: returns all orders for admins.
- `PUT /api/orders/:id/status`: updates order status for admins.
- `POST /api/payments/intent`: returns a demo Stripe/Razorpay payment intent response.

## Verification

The production build was executed successfully with:

```bash
npm.cmd run build
```

Vite produced a compiled frontend in `client/dist`.

## Known Notes

- MongoDB must be running locally or a valid Atlas connection string must be configured in `server/.env`.
- `npm audit` reported dependency vulnerabilities during install/build. They are from package dependencies and should be reviewed before production deployment.
- The included demo video uses the frontend demo menu so it can run without requiring a local MongoDB service.

## Future Enhancements

- Admin roles and permissions.
- Food search and category filters.
- Payment integration with Stripe or Razorpay.
- Order management and order history.
- User profile and delivery address management.
- Cloudinary image uploads.
- Reviews, ratings, coupons, and email verification.
