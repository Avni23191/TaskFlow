# TaskFlow — Collaborative Task Platform

> A full-stack, browser-based website for task management, multi-assignee workflows, independent review lifecycles, and in-app collaboration.

---

## 🛠 Tech Stack

* **Frontend:** React 18, TypeScript, Vite, Tailwind CSS (Stitch "TaskFlow Calm Modern" design tokens).
* **Backend:** Node.js, Express, TypeScript (Modular Monolith architecture).
* **Database:** PostgreSQL 16 with Prisma ORM.
* **Security:** Argon2id password hashing, server-managed sessions (`HttpOnly` cookies), CSRF token protection (`X-CSRF-Token`), auth/message rate limiting, correlation ID tracing, and safe error envelopes.
* **Monorepo:** pnpm workspaces (`apps/web`, `apps/api`, `packages/contracts`).

---

## 📂 Repository Structure

```text
D:\TaskFlow\
├── apps/
│   ├── api/                  # Express + TypeScript backend API
│   │   ├── prisma/           # PostgreSQL schema, migrations & seed script
│   │   └── src/
│   │       ├── config/       # Validated environment configuration (Zod)
│   │       ├── errors/       # AppError operational error hierarchy
│   │       ├── middleware/   # Auth/CSRF, rate limiting, request ID, logger, error handler
│   │       ├── modules/      # auth, tasks, submissions, contacts, messaging, notifications, activity, dashboard, jobs, health
│   │       └── server.ts     # Express server configuration
│   └── web/                  # React + TypeScript + Vite frontend
│       ├── src/
│       │   ├── components/   # Sidebar, Header, MetricCard, CreateTaskModal, TaskDetailModal, ReviewModal
│       │   ├── context/      # AuthContext & Light/Dark ThemeProvider
│       │   ├── lib/          # CSRF-aware API client
│       │   ├── pages/        # AuthPage, DashboardPage, TasksPage, ReviewsPage, ContactsPage, MessagesPage, NotificationsPage, ActivityPage, SettingsPage
│       │   └── App.tsx       # Application router & shell
├── packages/
│   └── contracts/            # Shared DTOs, Zod validation schemas, API envelopes
├── docker-compose.yml        # Local PostgreSQL 16 container (host port 5435)
├── .env.example              # Environment variables template
└── pnpm-workspace.yaml       # Workspace configuration
```

---

## 🚀 Getting Started (Windows)

### 1. Prerequisites
* **Node.js**: `v20.x` or later.
* **pnpm**: `v10.x` or later.
* **Docker Desktop**: For running the local PostgreSQL container (`taskflow_postgres` on port `5435`).

### 2. Environment Setup
Copy `.env.example` to `.env` (and `apps/api/.env` if running Prisma commands directly inside `apps/api`).

### 3. Start PostgreSQL Database & Apply Migrations
```powershell
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```
*(Seeded dev accounts: `alex@taskflow.local`, `elena@taskflow.local`, `marcus@taskflow.local`, `priya@taskflow.local`, `sam@taskflow.local` — password: `TaskFlow123!`)*

### 4. Run Development Servers
```powershell
pnpm dev
```
This launches:
* **Frontend Website**: `http://localhost:5173`
* **Backend API**: `http://localhost:4000`

---

## 🩺 Verification & Health Endpoints

* **Backend Health**: `GET http://localhost:4000/api/v1/health`
* **Database Readiness**: `GET http://localhost:4000/api/v1/ready`
* **Frontend Web Application**: `http://localhost:5173`
