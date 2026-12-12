# Modular Multi-Tenant Operations & Workflow Platform

An enterprise-grade, multi-tenant SaaS operations and workflow orchestration platform engineered with **TypeScript**, **React**, **Next.js (App Router)**, **Node.js**, **PostgreSQL**, and **Cypress**. Designed for strict row-level tenant isolation, granular Role-Based Access Control (RBAC), JWT/OAuth2 scoped authentication, and fault-tolerant asynchronous background job execution.

---

## Key Architectural Highlights

- **Strict Row-Level Multi-Tenant Isolation:** Every database entity, operational workflow, and execution record is strictly scoped by `tenant_id` with composite indexed lookup paths (`(tenant_id, status)`, `(tenant_id, created_at)`). Cross-tenant API access attempts are rejected at the authorization boundary with `403 Forbidden`.
- **Granular RBAC & Policy Enforcement:** Fine-grained permission matrix (`workflow:read`, `workflow:trigger`, `workflow:manage`, `job:read`, `rbac:read`) enforced across both API route handlers and UI state for `ADMIN`, `MANAGER`, and `MEMBER` roles.
- **JWT & OAuth2 Tenant-Scoped Gateway:** Stateless cryptographic token issuance and verification binding user identity, active organization context (`tenant_id`), and role claims on every request.
- **Asynchronous Background Workflow Engine:** Decoupled polling worker process (`src/workers/background-worker.ts`) consuming queued jobs from PostgreSQL with retry attempt tracking, execution latency telemetry (`ms`), and graceful `SIGINT`/`SIGTERM` shutdown handling.
- **End-to-End Automated Verification:** Full Cypress E2E test suite validating dashboard telemetry, live organization switching, RBAC permission boundaries, background job queuing, and unauthorized cross-tenant rejection.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | TypeScript, React, Next.js 15 (App Router), Tailwind CSS, Lucide Icons |
| **Backend & APIs** | Node.js, Next.js Route Handlers (REST), JWT (`jose`), OAuth2 Gateway |
| **Database** | PostgreSQL (`pg` connection pooling, SQL migrations, idempotent seeding) |
| **Worker Runtime** | Node.js / `tsx` asynchronous background queue processor |
| **Testing & QA** | Cypress E2E (`cypress/e2e/operations-platform.cy.ts`), TypeScript strict type-checking |

---

## System Architecture

```text
+-------------------------------------------------------------------+
|                     Next.js Client (React / TS)                   |
|  - Tenant Context Switcher   - Live RBAC Permission Matrix        |
|  - Workflow Trigger Controls - Background Execution Queue Monitor |
+---------------------------------+---------------------------------+
                                  | Bearer JWT (tenant_id + role)
                                  v
+-------------------------------------------------------------------+
|                  Next.js App Router API Layer                     |
|  /api/auth/login   /api/auth/oauth   /api/organizations           |
|  /api/workflows    /api/workflows/[id]/trigger   /api/jobs        |
+----------------+---------------------------------+----------------+
                 | Tenant-Scoped SQL               | Enqueue Job
                 v                                 v
+-------------------------------------------------------------------+
|                     PostgreSQL (`ops_platform`)                   |
|  - organizations (tenants)       - users & organization_members   |
|  - workflows (tenant_id indexed) - workflow_jobs (queue & logs)   |
+---------------------------------+---------------------------------+
                                  ^
                                  | Poll & Execute (1500ms interval)
+---------------------------------+---------------------------------+
|              Asynchronous Background Worker (`tsx`)                 |
|  - Atomic job claim & state transitions (QUEUED -> COMPLETED)     |
|  - Execution duration instrumentation & graceful shutdown         |
+-------------------------------------------------------------------+
```

Project Structure
```
modular-ops-platform/
├── cypress/
│   └── e2e/
│       └── operations-platform.cy.ts   # E2E tests for isolation, RBAC & jobs
├── database/
│   ├── migrations/                     # PostgreSQL schema & composite indexes
│   └── seed.ts                         # Multi-tenant & multi-role seed script
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/                   # JWT login & OAuth2 token exchange
│   │   │   ├── health/                 # Service & DB health check endpoint
│   │   │   ├── jobs/                   # Tenant-scoped job execution history
│   │   │   ├── organizations/          # Organization context listing
│   │   │   └── workflows/              # Workflow queries & job triggers
│   │   ├── globals.css                 # Tailwind CSS & design tokens
│   │   ├── layout.tsx                  # Root layout & typography
│   │   └── page.tsx                    # Main operations dashboard entry
│   ├── components/
│   │   └── dashboard-shell.tsx         # Interactive multi-tenant control plane
│   ├── lib/
│   │   ├── auth.ts                     # JWT signing, verification & RBAC guards
│   │   ├── db.ts                       # PostgreSQL connection pool
│   │   └── job-runner.ts               # Background workflow execution logic
│   └── workers/
│       └── background-worker.ts        # Standalone queue consumer daemon
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

Local Setup & Installation
1. Prerequisites
Node.js v20+

PostgreSQL 15+ running locally

2. Clone & Install Dependencies

git clone [https://github.com/saad144247/modular-ops-platform.git](https://github.com/saad144247/modular-ops-platform.git)
cd modular-ops-platform
npm install

3. Configure Environment Variables
Create a .env file in the root directory:

DATABASE_URL=postgresql://postgres:your_password@localhost:5432/ops_platform
JWT_SECRET=replace_with_a_strong_32_char_minimum_secret_key
OAUTH_CLIENT_ID=ops-platform-web
OAUTH_CLIENT_SECRET=ops-platform-local-secret
WORKER_POLL_INTERVAL_MS=1500
NEXT_PUBLIC_APP_URL=http://localhost:3000

4. Initialize Database & Seed Tenants
Create the ops_platform database in PostgreSQL, then run migrations and seed data:

npm run db:migrate
npm run db:seed

5. Run the Application & Background Worker
Start the Next.js server and the background queue worker in two separate terminals:

Terminal 1 — Web & API Server:

npm run dev

Terminal 2 — Asynchronous Job Worker:

npm run worker

Open http://localhost:3000 in your browser.

Seeded Demo Accounts & Tenants
The seed script provisions two isolated organizations and three role-scoped accounts for immediate verification:

```
Role	          Email	           Password	           Primary	             Capabilities
ADMIN	  admin@acme-ops.io	 AdminPass123!	  Acme Global Operations	Full read, trigger, manage & RBAC inspection

MANAGER	 manager@acme-ops.io	ManagerPass123!	  Acme Global Operations	Read workflows/jobs & trigger executions

MEMBER	member@acme-ops.io	MemberPass123!	  Acme Global Operations	Read-only access (workflow:trigger denied)
```

A second tenant (Northwind Logistics, region eu-central-1) is also provisioned to demonstrate instant tenant context switching and row-level data isolation.
```
API Endpoints Overview

Method	       Endpoint	        Auth / Permission	   Description
POST	   /api/auth/login	   Public	         Authenticates credentials and issues tenant-scoped JWT

POST	  /api/auth/oauth	   Public	         OAuth2 token exchange endpoint

GET	 /api/organizations	Authenticated	         Lists organizations accessible to the user

GET	 /api/workflows	        workflow:read	         Returns workflows strictly filtered by active tenant_id

POST	/api/workflows/	       workflow:trigger	         Enqueues an asynchronous background job for the workflow
         [id]/trigger

GET	/api/jobs	         job:read	         Lists background worker execution logs for active tenant

GET	/api/health	         Public	                 Verifies API and PostgreSQL database connectivity
```
Running End-to-End Tests & Production Build
With npm run dev and npm run worker running:

# Execute headless Cypress E2E test suite
npx cypress run

# Verify optimized production bundle & strict TypeScript compilation
npm run build

