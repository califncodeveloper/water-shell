# AquaPure — Water Purifier Commerce & Service Platform

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-007ACC?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React Native / Expo](https://img.shields.io/badge/Expo-SDK_53-black?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/)
[![React / Vite](https://img.shields.io/badge/React_19-Vite-61DAFB?style=flat-square&logo=react&logoColor=black)](https://vitejs.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-13.x-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](./LICENSE)

**AquaPure** is a modern, full-stack e-commerce and after-sales service management platform for water purifiers, commercial dispensers, booster pumps, RO membranes, and spare parts. Built with a dual-pricing model serving both **Retail Customers** and **Approved Wholesale Dealers**, AquaPure combines a cross-platform React Native Android app with a React-based web administration dashboard and a serverless Firebase backend.

---

## 📑 Table of Contents

- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Key Features](#-key-features)
  - [1. Mobile App (Customers & Dealers)](#1-mobile-app-customers--dealers)
  - [2. Dual-Pricing Wholesale System](#2-dual-pricing-wholesale-system)
  - [3. Service Desk & Maintenance](#3-service-desk--maintenance)
  - [4. Web Admin Dashboard](#4-web-admin-dashboard)
  - [5. Transactional Email & Notifications](#5-transactional-email--notifications)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
- [Running Locally](#-running-locally)
  - [1. Web Admin Panel](#1-web-admin-panel)
  - [2. Mobile Application](#2-mobile-application)
  - [3. Transactional Mail Server](#3-transactional-mail-server)
  - [4. Firebase Emulators](#4-firebase-emulators)
- [Admin User Setup](#-admin-user-setup)
- [Catalog & Database Management](#-catalog--database-management)
- [Firestore Security Rules](#-firestore-security-rules)
- [Testing & Verification](#-testing--verification)
- [Security & Production Readiness](#-security--production-readiness)
- [License](#-license)

---

## 🛠 Architecture & Tech Stack

```
                                  ┌─────────────────────────────┐
                                  │      Firebase Services      │
                                  │  • Authentication (Identity)│
                                  │  • Cloud Firestore (NoSQL)  │
                                  │                             │
                                  │  • Cloud Functions (Backend)│
                                  └──────────────▲──────────────┘
                                                 │
                   ┌─────────────────────────────┴─────────────────────────────┐
                   │                                                           │
     ┌─────────────┴─────────────┐                               ┌─────────────┴─────────────┐
     │     Android Mobile App    │                               │       Admin Dashboard     │
     │      (React Native)       │                               │       (React + Vite)      │
     │ • Expo SDK 53             │                               │ • React 19 + TypeScript   │
     │ • Expo Router (v5)        │                               │ • Vite Build Tooling      │
     │ • Zustand State Store     │                               │ • Lucide Icons            │
     │ • Reanimated & Glass UI   │                               │ • Role-Gated Admin Desk   │
     │ • Razorpay Test Gateway   │                               │ • Real-Time Firestore KPIs│
     └───────────────────────────┘                               └───────────────────────────┘
```

| Component | Technology | Description |
|---|---|---|
| **Mobile App** | React Native, Expo SDK 53, Expo Router, TypeScript | Cross-platform mobile client for customers & dealers with tab navigation and gestures |
| **Admin Panel** | React 19, Vite, TypeScript, Lucide Icons | Responsive single-page web dashboard for order fulfillment, dealer approval, and ticketing |
| **State Management**| Zustand | Lightweight, decoupled stores for authentication, cart, and dealer state |
| **Backend & Database** | Firebase Authentication, Cloud Firestore | Managed NoSQL document store with strict role-based security rules |
| **Serverless Functions** | Node.js 20, Firebase Cloud Functions v6 | Server-authoritative pricing calculations, Razorpay HMAC-SHA256 signature verification |
| **Transactional Email** | Nodemailer, Express/HTTP, Gmail SMTP | Multi-channel dispatch server generating HTML invoices for orders and service status changes |
| **Payments** | Razorpay Node SDK & Mobile Web Checkout | Test-mode payment workflow with server signature verification and offline fallback simulation |

---

## 🚀 Key Features

### 1. Mobile App (Customers & Dealers)
- **Extensive Catalog**: 50+ pre-seeded products across 6 categories (Purifiers, Dispensers, Booster Pumps, Sediment/Carbon Filters, RO Membranes, and Spare Parts).
- **Search & Filtering**: Instant name/keyword search, category filter pills, and price/popularity sorting.
- **Dynamic Cart & Delivery Tiering**: Real-time quantity adjustment with free delivery thresholds (orders ≥ ₹999 qualify for free delivery; ₹99 flat rate otherwise).
- **Secure Checkout**: Shipping address management, pin-code validation, payment mode selection (Razorpay Test Mode or Cash on Delivery).
- **Visual Order Timeline**: Status tracking through real-time Firestore listeners (`placed` ➔ `confirmed` ➔ `processing` ➔ `shipped` ➔ `delivered`).

### 2. Dual-Pricing Wholesale System
- **Dealer Registration Gate**: Retail customers can submit wholesale applications with Business Name, GST Number, and Shop Address.
- **Verification Workflow**: Accounts remain in `pending` status until verified by an administrator.
- **Price discount**: Approved wholesale dealers automatically unlock wholesale pricing (15% to 35% discount across the entire catalog).
- **Bulk Ordering**: Dedicated wholesale ordering with batch volume calculations and customized wholesale invoice emails.

### 3. Service Desk & Maintenance
- **Ticket Booking**: Request professional installation, scheduled maintenance, filter replacements, or emergency repairs.
- **Slot Selection**: Choose preferred date and time slots with contact information and custom issue notes.
- **Status Lifecycle**: Track service progress from `requested` ➔ `confirmed` ➔ `in_progress` ➔ `completed`.

### 4. Web Admin Dashboard
- **Role-Based Gatekeeper**: Only users with verified `role: 'admin'` in Cloud Firestore can access management routes.
- **Live KPI Overview**: Real-time metrics tracking total orders, revenue, active dealer applications, and unresolved service tickets.
- **Order Fulfillment Desk**: Filter orders by status, inspect itemized lists, and advance order state with automatic customer notifications.
- **Dealer Verification Console**:approve or reject in one click.
- **Service Dispatch Desk**: Assign technicians, update status, and log diagnostic notes on service tickets.
- **One-Click Catalog Seeding**: Populate or synchronize Firestore with the full 50+ product catalog directly from the web interface.

### 5. Transactional Email & Notifications
- **Automated Invoices**: High-fidelity HTML emails dispatched upon order placement and delivery for both retail customers and dealers.
- **Multi-Mode Support**: Standalone local mail server (`functions/mailServer.js`) or serverless Cloud Function trigger.
- **Fail-Safe Design**: Payment and order creation succeed gracefully even if downstream mail transport is temporarily unavailable.

---

## 📁 Project Structure

```
WaterPurifierCommerce/
├── admin/                        # Web Admin Panel (React 19 + Vite + TypeScript)
│   ├── src/
│   │   ├── components/           # Shell layout, navbar, cards, status badges
│   │   ├── features/             # Dashboard, Orders, Dealers, Service Desk, Products
│   │   ├── services/             # Firebase SDK client, auth context
│   │   └── types/                # Admin domain interfaces
│   ├── scripts/                  # Admin creation helper (create-admin.mjs)
│   ├── .env.example              # Admin environment template
│   ├── package.json
│   └── vite.config.ts
├── portfolio/                    # Showcase Website & Web Portal (React 19 + Vite + Lenis)
│   ├── src/
│   │   ├── pages/                # Showcase pages (Home, Products, Tech, Why Us, Support)
│   │   ├── sections/             # Interactive hero, brand highlights, showcase modules
│   │   ├── providers/            # SmoothScrollProvider (Lenis smooth scrolling)
│   │   └── components/           # Responsive modals, navbar, footer, cards
│   ├── package.json
│   └── vite.config.ts
├── mobile/                       # Cross-Platform Mobile Client (Expo SDK 53)
│   ├── src/
│   │   ├── app/                  # File-based routing (tabs, auth, checkout, product, orders)
│   │   ├── components/           # Reusable UI library (Button, Input, Card, ProductCard)
│   │   ├── data/                 # Catalog seed definition (50+ products)
│   │   ├── services/             # Firebase client, PaymentService, NotificationService
│   │   ├── stores/               # Zustand state stores (authStore, cartStore)
│   │   └── theme/                # Design tokens (colors, typography, spacing)
│   ├── google-services.json.example # Firebase Android configuration template
│   ├── .env.example              # Mobile environment template
│   ├── app.json                  # Expo application manifest
│   └── package.json
├── functions/                    # Backend Services & Cloud Functions (Node.js 20)
│   ├── services/
│   │   ├── pricingService.js     # Authoritative server-side pricing engine
│   │   ├── razorpayService.js    # Razorpay order creator & signature verification
│   │   └── pushNotificationService.js # Notification dispatcher
│   ├── test/                     # Functions unit tests
│   ├── catalogData.json          # Canonical product catalog dataset
│   ├── index.js                  # Cloud Function triggers & callable endpoints
│   ├── mailServer.js             # Standalone transactional email server (Port 5055)
│   ├── .env.example              # Functions environment template
│   └── package.json
├── tests/                        # Comprehensive Domain & Integration Test Suite
│   ├── catalog_and_cart.test.mjs # Catalog specs, category coverage, dual-pricing
│   ├── checkout_flow_and_cart_separation.test.mjs # Checkout flows & cart isolation
│   ├── razorpay_payment.test.mjs # HMAC-SHA256 signature verification & security
│   ├── email_notifications.test.mjs # Order placed & delivered email generation
│   └── firestore-rules.test.mjs  # Local Firestore rules unit test suite
├── scripts/                      # Workspace utility scripts
│   └── syncCatalog.mjs           # Catalog synchronization utility
├── firestore.rules               # Production-grade Firestore security rules
├── firestore.indexes.json        # Composite query index definitions
├── firebase.json                 # Firebase configuration & emulator setup
├── start-mail-server.bat         # Quick launcher for local mail server
├── LICENSE                       # MIT License
├── package.json                  # Root monorepo workspace configuration
└── README.md                     # Platform documentation
```

---

## 🏁 Getting Started

### Prerequisites

- **Node.js**: `v20.x` or higher (LTS recommended)
- **npm**: `v10.x` or higher
- **Expo Go App** (optional, for running on a physical Android device)
- **Firebase CLI** (optional, for running emulators or deploying rules): `npm install -g firebase-tools`

### Installation

Clone the repository and install dependencies for the root workspace, mobile app, admin panel, and cloud functions:

```bash
# Clone the repository
git clone https://github.com/your-username/WaterPurifierCommerce.git
cd WaterPurifierCommerce

# Install root dependencies
npm install

# Install admin dependencies
npm install --prefix admin

# Install mobile dependencies
npm install --prefix mobile

# Install functions dependencies
npm install --prefix functions
```

### Environment Variables

Copy the `.env.example` templates to `.env` in each respective directory and configure your credentials:

#### 1. Admin Panel (`admin/.env`)
```bash
cp admin/.env.example admin/.env
```
Fill in your Firebase web app credentials:
```ini
VITE_FIREBASE_API_KEY=your-api-key-here
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id

# Transactional Mail Server
VITE_GMAIL_SENDER=your-email@gmail.com
VITE_MAIL_API_URL=http://localhost:5055/api/send-email
```

#### 2. Mobile App (`mobile/.env`)
```bash
cp mobile/.env.example mobile/.env
```
Fill in your Firebase credentials and Razorpay test Key ID:
```ini
EXPO_PUBLIC_FIREBASE_API_KEY=your-api-key-here
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id

# Razorpay (Test Mode Only)
EXPO_PUBLIC_RAZORPAY_KEY_ID=rzp_test_your_key_id

# Transactional Mail Server
EXPO_PUBLIC_GMAIL_SENDER=your-email@gmail.com
EXPO_PUBLIC_MAIL_API_URL=http://localhost:5055/api/send-email
```

#### 3. Cloud Functions & Mail Server (`functions/.env`)
```bash
cp functions/.env.example functions/.env
```
Configure your Razorpay test credentials and Gmail SMTP settings:
```ini
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_secret_here
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here

# Gmail SMTP Configuration for Order & Service Email Notifications
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your_16_character_app_password
MAIL_SERVER_PORT=5055
```

> **Note on Gmail SMTP**: To send live emails using Gmail, generate a 16-character **Google App Password** from [Google Account Security](https://myaccount.google.com/apppasswords). Never use your regular Google account password.

---

## 🏃 Running Locally

### 1. Web Admin Panel
```bash
cd admin
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser.

### 2. Mobile Application
```bash
cd mobile
npx expo start
```
- Press `a` to launch on a connected Android device or Android Studio emulator.
- Scan the displayed QR code with the **Expo Go** app on your physical Android phone.
- Press `w` to run on web (browser preview).

### 3. Transactional Mail Server
To send live transactional emails locally:
```bash
# From workspace root
npm run start:mail

# Or on Windows, double-click:
start-mail-server.bat
```
The server will start listening on `http://localhost:5055/api/send-email`.

### 4. Firebase Emulators (Optional)
To run local Firestore and Cloud Functions emulators:
```bash
npm run serve:functions
```

### 5. Showcase Website (Portfolio)
To run the interactive AquaPure / Water Shell brand showcase portal:
```bash
cd portfolio
npm run dev
# Or from root:
npm run build:portfolio
```
Runs locally at `http://localhost:5173`.

---

## 🔑 Admin User Setup

To promote or create an administrator account for the web dashboard:

```bash
# Creates the login. The admin role itself must be set in the Firebase console:
# Firestore > users/{uid} > role = "admin"
node admin/scripts/create-admin.mjs <email> <strong-password>
```

This script:
1. Authenticates or creates the user in Firebase Authentication.
2. Creates or updates the user's document in Firestore (`users/{uid}`) with `{ role: 'admin' }`.
3. Displays a success confirmation with login credentials for the admin dashboard.

> **Trusted admin for customer PII / SMS.** The newer collections (`legacy_customers`, `sms_reminders`, `sms_outbox`) and granting `role: 'admin'` require `isTrustedAdmin()`: an `admin` custom claim, a **verified** `@aquapure.com` email, or an existing `users/{uid}.role == 'admin'` profile (as written by `create-admin.mjs`). An unverified `@aquapure.com` sign-up is not enough.

---

## 📦 Scheduled Stock, SMS Reminders & Customer Import

### Scheduled stock changes (Admin → Inventory → *Schedule*)
- A schedule is a signed unit change (e.g. `+40` arriving tomorrow 9:00) stored on the product document in `stockSchedules`. You can edit, reschedule or cancel it until it becomes due.
- Before its effective time the units are **not** counted as available. After it, the catalog, product detail, cart and checkout (`mobile/src/services/stockSchedule.ts`), the Razorpay backend validation (`functions/services/stockSchedule.js`) and the admin (`admin/src/services/stockSchedule.ts`) all derive the same effective stock using the existing thresholds (0 = out of stock, 1–15 = limited).
- The Inventory and Products screens write due schedules into `stock`/`stockStatus` (in a transaction) when they load or refresh, and while open they refresh at the next due time.
- An immediate stock edit supersedes any schedule that is already due but not yet written (the admin typed over the displayed effective value), so a stale schedule cannot add on top of a newer manual count. Future schedules still apply when due.
- **Server-side application:** the scheduled job (see *Cloud scheduler* below) writes due schedules into `stock`/`stockStatus` in a per-product transaction. Products carry an index field `nextStockScheduleAt` (earliest pending effective time, ISO string or `null`, maintained by the admin screens and the job) so the job queries only `nextStockScheduleAt <= now`. Cancelled/rescheduled schedules are re-read inside the transaction, so a stale schedule cannot overwrite a newer edit; the job re-checks and repairs a stale index. Products saved before this change are picked up the first time an admin screen loads them (it writes the index). Timing is ~15 minutes granular, not exact.
- Backend checkout validation now reads stock from the live Firestore product (pricing source unchanged). Cash-on-delivery orders are written directly by the app and still have **no backend stock validation** (pre-existing limitation).

### SMS (TextBee or MSG91, server-side only)
- **Exactly one provider is used, chosen by `SMS_PROVIDER=textbee|msg91`** in `functions/.env` (non-secret). If it is unset/unknown, or the chosen provider lacks its settings, nothing is sent and messages stay in `sms_outbox` as `not_configured` (deliverable later). There is **never an automatic fallback** to the other provider, including after errors or timeouts. Credentials of the unused provider are not required to deploy or run. **Existing TextBee setups must now also set `SMS_PROVIDER=textbee`.** Bookings, stock and import never depend on SMS.
- **TextBee:** secrets `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID`. Free-form text.
- **MSG91 (Flow API, `POST https://api.msg91.com/api/v5/flow/`, header `authkey`):** requires an MSG91 account, an Authkey, and **DLT-approved templates** each registered as an MSG91 Flow. Secret: `MSG91_AUTHKEY`. Non-secret `.env`: `MSG91_FLOW_ID_FILTER_REMINDER`, `MSG91_FLOW_ID_ANNUAL_SERVICE`, `MSG91_FLOW_ID_DEALER_ALERT`, optional `MSG91_SENDER_ID`. Free-form text cannot be sent; the app fills template variables `VAR1`/`VAR2` (max 2, each cut to 40 characters). Register templates so the wording matches, with the variable not as the last word, e.g.:
  - Filter reminder: `Water Shell: your filter change is due on ##VAR1##. Please book a service in the app.` (VAR1 = due date)
  - Annual service: `Water Shell: your annual service is due on ##VAR1##. Please book a service in the app.` (VAR1 = due date)
  - Dealer alert: `Water Shell: new service request ##VAR1## for PIN/slot ##VAR2##. Please check the dealer app.` (VAR1 = "REF Service", VAR2 = "PIN, preferred slot")
  Template wording is the client's to finalise with MSG91/DLT; the MSG91 request shape was taken from MSG91's documentation and has **not** been confirmed with a live call.
- **Secrets:** deployed with `firebase functions:secrets:set <NAME>` for the selected provider only; bound at deploy time to every function that sends (`processScheduledWork`, `processSmsQueue`, `onServiceBookingCreated`). Local emulator: `functions/.secret.local` (git-ignored). Never put secrets in `functions/.env` (it is uploaded on deploy), the mobile app, Vite env, Firestore customer data or source control.
- Status values: `queued`, `not_configured`, `sending`, `sent` (the selected provider explicitly accepted the message; this is **not** a handset delivery receipt), and `failed` (up to 3 attempts; timeouts are not auto-retried to avoid duplicates). Each message's document id is its idempotency key.
- **Reminders:** sponge/filter change every 3 months (anchor: latest of last filter change or installation date) and annual service every 12 months (anchor: latest of last completed service or installation date). There are no guessed dates. A reminder exists only with a recorded anchor date **and** explicit SMS consent, and consent/opt-out is re-checked at send time. Admins can pause, resume, cancel or record an opt-out under **Admin → SMS Reminders**.
- Completing a service booking re-anchors the app customer's reminders (`onServiceBookingUpdated`). App customers only get reminders if `users/{uid}.smsConsent == true`. **The mobile app has no consent-capture screen yet**, so in practice reminders currently come from imported customers.
- **Dealer alert:** `onServiceBookingCreated` matches a real approved, active dealer by the booking's PIN, then its zone (distance is used only when both sides already have coordinates). It records `dealerAssignment` and `dealerSms` on the booking (shown in the Service Desk) and queues an SMS without the customer's name, phone or address. No match is recorded as `no_match`.
- Reminders that can never send (no consent, opted out, invalid phone/dates) are parked as `blocked` so they are not re-read every run.
- **Cloud scheduler:** one scheduled function, `processScheduledWork`, runs every 15 minutes (`*/15 * * * *`, Asia/Kolkata, one instance). Each run (bounded by item count and ~5 minutes) (1) queues due consented reminders, (2) sends/retries eligible outbox messages via the selected provider, (3) applies due stock schedules. Steps are isolated; duplicate/overlapping runs are safe (transactions and per-message claims). **Polling means work may be up to ~15 minutes late; it is not exact-time.** Without provider config the run still queues reminders and keeps them `not_configured`. The admin **Run due reminders & retry SMS** button still works.
- **Billing/cost:** Cloud Scheduler and Cloud Functions deployment require the Firebase **Blaze** plan. Not enabled and **not deployed** by this change. An idle job runs ~2,880 times/month with a handful of Firestore reads per run (roughly 14,000+ reads/month before any real work), plus function invocations and secret access, which may exceed free allowances. Check current Google Cloud/Firebase pricing, review usage and cost under Firebase console → Usage and billing, and set a budget alert in Google Cloud Billing before deploying.
- Limitations: reminders may send at any hour (no quiet hours); SMS "Sent" is provider acceptance, not handset delivery; deploy the indexes in `firestore.indexes.json` and the functions before relying on any of this.
- All of the above requires the Cloud Functions to be deployed. Deploy the new `sms_reminders` composite index from `firestore.indexes.json`.

### Previous-customer CSV import (Admin → Customer Import)
- Columns: `name, phone, email, address, city, pincode, installation_date, last_filter_change_date, last_service_date, sms_consent` (name and phone are required; dates as `YYYY-MM-DD`, `DD-MM-YYYY` or `DD/MM/YYYY`; `sms_consent` must be `yes` for consent, and blank means no).
- The preview shows row-level errors (line and column only, never cell values), duplicate phones within the file (skipped), and which rows qualify for reminders. The summary reports imported, updated, skipped and invalid counts.
- Records go to `legacy_customers` (no Firebase Auth accounts are created). Re-importing the same phone updates the record and never clears an existing opt-out.

---

## 📦 Catalog & Database Management

AquaPure includes a comprehensive catalog of **50+ products** with realistic specifications, images, and dual customer/dealer pricing.

To sync or seed the catalog to Cloud Firestore:
```bash
# Seed via CLI script
npm run catalog:sync
```
Alternatively, log in to the Web Admin Panel, navigate to **Products**, and click **"Seed Firestore Catalog"**.

---

## 🔒 Firestore Security Rules

Database security is enforced at the database level in `firestore.rules`:

- **Users (`/users/{userId}`)**:
  - Authenticated users can read and write only their own profile.
  - Regular users cannot self-assign the `admin` role or modify `dealerStatus`.
  - Dealers must initialize with `dealerStatus: 'pending'`.
- **Products (`/products/{productId}`)**:
  - Public read access for active catalog browsing.
  - Creation, updating, and deletion strictly restricted to administrators.
- **Orders (`/orders/{orderId}`)**:
  - Customers can read only their own orders (`customerId == request.auth.uid`).
  - Order creation requires matching authenticated UID.
  - Status progression and fulfillment updates restricted to administrators.
- **Service Bookings (`/service_bookings/{bookingId}`)**:
  - Users can create bookings and view their own tickets.
  - Status updates and technician assignments restricted to administrators.
  - `dealerAssignment` / `dealerSms` can only be written by the backend trigger.
- **Legacy customers / SMS reminders (`/legacy_customers`, `/sms_reminders`)**: trusted admins only (`isTrustedAdmin()`).
- **SMS outbox (`/sms_outbox`)**: trusted admins can read it; no client can write, so only the backend can mark a message as sent.

---

## 🧪 Testing & Verification

The project includes an automated test suite covering catalog integrity, dual-pricing math, cart operations, Razorpay HMAC signatures, and email templating:

```bash
# Run all automated tests
npm test

# Run individual test suites
npm run test:payment      # Razorpay payment & signature verification tests
npm run test:email        # Customer & dealer transactional email tests
npm run test:functions    # Serverless pricing & function logic tests
npm run test:sms-stock    # Stock schedules, SMS reminders/outbox, dealer matching, CSV import (offline)

# Typecheck the mobile TypeScript codebase
npm run typecheck:mobile

# Build the admin panel for production
npm run build:admin
```

All 31+ automated tests execute with 0 failures using the native Node.js test runner.

---

## 🛡️ Security & Production Readiness

Before pushing to production or GitHub, this repository has been sanitized:
- **No Hardcoded Secrets**: All Razorpay keys, Firebase private configs, and SMTP credentials load strictly from environment variables.
- **Excluded Build Binaries**: APK files, Metro bundle dumps, and build caches are excluded via `.gitignore`.
- **Safe Example Templates**: Included `.env.example` and `google-services.json.example` files for zero-friction setup without leaking credentials.
- **Strict Data Access**: Cloud Firestore Security Rules block unauthorized writes, privilege escalation, and cross-customer data leakage.

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](./LICENSE) file for details.
