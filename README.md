# MediCore — Hospital Management System

A full-stack hospital management system for managing patients, appointments, clinical records, admissions, laboratory, pharmacy, billing, staff, and administration from one role-based workspace.

**Tagline:** *One hospital. One record. Every department in step.*

## Live Demo

| Service | URL |
|---|---|
| Frontend (Vercel) | https://hospital-management-system-kappa-lemon.vercel.app |
| Backend API (SnapDeploy) | https://hospital-management-system-9ef81.containers.snapdeploy.app/api |

> **Free-tier hosting note:** The backend container sleeps after about 15 minutes of inactivity. Before opening the app, visit the backend API URL first and wait 60–90 seconds until it returns `Hello World!`. This wakes the backend before you log in.

### Demo Accounts

Demo data is loaded in the hosted database.

| Role | Email | Password |
|---|---|---|
| Admin | `demo.admin@medicore.test` | `123456789` |
| Doctor | `anushka.perera@medicore.test` | `123456789` |

Demo accounts are for demonstration only.

## Features

- **Landing page and authentication** — public landing page, staff sign-in, remember-me support, self-registration with email-domain allowlist, and admin approval for new staff accounts.
- **Role-based dashboard** — sidebar, modules, and actions adapt to the signed-in user’s permissions. All dashboard data comes from the backend database.
- **Patient management** — register, search, edit, view patient profiles, avatars, visit history, and cascade deletion for admins.
- **Appointments** — book, reschedule, cancel, check in, and manage daily clinic lists. The booking modal supports type-to-search for both patients and doctors, keyboard and scroll selection, and profile photos appear before names.
- **Medical records** — consultation notes, diagnoses, prescriptions, and links to lab/pharmacy activity.
- **Admissions** — wards, beds, transfers, observations, discharge, and billing handoff.
- **Laboratory** — test catalog, orders, sample tracking, results entry/verification, and release.
- **Pharmacy** — medicine inventory, batches, expiry monitoring, prescriptions, and dispensing.
- **Billing** — invoices, payments, adjustments, and outstanding balances.
- **Staff and HR** — doctors, employees, departments, schedules, attendance, and leave management.
- **Reports** — clinical, laboratory, pharmacy, revenue, patient, appointment, and staff summaries.
- **Administration** — staff access requests, roles and permissions, user management, and audit logs.
- **Profile and security** — profile editing, avatar upload through Cloudinary, password change, and session refresh/logout.

## Tech Stack

### Frontend

- [Next.js 16](https://nextjs.org) (App Router, React 19, TypeScript)
- Tailwind CSS v4
- Custom UI components and responsive dashboard layout
- Cookie-based API client with automatic access-token refresh

### Backend

- [NestJS 12](https://nestjs.com) with TypeScript
- [Prisma 7](https://www.prisma.io) with `@prisma/adapter-pg`
- PostgreSQL (Supabase)
- JWT access and refresh authentication with HTTP-only cookies
- Role and permission-based authorization
- Password hashing with Argon2
- Request validation with `class-validator`
- Cloudinary for image storage

### Hosting

- **Frontend:** Vercel (Hobby)
- **Backend:** SnapDeploy (free container, Node 22)
- **Database:** Supabase PostgreSQL
- **Media:** Cloudinary

## Roles and Access

| Role | Primary responsibilities |
|---|---|
| `ADMIN` | Full system access, users, roles, access requests, audit logs, reports, patient deletion |
| `DOCTOR` | Appointments, medical records, clinical activity, patient care |
| `NURSE` | Patient care, admissions, wards, observations |
| `RECEPTIONIST` | Patient registration, appointments, billing |
| `LAB` | Laboratory orders, samples, and results |
| `PHARMACIST` | Pharmacy inventory, prescriptions, and dispensing |
| `ACCOUNTANT` | Invoices, payments, and financial reports |
| `UNASSIGNED` | Newly self-registered accounts awaiting admin approval |

## Project Structure

```text
Hospital-Management-System/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Database schema
│   │   ├── migrations/          # Prisma migrations
│   │   ├── seed.ts              # Roles and baseline data
│   │   ├── seed-demo.ts         # Demo departments, doctors, patients, etc.
│   │   ├── seed-staff.ts        # Demo staff accounts
│   │   └── seed-photos.ts       # Demo profile photos
│   ├── src/
│   │   ├── auth/                # Login, refresh, logout, registration
│   │   ├── patients/
│   │   ├── appointments/
│   │   ├── records/
│   │   ├── admissions/
│   │   ├── laboratory/
│   │   ├── pharmacy/
│   │   ├── billing/
│   │   ├── staff/
│   │   ├── doctors/
│   │   ├── departments/
│   │   ├── reports/
│   │   ├── audit-logs/
│   │   ├── users/
│   │   ├── cloudinary/
│   │   ├── prisma/
│   │   ├── config/
│   │   └── common/
│   ├── .nvmrc                   # Node 22
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (app)/           # Protected dashboard pages by module
│   │   │   ├── account/         # Account/password
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── page.tsx         # Public landing page
│   │   ├── components/
│   │   └── lib/                 # API client, auth/session, modules, permissions
│   └── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js **22+** (backend `.nvmrc` specifies Node 22)
- npm
- PostgreSQL database (Supabase recommended)
- Cloudinary account
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Mithila-Minidul/Hospital-Management-System.git
cd Hospital-Management-System
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/postgres"

JWT_ACCESS_SECRET="replace-with-a-random-secret-at-least-32-characters"
JWT_REFRESH_SECRET="replace-with-a-different-random-secret-at-least-32-characters"

PORT=3000
CORS_ORIGINS=http://localhost:3001
ALLOWED_EMAIL_DOMAINS=medicore.test,hms.test

CLOUDINARY_URL="cloudinary://API_KEY:API_SECRET@CLOUD_NAME"
CLOUDINARY_FOLDER="hospital-management"
```

Notes:
- `DATABASE_URL` is used by the running application. Use the Supabase pooled connection URL.
- `DIRECT_URL` is used by Prisma migrations. Use the Supabase direct connection URL.
- JWT secrets must each be at least 32 characters and must be different.
- `CORS_ORIGINS` is a comma-separated list of allowed frontend origins.
- Optional: copy `backend/.env` values from your existing environment or hosting dashboard. Never commit `.env`.

Generate the Prisma client and apply database migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

Optional baseline and demo data (run only when you want seeded demo data on a fresh database):

```bash
npx prisma db seed
npm run seed:demo
npm run seed:staff
npm run seed:photos
```

Start the backend development server:

```bash
npm run start:dev
```

The API runs at `http://localhost:3000/api`. Opening that URL in a browser returns `Hello World!`.

### 3. Frontend setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS=medicore.test,hms.test
```

Start the frontend:

```bash
npm run dev
```

The frontend runs at `http://localhost:3001`.

> Use `npm run start:dev` for backend local development. `npm start` and `npm run start:prod` run the compiled output from `dist/main`, so build first with `npm run build`.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL pooled connection used by the app |
| `DIRECT_URL` | Yes | Direct PostgreSQL connection used by Prisma migrations |
| `JWT_ACCESS_SECRET` | Yes | Signs short-lived access tokens (32+ chars) |
| `JWT_REFRESH_SECRET` | Yes | Signs refresh tokens (32+ chars, must differ from access secret) |
| `PORT` | No | API port, defaults to `3000` |
| `CORS_ORIGINS` | Yes | Comma-separated allowed frontend origins |
| `ALLOWED_EMAIL_DOMAINS` | No | Comma-separated email domains allowlisted for self-registration |
| `CLOUDINARY_URL` | For uploads | Cloudinary connection string |
| `CLOUDINARY_FOLDER` | No | Cloudinary folder for uploaded images |

### Frontend (`frontend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Backend API base URL including `/api` |
| `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` | No | Domains shown/allowed in registration UI |

`NEXT_PUBLIC_*` values are baked in at build time. If you change one on Vercel, trigger a new deployment.

## Authentication and Security

- Access and refresh tokens are stored in HTTP-only cookies, not in browser storage.
- In production (`NODE_ENV=production`), cookies use `Secure` and `SameSite=None` for cross-origin frontend/backend deployments.
- The frontend API client automatically refreshes expired sessions via `/api/auth/refresh`.
- Passwords are hashed with Argon2.
- API routes enforce role/permission checks on the backend; navigation permissions are also reflected in the frontend.
- CORS is restricted to the exact origins in `CORS_ORIGINS`.
- Registration is limited to allowlisted email domains and requires admin approval.
- Audit logs record key administrative and clinical actions.

## Scripts

### Backend

| Command | Description |
|---|---|
| `npm run build` | Generate Prisma client and compile NestJS to `dist/` |
| `npm run start:dev` | Development server with watch mode |
| `npm run start:prod` | Run compiled app (`node dist/main`) |
| `npm start` | Run compiled app (`node dist/main`) |
| `npm run lint` | Lint backend source and tests |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run seed:demo` | Seed demo data |
| `npm run seed:staff` | Seed demo staff accounts |
| `npm run seed:photos` | Seed demo profile photos |

### Frontend

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server on port `3001` |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |

## Deployment

The project is deployed with the frontend on Vercel and the backend on SnapDeploy, using Supabase for PostgreSQL and Cloudinary for images.

### Backend — SnapDeploy

- Repository: `Mithila-Minidul/Hospital-Management-System`
- Branch: `main`
- Root directory: `backend`
- Node: `22` (from `backend/.nvmrc`)
- Container size: Small (512 MB, free tier)
- Build command: handled by `npm run build` → `prisma generate && nest build`
- Start command: handled by `npm start` → `node dist/main`
- Database: select **external/hosted PostgreSQL**; do not create a SnapDeploy PostgreSQL add-on

Environment variables:

```env
NODE_ENV=production
DATABASE_URL=...
DIRECT_URL=...
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
CORS_ORIGINS=https://hospital-management-system-kappa-lemon.vercel.app
ALLOWED_EMAIL_DOMAINS=medicore.test
CLOUDINARY_URL=...
CLOUDINARY_FOLDER=...
```

Do not set `PORT` manually on SnapDeploy; it is managed by the platform.

### Frontend — Vercel

- Repository: `Mithila-Minidul/Hospital-Management-System`
- Branch: `main`
- Root directory: `frontend`
- Framework preset: Next.js
- Build and output settings: defaults

Environment variables:

```env
NEXT_PUBLIC_API_URL=https://hospital-management-system-9ef81.containers.snapdeploy.app/api
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS=medicore.test
```

After changing a `NEXT_PUBLIC_*` variable on Vercel, redeploy the frontend.

### Database — Supabase

- Runtime uses `DATABASE_URL` (pooled connection).
- Migrations use `DIRECT_URL` (direct connection).
- Existing databases can be verified with:
  ```bash
  cd backend
  npx prisma migrate status
  ```
- To apply pending migrations:
  ```bash
  npx prisma migrate deploy
  ```

## Troubleshooting

| Symptom | Check |
|---|---|
| Backend request hangs or returns 503 | SnapDeploy free container is sleeping; open `/api` in a browser to wake it |
| Frontend calls `localhost:3000` | `NEXT_PUBLIC_API_URL` was not set before build or deployment was not redeployed |
| Login fails with CORS error | `CORS_ORIGINS` must exactly match the frontend origin, with no trailing slash |
| 404 on API calls | `NEXT_PUBLIC_API_URL` must end with `/api` |
| `Missing required environment variables` | Add all required backend variables |
| Prisma client missing on deploy | Ensure build script runs `prisma generate` before `nest build` |
| Image upload fails | Check Cloudinary credentials and `CLOUDINARY_FOLDER` |
| Cookie not sent in production | Confirm backend `NODE_ENV=production`, HTTPS on both apps, and correct CORS origin |

## License

This project was developed as a hospital management system demonstration project.
