# Thabat Dhabt | ثبات ضبط

> **Precision, accuracy and control in memorisation | الدقة والإتقان والسيطرة في الحفظ**  
> **100% Free Public Service (برنامج مجاني لوجه الله تعالى)**

---

## 📖 Overview

**Thabat Dhabt (ثبات ضبط)** is a public, bilingual (English & Arabic) Qur'an reading and memorisation platform. Participants choose their own daily pages and Tikrar repetitions; the app builds a personal reading plan, splits each day into a morning and an evening session, and tracks consistency with precision.

---

## 🗓 How the Reading Plan Works

| Step | What you choose | What Thabat Dhabt does |
|---|---|---|
| **1** | Daily pages (1–60) | Distributes the 604-page Mushaf across your plan days and calculates the duration automatically. |
| **2** | Morning + evening sessions | Creates two sessions every day from your assigned pages. |
| **3** | Tikrar repetitions per page (1–20) | Expands each page into repetition steps: 10 pages × 5 repetitions = 50 pagination steps. |
| **4** | Consistency tracking | Ranks participants by completed sessions ÷ expected sessions to date. |
| **5** | Completion | Generates a certificate showing your plan summary and consistency score when your registered plan is finished. |

---

## 🔒 Authentication: Participants & Administrators

THABĀT uses two clearly separated sign-in experiences.

### Participants — passwordless email OTP
- **No passwords required.**
- Participants sign in with **Email Address** only.
- A secure 6-digit verification code (OTP) is sent to their email to authenticate and verify their identity.
- Sessions stay signed in on the device until the participant explicitly logs out.
- Full RTL and Arabic support with solemn Hifz declaration upon registration.

### Administrators — dedicated portal
- A separate **Administrator Portal** (amber/dark restricted-access interface) is used for staff.
- Administrators sign in with **email + password**. Participant OTP endpoints reject admin accounts, and the admin login endpoint rejects participant accounts.
- Administrators can reset a forgotten password with an **emailed OTP**, and can change their password from the admin console.
- Administrators can **preview the certificate template from Day 1**; this preview is admin-only and is never issued as a real certificate.
- Administrators can **permanently delete a participant** (with an explicit Yes/No confirmation) and all associated progress records.
- Administrator actions are recorded in the audit log.

#### Bootstrapping the first administrator
Administrators are seeded from environment variables on server start — credentials are never hard-coded in source. Add these to `server/.env`:

```env
ADMIN_EMAILS=admin@example.com,second-admin@example.com
ADMIN_PASSWORD=ChangeThisToAStrongPassword123!
ADMIN_NAME=Programme Administrator
ADMIN_PHONE=
```

Notes:
- `ADMIN_EMAILS` accepts a comma-separated list (or use `ADMIN_EMAIL` for a single address).
- `ADMIN_PASSWORD` is hashed into the database and only used when creating an administrator or adding a missing password. It does **not** overwrite an existing password on restart.
- Passwords must be at least **8 characters**.
- Newly seeded administrators are flagged to change their initial password from the console.
- The optional development-only participant OTP bypass (`777888`) requires `ALLOW_DEV_OTP_BYPASS=true` and is ignored when `NODE_ENV=production`.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js (v18+ recommended)
- npm or pnpm

### 2. Installation
```bash
npm install
```

### 3. Environment Configuration
Copy the template files:
```bash
# Frontend
cp .env.example .env

# Backend
cp server/.env.example server/.env
```

### 4. Running the Application
Start the frontend and backend servers:
```bash
# Run backend API server (port 5000)
npm run server

# In another terminal, run frontend Vite development server (port 5173)
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🗄 Database & MongoDB Migration

THABĀT includes an out-of-the-box JSON datastore located at `server/data/db.json` so you can test and run immediately without needing a local database daemon.

### Migrating to MongoDB:
When you are ready to connect to a production MongoDB cluster or local MongoDB instance:
1. Ensure your MongoDB connection string is set in `server/.env`:
   ```env
   MONGODB_URI=mongodb://localhost:27017/thabat
   ```
2. Run the migration command:
   ```bash
   npm run migrate:mongo
   ```
All users, enrolments, session logs, daily inspirations, and certificates will be migrated into MongoDB collections.

---

## 📜 Key Features

- **Dynamic Rolling Schedule:** If a participant misses a day, assignments smoothly roll forward without doubling tomorrow's load.
- **Bilingual & RTL:** Seamless switching between Arabic (with Quranic typography) and English.
- **Opening Verse Anchors:** Displays the exact opening ayah incipit for each assigned Juz.
- **Curated Daily Reminders:** Sourced authentic Hadiths, Qur'anic verses, and classical scholar quotes.
- **Formal Certificate of Completion:** High-resolution printable certificate with cryptographic verification ID, consistency score, and distinction honour.

---

## 📄 License
This project is dedicated for the sake of Allah for the benefit of the Muslim Ummah and all Huffadh worldwide.
