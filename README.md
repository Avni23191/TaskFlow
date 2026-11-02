# TaskFlow — Collaborative Task Platform

> A full-stack, browser-based website for task management, multi-assignee workflows, independent review lifecycles, and in-app collaboration.

---

## 🛠 Tech Stack

* **Frontend:** React 18, TypeScript, Vite, Tailwind CSS (Stitch "TaskFlow Calm Modern" design tokens).
* **Backend:** Node.js, Express, TypeScript (Modular Monolith architecture).
* **Database:** PostgreSQL 16 with Prisma ORM.
* **Security:** Argon2id password hashing, server-managed sessions with HttpOnly/Secure cookies, correlation ID tracing, centralized safe error envelopes.
* **Monorepo:** pnpm workspaces (`apps/web`, `apps/api`, `packages/contracts`).

---

## 📂 Repository Structure

```text
D:\TaskFlow\
├── apps/
│   ├── api/                  # Express + TypeScript backend API
│   │   ├── prisma/           # PostgreSQL schema & migrations
│   │   └── src/
│   │       ├── config/       # Validated environment configuration (Zod)
│   │       ├── errors/       # AppError operational error hierarchy
│   │       ├── middleware/   # Request ID, structured logger, error handler
│   │       ├── modules/      # Feature modules (health, auth, tasks, etc.)
│   │       └── server.ts     # Express server configuration
│   └── web/                  # React + TypeScript + Vite frontend
│       ├── src/
│       │   ├── components/   # Sidebar, Header, MetricCards, ReviewCards, Tables
│       │   ├── context/      # Light/Dark ThemeProvider with localStorage
│       │   └── App.tsx       # Main dashboard layout
├── packages/
│   └── contracts/            # Shared DTOs, Zod validation schemas, API envelopes
├── docker-compose.yml        # Local PostgreSQL 16 container definition
├── .env.example              # Environment variables template
└── pnpm-workspace.yaml       # Workspace configuration
```

---

## 🚀 Getting Started

### 1. Prerequisites
* **Node.js**: `v20.x` or later.
* **pnpm**: `v10.x` or later.
* **Docker Desktop**: For running the local PostgreSQL container.

### 2. Environment Setup
Copy the environment template:
```bash
cp .env.example .env
```

### 3. Start PostgreSQL Database
```bash
docker compose up -d
```
*(If Docker Desktop is not running, start the Docker Desktop application first).*

### 4. Install Dependencies
```bash
pnpm install
```

### 5. Build Shared Contracts & Generate Prisma Client
```bash
pnpm --filter @taskflow/contracts build
pnpm --filter @taskflow/api prisma:generate
```

### 6. Run Development Servers
* **Run Backend API only (Port 4000)**:
  ```bash
  pnpm dev:api
  ```
* **Run Frontend only (Port 5173)**:
  ```bash
  pnpm dev:web
  ```
* **Run Both Concurrently**:
  ```bash
  pnpm dev
  ```

---

## 🩺 Verification & Health Endpoints

* **Backend Health**: `GET http://localhost:4000/api/v1/health`
* **Database Readiness**: `GET http://localhost:4000/api/v1/ready`
* **Frontend Web Application**: `http://localhost:5173`
