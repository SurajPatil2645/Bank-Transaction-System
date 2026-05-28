# Bank Transaction System (Node.js + Express + MongoDB)

## Overview
A REST API for user authentication, account creation, and money transfers using ledger + transactional updates (MongoDB sessions). The system also supports:
- JWT auth (token stored in cookie)
- Token revocation via a MongoDB blacklist (logout)
- Idempotency for transactions (prevents duplicate transfers)
- Email notifications for registration/transaction success/failure (via Gmail OAuth2)
- “System user” initial-funds transfer flow

## Tech Stack
- Node.js (CommonJS)
- Express
- MongoDB + Mongoose
- JWT
- Nodemailer (Gmail OAuth2)

## Features / APIs
Base URL:
- `http://localhost:3000`

### 1) Auth
#### Register
- **POST** `/api/auth/register`
- Body:
  ```json
  { 
    "email": "user@example.com",
    "name": "User Name",
    "password": "yourPassword"
  }
  ```
- Success: creates user, sets `token` cookie, sends registration email

#### Login
- **POST** `/api/auth/login`
- Body:
  ```json
  {
    "email": "user@example.com",
    "password": "yourPassword"
  }
  ```
- Success: sets `token` cookie

#### Logout
- **POST** `/api/auth/logout`
- Uses token from cookie or `Authorization: Bearer <token>`
- Stores token in `TokenBlacklist`

### 2) Accounts (Authenticated)
All these routes require authentication middleware.

#### Create account
- **POST** `/api/accounts/`

#### Get accounts for logged-in user
- **GET** `/api/accounts/`

#### Get balance for a specific account
- **GET** `/api/accounts/balance/:accountId`

Balance is computed from ledger entries:
- `credits - debits`

### 3) Transactions (Authenticated)
#### Create transaction (Transfer)
- **POST** `/api/transactions/`
- Body:
  ```json
  {
    "fromAccount": "<fromAccountId>",
    "toAccount": "<toAccountId>",
    "amount": 100,
    "idempotencyKey": "unique-key-123"
  }
  ```
- Uses a MongoDB session with ACID transaction.
- Transaction flow (high level):
  1. Validate request
  2. Check idempotency key
  3. Validate accounts are active
  4. Check sender balance using ledger aggregation
  5. Create transaction (pending)
  6. Create debit ledger entry
  7. Create credit ledger entry
  8. Mark transaction completed
  9. Commit DB changes
  10. Send success email (best-effort; won’t fail the DB commit)

Idempotency behavior:
- If key exists and status is `completed` → returns 200 with existing transaction
- If key exists and status is `pending` → returns 200 with existing transaction
- If duplicate with conflicting state → returns 409

#### System initial funds transaction
- **POST** `/api/transactions/system/initial-funds`
- Body:
  ```json
  {
    "toAccount": "<recipientAccountId>",
    "amount": 500,
    "idempotencyKey": "unique-key-456"
  }
  ```
- Requires **system user** authentication (system user flag).
- Creates a completed transaction from system account → recipient.

## Postman Collection / How to Hit APIs
Create a Postman collection with these requests in order:

### Step A: Register
1. Request: **POST** `http://localhost:3000/api/auth/register`
2. Headers: `Content-Type: application/json`
3. Body (raw JSON):
   ```json
   {"email":"user1@example.com","name":"User One","password":"password123"}
   ```

### Step B: Login (if you want to use explicit auth header)
1. Request: **POST** `http://localhost:3000/api/auth/login`
2. Body:
   ```json
   {"email":"user1@example.com","password":"password123"}
   ```

The API sets a `token` cookie. In Postman:
- Enable cookie handling (default behavior usually works)

### Step C: Create accounts
For a logged-in user:
- **POST** `http://localhost:3000/api/accounts/`

Repeat for another user if needed.

### Step D: Get balance
- **GET** `http://localhost:3000/api/accounts/balance/<accountId>`

### Step E: Transfer money
- **POST** `http://localhost:3000/api/transactions/`
- Body:
  ```json
  {
    "fromAccount":"<fromAccountId>",
    "toAccount":"<toAccountId>",
    "amount":100,
    "idempotencyKey":"transfer-001"
  }
  ```

### Step F: Logout
- **POST** `http://localhost:3000/api/auth/logout`

## Environment Variables (.env)
Create a `.env` file in the project root.

Minimum required:
- `MONGODB_URI`
- `JWT_SECRET`

Email (used by nodemailer OAuth2):
- `EMAIL_USER`
- `CLIENT_ID`
- `CLIENT_SECRET`
- `REFRESH_TOKEN`

Example `.env`:
```bash
MONGODB_URI=mongodb://127.0.0.1:27017/bank_db
JWT_SECRET=super_secret_jwt

EMAIL_USER=your_gmail_account@gmail.com
CLIENT_ID=your_google_oauth_client_id
CLIENT_SECRET=your_google_oauth_client_secret
REFRESH_TOKEN=your_google_oauth_refresh_token
```

## Setup / Run
### 1) Install
```bash
npm install
```

### 2) Start dev server
```bash
npm run dev
```
Server runs on:
- `http://localhost:3000`

### 3) Production start
```bash
npm start
```

## Required Project Files (Important)
- **.gitignore**: must ignore only non-source artifacts and secrets (not application code).
- **JWT_SECRET** must be configured for auth.
- **MONGODB_URI** must be configured.
- Email OAuth2 variables are required only if you want email sending to work.

## What I changed in this repo
- Updated `.gitignore` to remove incorrect ignores of real source files under `src/`.
- `.gitignore` now ignores only standard required items:
  - `node_modules/`
  - `logs/`, `*.log`
  - `coverage/`, `nyc_output/`
  - `dist/`, `build/`
  - `.env`, `.env.*`, and `./env`

## Notes / Caveats
- Token is stored in a cookie named `token`.
- Transaction and ledger updates rely on MongoDB sessions/transactions.
- Email sending is best-effort: if email fails, the API still returns the successful DB result.

