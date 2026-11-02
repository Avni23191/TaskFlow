# TaskFlow — Complete Phase 1 Architecture & Design Specification

**Version:** 42  
**Status:** Phase 1 architecture/design blueprint complete for planning purposes  
**Implementation status:** Application code and executable database migrations have not yet been implemented or tested  
**Deployment status:** Deliberately deferred  
**Budget requirement:** Target ₹0 ongoing cost and no payment-card signup for the eventual deployment  
**Intended audience:** Project owner, developers, and future implementation agents

---

## Document purpose

This is the consolidated Phase 1 specification for TaskFlow. It brings together the accepted architecture decisions, business rules, database conventions, logical data model, API blueprint, security expectations, file and background-job workflows, local-development plan, test strategy, unresolved risks, and next steps.

This is a design document. It is not proof that the application has been coded, that a provider has been verified, or that security, deployment, backup recovery, or tests have been executed.

## Table of contents

1. Project scope and Phase 1 outcome
2. Architecture and technology baseline
3. Accepted architecture decisions
4. Core business rules
5. Module ownership and boundaries
6. Database conventions
7. Logical entity inventory
8. Logical relationship map
9. Lifecycle, deletion and concurrency invariants
10. API endpoint blueprint
11. Shared API contracts
12. Authentication and authorization
13. File storage, uploads and malware scanning
14. Background jobs
15. Activity history and dashboard/reporting
16. Local development and configuration
17. Database migrations, seed data and testing
18. Deployment direction and constraints
19. Phase 1 acceptance checklist
20. Remaining risks and Phase 2 plan
21. Decision history

---

# 1. Project scope and Phase 1 outcome

TaskFlow is a task-management and collaboration application intended for a small initial community of approximately 6–15 people, with a potential shared public URL for family and friends.

Phase 1 establishes the architecture and implementation blueprint. It is complete at the planning level when the module boundaries, business rules, logical data model, API contracts, security model, file/job workflows, development conventions and testing expectations are documented consistently.

Phase 1 does **not** mean:
- the application has been implemented;
- the database migrations have been run;
- the API or frontend has been tested;
- a hosting provider has been chosen;
- the no-card requirement has been verified against every provider;
- malware scanning has been solved for the eventual free deployment;
- production backup/restore has been tested.

## Goals

- Build a maintainable, secure application without prematurely introducing microservices.
- Keep business rules inside clearly owned feature modules.
- Protect user data and preserve required task, submission, review, notification and activity history.
- Use PostgreSQL constraints and transactions for integrity.
- Keep deployment choices portable until the ₹0/no-card hosting feasibility is verified.
- Implement in small, testable increments.

## Non-goals for Phase 1

- Production deployment or custom domain selection.
- Guaranteeing uptime from free-tier services.
- Committing to a specific cloud provider.
- Implementing every endpoint listed below in one coding pass.
- Treating a logical ERD or endpoint list as a substitute for executable migrations, tests or a formal OpenAPI document.

---

# 2. Architecture and technology baseline

## 2.1 Recommended baseline

- **Frontend:** React + TypeScript + Vite.
- **Backend:** Node.js + Express + TypeScript, organized as a modular monolith.
- **Database:** PostgreSQL, one logical application database.
- **ORM:** Prisma is a proposed option, not a final binding decision. Use versioned migrations and database constraints regardless of ORM choice.
- **File storage:** object storage behind a TaskFlow-owned S3-compatible storage adapter. PostgreSQL stores metadata and object keys; object storage holds file bytes.
- **Authentication:** server-managed sessions with secure cookies; Argon2id password hashing.
- **Background work:** a dedicated Background Jobs module with durable job records, idempotency and bounded retries.
- **Deployment:** deferred. Candidate free/no-card services are not selected or fully verified.

## 2.2 Modular monolith

All feature modules initially run in one backend application. This keeps development and deployment simpler while preserving domain boundaries.

Do not split into microservices merely because there are multiple modules. A future hosting runtime may require a thin runtime adapter, but business logic and module ownership should remain portable.

## 2.3 Module communication

Use a hybrid approach:
- direct in-process module calls for immediate decisions and synchronous results;
- domain events or durable job/outbox records for follow-up side effects such as notifications, activity recording, scanning and retries;
- no message broker or separate service by default.

## 2.4 Database ownership

Use one PostgreSQL database. Each module owns writes to its domain tables. Other modules may use documented in-process APIs or authorized read-only queries/views where appropriate. Do not let a module directly mutate another module's tables just for convenience.

---

# 3. Accepted architecture decisions

The following decisions are part of the established TaskFlow design.

| Decision | Accepted direction |
|---|---|
| ADR-001 | Modular monolith |
| MD-001 | Separate Tasks and Assignments modules |
| MD-002 | Separate Submissions & Reviews module |
| MD-003 | Separate Contacts and Messaging modules |
| MD-004 | One Notifications module |
| MD-005 | One Files & Documents module |
| MD-006 | One Activity History module |
| MD-007 | Search stays within feature-owning modules; no global search initially |
| MD-008 | One Identity & Accounts module |
| MD-009 | Demo entry is handled by Identity & Accounts; strict demo/real-data isolation |
| MD-010 | One Background Jobs module |
| MD-011 | Dedicated Dashboard/Reporting module for authorized read-only aggregation |
| MD-012 | API routes grouped by feature module |
| MD-013 | Hybrid in-process calls and domain events for module communication |
| MD-014 | One PostgreSQL database, strict write ownership |
| MD-015 | Server-managed sessions using secure cookies and CSRF protections |
| MD-016 | Argon2id password hashing via a maintained library |
| MD-017 | Email verification required before normal account use; provider/details remain undecided |
| MD-018 | Shared authentication middleware plus module-owned resource authorization; deny by default |
| MD-019 | Consistent API error format with stable machine-readable codes and safe messages |
| MD-020 | Shared request validation plus module-specific business validation |
| MD-021 | Shared pagination/list-response convention |
| MD-022 | Hybrid pagination: page/offset for ordinary lists; cursor pagination for high-volume/changing feeds when justified |
| MD-023 | Object storage for file bytes; PostgreSQL stores metadata/references |
| MD-024 | Hybrid transfer: backend-mediated when needed and short-lived signed URLs when appropriate |
| MD-025 | Conservative file-type allowlist and server-side validation |
| MD-026 | Initial allowed files: PDF, PNG, JPG/JPEG and DOCX only |
| MD-027 | Per-file size limit plus per-user storage quota |
| MD-028 | 25 MB maximum per file; 1 GB total per-user storage quota |
| MD-029 | Malware scanning required before files become downloadable |
| MD-030 | Fail-closed scanning with bounded retries; indeterminate is not clean |
| MD-031 | Scanner adapter normalizes provider outcomes; actual provider remains undecided |
| MD-032 | S3-compatible object storage behind TaskFlow-owned adapter; provider remains undecided |
| MD-033 | Proposed free-tier deployment direction recorded; provider terms and feasibility must be rechecked |
| MD-034 | Proposed no-card deployment direction recorded as unverified; deployment remains deferred |
| MD-035 | UUID primary keys for persisted entities |
| MD-036 | Selective soft deletion for recoverable records |
| MD-037 | Explicit foreign-key/deletion behavior; protect retained history |
| MD-038 | PostgreSQL `TIMESTAMPTZ` for instants; UTC API boundaries; local-time display |
| MD-039 | Relational tables and foreign keys; join tables and dedicated relationship entities where needed |
| MD-040 | Database constraints and transactions plus backend validation; race-condition controls where needed |

---

# 4. Core business rules

These rules were established before the database design and must remain authoritative during implementation.

## 4.1 Tasks and assignments

- The task creator owns shared task details; assignees cannot edit those shared details.
- A task may have multiple assignees.
- Each assignee has independent progress and review state.
- An assignment expires after 3 days if not accepted; the creator and assignee are notified.
- An accepted assignment with no progress remains active.
- An assignee cannot mark work Completed directly; the assignee must submit work for review.
- A task is completed only when all active assignees have approved work.
- Reopening a completed task creates a new cycle; prior approvals remain historical records.
- Task visibility options are Full progress, Summary only, and Private.
- Task deletion is recoverable for 7 days.
- Only the creator can restore a deleted task.
- Restore preserves prior assignees/statuses and the original due date.
- Notification behavior follows the creator's choices, with the required overdue-notice exception.

## 4.2 Submissions and reviews

- Submission is allowed regardless of the deadline.
- Review reminders may be sent; there is no automatic approval.
- A submission can be withdrawn before it is reviewed.
- A withdrawn submission cannot later be approved or returned.
- Only the authorized creator/reviewer can review an assignee's submission.
- A creator may approve their own submission only under the existing self-assignment exception.
- Preserve submission attempts and review history according to retention rules.

## 4.3 Contacts and messaging

- Only accepted contacts can message under the current relationship rules.
- Removing a contact does not erase existing message history.
- No blocking feature is assumed.
- Conversation membership and resource access must be checked server-side on every read/write.

## 4.4 Notifications

- In-app notifications only; no email/SMS/push notification delivery is assumed in the current scope (account verification email is a separate requirement).
- Support read/unread, current/archive, pinning, Recently Deleted, restore/permanent deletion, search/filter/sort and bulk actions.
- Archived notifications follow their existing lifecycle.
- Recently Deleted notifications are recoverable for 30 days.
- Search covers current and archived notifications but not Recently Deleted items.
- Unread badge counts must be calculated only from the authenticated user's notifications.
- Task-level mute/unmute and missed summaries follow the previously agreed rules.

## 4.5 File policy

- Allowed initially: PDF (`.pdf`), PNG (`.png`), JPG/JPEG (`.jpg`, `.jpeg`), DOCX (`.docx`).
- Reject other formats initially, including XLSX, PPTX, TXT/CSV, archives, executables, scripts and macro-enabled Office files.
- Do not trust file extension or browser-provided MIME type alone.
- Maximum file size: 25 MB.
- Per-user storage quota: 1 GB.
- File bytes live in object storage; metadata and object references live in PostgreSQL.
- Files remain private and unavailable until all checks pass and a matching scan result is clean.
- Scanner failure, timeout, malicious detection or indeterminate result must not make a file available.
- If no safe scanner is available in the eventual free deployment, file uploads remain disabled rather than bypassing the scan requirement.

---

# 5. Module ownership and boundaries

| Module | Owns |
|---|---|
| Identity & Accounts | users, profiles, preferences, sessions, email verification, password reset, account lifecycle and demo isolation |
| Tasks | shared task details, creator ownership, visibility and task deletion/restoration |
| Assignments | assignee membership, acceptance/expiry, individual progress and assignment lifecycle |
| Submissions & Reviews | submission attempts, withdrawal, review decisions, feedback and review authorization |
| Contacts | contact requests and accepted relationship state |
| Messaging | conversations, participants, messages and attachment links |
| Notifications | in-app notification creation/delivery, preferences, task mutes, read/unread, archive, pin, deletion, restore and search/list behavior |
| Files & Documents | file metadata, access checks, upload/download coordination, quota, scan state and storage adapter |
| Activity History | durable activity timeline and event visibility |
| Background Jobs | durable scheduling/execution coordination, leases, retries, idempotency and failure logging |
| Dashboard/Reporting | authorized read-only dashboard/report aggregates |

Search remains within feature-owning modules initially. There is no dedicated global Search module in the initial scope.

---

# 6. Database conventions

## 6.1 IDs and types

- Use PostgreSQL native `uuid` primary keys for durable entities unless an exception is documented.
- UUIDs are not an authorization mechanism; every protected request still needs permission checks.
- Use `TIMESTAMPTZ` for absolute instants, consistently handled as UTC at API boundaries.
- Use `DATE` for genuinely date-only concepts.
- Use `snake_case` for table/column names and apply a consistent table naming convention.
- Use exact numeric/integer types where exact arithmetic is required; avoid floating point for exact quota/count/money calculations.

## 6.2 Constraints and indexes

- Use foreign keys, `NOT NULL`, `UNIQUE`, `CHECK` and other suitable constraints to express real invariants.
- Use partial unique indexes when active rows must be unique but historical soft-deleted rows may remain.
- Add indexes for foreign-key lookups and common filters/orderings; do not index every field indiscriminately.
- Use JSON/JSONB only for genuinely flexible metadata, not core relationships or unvalidated lifecycle state.
- Keep schema migrations version-controlled and test them against a fresh database and representative data.

## 6.3 Deletion and history

- Use selective soft deletion for records with recovery/retention requirements; do not soft-delete every table by default.
- Default queries exclude soft-deleted records unless a lifecycle/recovery feature explicitly needs them.
- Task recovery window: 7 days, creator-only restore.
- Notification Recently Deleted recovery: 30 days.
- Permanent deletion is a separate authorized lifecycle action.
- Do not use blanket `ON DELETE CASCADE` for domain records.
- Use `CASCADE` only for truly owned dependent rows with no independent history/recovery requirement and only when intentional and tested.
- Preserve submission, review and activity history according to retention rules.
- Explicitly define account deletion/anonymization behavior when personal data and retained history intersect.

## 6.4 Transactions and concurrency

- Backend validation provides clear user-facing errors; database constraints remain the integrity boundary.
- Use transactions for multi-row operations that must succeed/fail together.
- Use atomic conditional updates, row locks or optimistic concurrency where simultaneous actions may conflict.
- Keep transactions short. Do not hold them open during email delivery, network calls, object transfers or malware scans.
- Use durable job/outbox records when an external side effect must eventually follow a committed database change.
- Retryable operations must be idempotent.

## 6.5 Secrets

- Never store plaintext passwords or raw bearer tokens.
- Hash passwords using Argon2id through a maintained library.
- Store only a hash/derived verifier for one-time verification/reset tokens and session identifiers when applicable.
- Never store provider credentials, raw signed URLs or secret values in application logs or client-facing records.

---

# 7. Logical entity inventory

The inventory below is the proposed logical schema. Exact column lists, indexes and SQL constraints must be reviewed while producing physical migrations. This is not yet an executable schema.

## 7.1 Identity & Accounts

### `users`
Account identity, normalized email, password hash, email verification state, account state and lifecycle timestamps.

Key requirements:
- UUID primary key.
- Unique normalized email.
- Password hash only, never plaintext password.
- Verification and account state changed only through validated server-side transitions.

### `user_profiles`
Display name, avatar reference and non-sensitive profile fields. One-to-one relationship with `users`.

### `user_preferences`
Locale/timezone and application preferences. One-to-one relationship with `users`.

### `sessions`
Server-managed session lifecycle. Store a secure opaque identifier or token verifier, user FK, expiry, revocation and creation timestamps. Session cookies are HttpOnly, Secure in HTTPS environments and use appropriate SameSite/CSRF controls.

### `email_verification_tokens`
User FK, hashed token, expiry, used/revoked timestamps. One-time use and bounded lifetime.

### `password_reset_tokens`
User FK, hashed token, expiry, used/revoked timestamps. One-time use and bounded lifetime.

### `demo_sessions`
Optional server-side demo session state. Must be isolated from real-user-owned data by server-side ownership/namespace checks.

## 7.2 Tasks and Assignments

### `tasks`
Shared task details, creator FK, title/description, priority, due timestamp, visibility and lifecycle/deletion fields.

### `task_assignments`
Connects a task to an assignee. Holds acceptance, expiry, progress and review lifecycle. Must prevent invalid duplicate active assignment relationships according to product rules.

### `task_mutes`
Optional per-user/task mute state if it is not consolidated with notification-specific mute state.

### `task_status_cycles`
Optional table if explicit task reopening/cycle identifiers are required. If used, cycle number is unique per task. Do not create this table unless the schema needs it to represent the agreed new-cycle behavior clearly.

Task completion is derived from all active assignments being approved. If a summary status is stored for performance, it must be transactionally consistent with assignment/review changes.

## 7.3 Submissions and Reviews

### `submissions`
A submission attempt for an assignment, including submitter, state, submitted and withdrawn timestamps. Retain historical attempts as required.

### `submission_files`
Join table linking a submission to file metadata. Resource authorization is still enforced.

### `reviews`
Review decision and feedback, submission FK, reviewer FK, decision (`approved` or `returned`) and timestamp. The backend verifies reviewer permission.

### `review_feedback_items`
Optional structured feedback table only if feedback must consist of multiple independently managed items; otherwise use a single feedback field on `reviews`.

## 7.4 Contacts and Messaging

### `contact_requests`
Requester and recipient user FKs, state and timestamps. Reject self-contact and prevent duplicate pending requests for the same normalized user pair.

### `contacts`
Accepted relationship state. Enforce one active relationship for the canonical pair of users.

### `conversations`
Conversation container and any required creator/type fields.

### `conversation_participants`
Conversation FK, user FK, membership state and timestamps. Enforce unique membership and check membership on every access.

### `messages`
Conversation FK, sender FK, content and creation timestamp. Access rules are checked for each read/write.

### `message_attachments`
Join table linking a message to file metadata.

## 7.5 Notifications

### `notifications`
Recipient FK, category, target reference, created/read/archive/pin/deletion lifecycle fields. Validate category and target information in the owning module.

### `notification_preferences`
Per-user category/preferences records with uniqueness by user and category.

### `notification_task_mutes`
Optional table if task-level notification mute semantics differ from `task_mutes`. Consolidate duplicate concepts if they are the same behavior.

Do not create a persistent `notification_bulk_actions` table unless a concrete product requirement needs it; ordinary bulk changes can use validated transactions.

## 7.6 Files & Documents

### `files`
Owner FK, opaque object key, display filename, detected media type, actual size, checksum, storage adapter/provider key, scan state and lifecycle timestamps.

### `file_scan_attempts`
File FK, scanned file version/checksum, scanner adapter/version, normalized result, safe diagnostic metadata and timestamps.

### `file_access_links`
Use explicit typed join tables for important domain relationships. Do not rely on an unvalidated generic resource ID if referential integrity is needed.

### `file_quota_reservations`
Optional record to reserve quota during in-progress uploads. Must be concurrency-safe and released on failure/abandonment.

## 7.7 Activity History

### `activity_events`
Actor FK (nullable only for explicitly system-generated events), event type, timestamp, resource reference and safe structured metadata. Activity records do not grant access to the underlying resource.

Avoid secrets and unnecessary copies of message/file content in activity metadata.

## 7.8 Background Jobs

### `background_jobs`
Registered job type, versioned payload, status, run-after timestamp, attempts, lease/lock timestamps, idempotency key, safe error code and timestamps.

### `background_job_attempts`
Optional append-only attempt history with job FK, attempt number, start/end, outcome and safe diagnostics.

Jobs need bounded retries, backoff, idempotency, lease recovery and terminal failure states. Handlers must be safe to run more than once.

## 7.9 Dashboard/Reporting

Prefer authorized read queries or views over domain-owned tables. Do not duplicate write-owned dashboard entities unless measured performance or a concrete need justifies it. Any cached aggregate must document freshness and invalidation.

---

# 8. Logical relationship map

The following Mermaid diagram is a logical ERD overview. Exact physical FK names and `ON DELETE` actions are decided in migrations.

```mermaid
erDiagram
    USERS ||--o{ TASKS : creates
    USERS ||--o{ TASK_ASSIGNMENTS : receives
    TASKS ||--o{ TASK_ASSIGNMENTS : has
    TASK_ASSIGNMENTS ||--o{ SUBMISSIONS : receives
    SUBMISSIONS ||--o{ REVIEWS : has
    USERS ||--o{ REVIEWS : performs
    USERS ||--o{ CONTACT_REQUESTS : requests
    USERS ||--o{ CONTACT_REQUESTS : receives
    USERS ||--o{ CONTACTS : participates
    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : includes
    USERS ||--o{ CONVERSATION_PARTICIPANTS : joins
    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS ||--o{ MESSAGES : sends
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ FILES : owns
    SUBMISSIONS ||--o{ SUBMISSION_FILES : includes
    FILES ||--o{ SUBMISSION_FILES : attached
    MESSAGES ||--o{ MESSAGE_ATTACHMENTS : includes
    FILES ||--o{ MESSAGE_ATTACHMENTS : attached
    FILES ||--o{ FILE_SCAN_ATTEMPTS : scanned
    USERS ||--o{ ACTIVITY_EVENTS : performs
    BACKGROUND_JOBS ||--o{ BACKGROUND_JOB_ATTEMPTS : attempts
```

This diagram is intentionally logical. Some references may be optional, and system-generated activity may not have a user actor. The physical ERD must show exact nullability and relationship behavior.

---

# 9. Lifecycle, deletion and concurrency invariants

The implementation and database must preserve all of the following:

1. Assignment expiry uses trusted server/database time. Expired unaccepted assignments cannot be accepted as if still valid.
2. Assignment state changes use atomic conditional updates or appropriate locking so conflicting concurrent requests cannot both succeed.
3. Submission withdrawal is allowed only before review. Withdrawn submissions cannot later be approved or returned.
4. Review actions are allowed only to an authorized reviewer, including the existing creator/self-assignment exception.
5. A task is complete only when every active assignee has approved work. Stored summary status, if any, must be transactionally consistent.
6. Reopening a completed task creates a new cycle while preserving historical approvals.
7. Task deletion/restoration respects the 7-day window, creator-only restoration, prior assignees/statuses and original due date.
8. Notification lifecycle distinguishes read/unread, current/archive, pinned, Recently Deleted, restored and permanently deleted states. Recently Deleted retention is 30 days.
9. Per-file size and per-user quota checks are concurrency-safe; simultaneous uploads cannot exceed quota due to a read-then-write race.
10. A file remains unavailable while pending, malicious, failed or indeterminate. A clean scan must match the exact file version/checksum.
11. Background job retries are bounded, idempotent and safe after restarts.
12. Cross-module reads do not bypass the owning module's resource authorization rules.
13. Demo sessions cannot access or mutate real-user data.
14. Removing a contact does not erase retained message history.
15. Permanent deletion is an explicit authorized workflow, never an accidental consequence of foreign-key cascades.
16. API errors and logs never disclose secrets, stack traces or sensitive internal details.

---

# 10. API endpoint blueprint

All routes use a versioned prefix such as `/api/v1`. JSON is the default except for file transfer. Require authentication by default; explicitly mark only registration, login, verification, reset and intentionally public/demo bootstrap routes as public.

This is an endpoint inventory, not a claim that every route must be implemented in one coding iteration. Exact request schemas, response schemas, status codes and deletion semantics must be finalized before each endpoint is implemented.

## 10.1 Identity & Accounts

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/account/register` | Create pending/unverified account; rate-limited |
| POST | `/api/v1/account/verify-email` | Consume one-time verification token |
| POST | `/api/v1/sessions` | Login and create secure server-managed session |
| DELETE | `/api/v1/sessions/current` | Logout/revoke current session |
| GET | `/api/v1/account/me` | Read current account/profile summary |
| PATCH | `/api/v1/account/me` | Update permitted profile fields |
| GET | `/api/v1/account/preferences` | Read preferences |
| PATCH | `/api/v1/account/preferences` | Update validated preferences |
| POST | `/api/v1/account/password-reset` | Start reset without revealing whether email exists |
| POST | `/api/v1/account/password-reset/confirm` | Consume reset token and change password |
| POST | `/api/v1/account/email-verification/resend` | Rate-limited verification resend |
| DELETE | `/api/v1/account/me` | Start account closure/deletion workflow respecting retention dependencies |

## 10.2 Tasks & Assignments

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/tasks` | List tasks visible to caller with pagination/filter/sort |
| POST | `/api/v1/tasks` | Create task |
| GET | `/api/v1/tasks/:taskId` | Read task after visibility/authorization check |
| PATCH | `/api/v1/tasks/:taskId` | Creator edits shared task details |
| DELETE | `/api/v1/tasks/:taskId` | Creator soft-deletes task |
| POST | `/api/v1/tasks/:taskId/restore` | Creator restores within recovery window |
| GET | `/api/v1/tasks/:taskId/assignments` | List authorized assignments |
| POST | `/api/v1/tasks/:taskId/assignments` | Creator assigns eligible users |
| GET | `/api/v1/assignments/:assignmentId` | Read assignment if permitted |
| POST | `/api/v1/assignments/:assignmentId/accept` | Assignee accepts before expiry |
| POST | `/api/v1/assignments/:assignmentId/decline` | Assignee declines if state permits |
| PATCH | `/api/v1/assignments/:assignmentId/progress` | Assignee updates allowed progress |
| POST | `/api/v1/assignments/:assignmentId/reassign` | Creator-managed reassignment according to rules |

## 10.3 Submissions & Reviews

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/assignments/:assignmentId/submissions` | List permitted submission history |
| POST | `/api/v1/assignments/:assignmentId/submissions` | Submit work for review |
| POST | `/api/v1/submissions/:submissionId/withdraw` | Withdraw before review |
| GET | `/api/v1/submissions/:submissionId` | Read after resource authorization |
| POST | `/api/v1/submissions/:submissionId/reviews` | Authorized reviewer approves/returns with feedback |
| GET | `/api/v1/submissions/:submissionId/reviews` | Read permitted review history |

## 10.4 Contacts & Messaging

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/contacts` | List accepted contacts |
| GET | `/api/v1/contact-requests` | List incoming/outgoing requests |
| POST | `/api/v1/contact-requests` | Send contact request |
| POST | `/api/v1/contact-requests/:requestId/accept` | Recipient accepts |
| POST | `/api/v1/contact-requests/:requestId/reject` | Recipient rejects |
| DELETE | `/api/v1/contacts/:contactId` | Remove accepted contact without erasing message history |
| GET | `/api/v1/conversations` | List caller-visible conversations |
| POST | `/api/v1/conversations` | Create eligible conversation |
| GET | `/api/v1/conversations/:conversationId/messages` | Paginated message history |
| POST | `/api/v1/conversations/:conversationId/messages` | Send message when participant/relationship rules permit |
| GET | `/api/v1/messages/:messageId` | Read message if authorized |
| DELETE | `/api/v1/messages/:messageId` | Only if a later explicit product rule permits message deletion |

## 10.5 Notifications

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/notifications` | List current/archive notifications with search/filter/sort/pagination |
| GET | `/api/v1/notifications/unread-count` | Read unread badge count |
| POST | `/api/v1/notifications/:notificationId/read` | Mark read |
| POST | `/api/v1/notifications/:notificationId/unread` | Mark unread |
| POST | `/api/v1/notifications/:notificationId/archive` | Archive |
| POST | `/api/v1/notifications/:notificationId/restore` | Restore from archive/Recently Deleted when permitted |
| POST | `/api/v1/notifications/:notificationId/pin` | Pin/unpin according to validated request |
| DELETE | `/api/v1/notifications/:notificationId` | Move to Recently Deleted |
| DELETE | `/api/v1/notifications/:notificationId/permanent` | Permanently delete after lifecycle validation |
| POST | `/api/v1/notifications/bulk-actions` | Apply validated bulk action to caller's notifications |
| GET | `/api/v1/notification-preferences` | Read preferences |
| PATCH | `/api/v1/notification-preferences` | Update preferences |
| PUT | `/api/v1/tasks/:taskId/notification-mute` | Set caller's task mute state |

## 10.6 Files & Documents

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/files/upload-intents` | Authenticate, authorize, validate type/size/quota and create pending upload |
| POST | `/api/v1/files/:fileId/upload-complete` | Confirm transfer and enqueue validation/scan |
| GET | `/api/v1/files/:fileId` | Read permitted metadata and availability/scan state |
| POST | `/api/v1/files/:fileId/download-url` | Issue short-lived signed URL only for authorized clean/available file |
| DELETE | `/api/v1/files/:fileId` | Soft-delete where policy permits and update quota lifecycle |
| POST | `/api/v1/files/:fileId/restore` | Restore only if allowed and quota permits |
| DELETE | `/api/v1/files/:fileId/permanent` | Permanently remove under authorized retention workflow |

## 10.7 Activity, Dashboard and Jobs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/activity` | Read activity caller may see |
| GET | `/api/v1/tasks/:taskId/activity` | Read activity under task visibility rules |
| GET | `/api/v1/dashboard/summary` | Authorized read-only summary |
| GET | `/api/v1/dashboard/reports` | Authorized bounded report query |
| Internal only | Background job handlers | Never expose job execution as a public arbitrary-job endpoint |

---

# 11. Shared API contracts

## 11.1 Success and pagination

- Use resource-oriented JSON with stable field names.
- Use `201 Created` for successful creation when appropriate, `204 No Content` when no body is needed and `200 OK` for ordinary successful reads/updates.
- Apply the accepted pagination strategy: page/offset for ordinary numbered lists; cursor pagination for high-volume/changing feeds such as messages/activity when justified.
- Include consistent items and pagination metadata.
- Never return unbounded collections.

## 11.2 Errors

Follow the established error format:
- stable machine-readable `code`;
- safe human-readable `message`;
- optional field-level validation details;
- request/correlation ID where useful.

Suggested status-code conventions:
- `400`: malformed/invalid input;
- `401`: unauthenticated;
- `403`: forbidden, or use a consistent non-disclosing `404` for resources whose existence should not be revealed;
- `404`: missing resource;
- `409`: state/concurrency conflict;
- `413`: upload too large;
- `415`: unsupported media type;
- `422`: semantically invalid operation if used consistently;
- `429`: rate limit;
- `5xx`: unexpected server failure.

Never expose stack traces, SQL details, internal storage credentials, password/token values or secrets.

## 11.3 Validation

Validate body, path, query, filter/sort allowlists and state transitions at the API boundary. Backend validation is for clear errors and business semantics; database constraints are the final integrity boundary.

---

# 12. Authentication and authorization

- Server-managed sessions in secure, HttpOnly cookies; `Secure` in HTTPS production and appropriate `SameSite` policy.
- CSRF protection and strict origin handling for cookie-authenticated state changes.
- Regenerate sessions on login and relevant privilege changes.
- Revoke sessions on logout, password reset and relevant account lifecycle events.
- Hash passwords using Argon2id via a maintained library.
- Require email verification before normal account use.
- Verification/reset tokens must be single-use, time-limited and stored as hashes/verifiers rather than raw bearer tokens.
- Rate-limit registration, login, verification, reset, message sending and upload-intent routes.
- Deny by default; resource-level authorization on every protected read/write.
- Never trust owner IDs, roles, visibility or permission claims from the browser.
- Apply authorization before issuing file download URLs.
- Keep demo sessions isolated server-side from real user data.
- Do not reveal whether an email exists during password-reset initiation.
- Do not log passwords, session tokens, reset/verification tokens, secrets or signed URLs.

---

# 13. File storage, uploads and malware scanning

## 13.1 Storage design

- PostgreSQL stores file metadata and references.
- Object storage stores file bytes.
- A TaskFlow-owned S3-compatible adapter isolates provider-specific APIs and errors.
- All objects are private by default.
- Use opaque object keys independent of user-supplied filenames.
- Provider credentials remain server-side.
- Use short-lived, narrowly scoped signed URLs only after backend authorization.
- Use backend-mediated transfers where direct signed transfer is unsuitable.

## 13.2 Upload flow

1. Authenticate user and check authorization for the target resource.
2. Validate file type policy, requested size and remaining quota.
3. Create a pending file record and quota reservation if needed.
4. Upload to a private quarantine/pending location.
5. Verify actual object size, checksum and file signature; do not trust browser claims.
6. Enqueue a durable scan job.
7. Keep file unavailable while validation/scanning is pending.
8. Make available only after all checks pass and the matching file version/checksum has a clean scan result.
9. On failure, reject/quarantine and clean up reservations/orphaned objects safely.

## 13.3 Download flow

1. Authenticate the caller.
2. Verify the caller may access the resource and file.
3. Verify the file is not deleted, pending, rejected, quarantined, failed or indeterminate.
4. Verify the clean scan result matches the exact file version/checksum.
5. Issue a short-lived signed URL or stream through the backend.
6. Never expose broad bucket credentials or unrestricted object paths.

## 13.4 Malware scanning

The actual scanner/provider remains unresolved. The adapter should normalize results such as `clean`, `malicious`, `indeterminate` and `temporary_error`.

- A scan outage/timeout/indeterminate result is not clean.
- Retry transient failures a bounded number of times with backoff.
- Malicious results remain rejected/quarantined.
- Scan result must match the exact uploaded object version/checksum.
- Do not bypass scanning to make uploads appear functional.
- If the no-card free runtime cannot support a safe scanner, keep uploads disabled until an appropriate arrangement is selected and tested.

---

# 14. Background jobs

- Use durable database job records for work that cannot be lost on restart.
- Each job has a registered type, versioned minimal payload, status, run-after timestamp, attempt count, lease/lock information and idempotency key.
- Claim jobs atomically; reclaim expired leases safely.
- Use bounded exponential backoff with jitter for transient failures.
- Distinguish transient failures, permanent validation/security failures and terminal exhaustion.
- Mark exhausted jobs terminally failed and retain safe diagnostics.
- Domain modules own business rules; Background Jobs owns execution coordination.
- Recheck business validity at execution time; stale jobs should safely no-op or compensate.
- Do not rely on in-memory-only job state or an always-awake host.
- Do not duplicate notifications or business effects when a job retries.
- Use transactional outbox/job records for side effects that must follow a committed database change.
- Never hold a DB transaction open during network calls, email sending, object transfers or scanning.

---

# 15. Activity history and dashboard/reporting

## Activity history
- Record meaningful durable business events.
- Activity records do not authorize access to the underlying resource.
- Store safe metadata only; do not copy secrets or unnecessary message/file contents.
- Preserve history according to retention rules when a related task/assignment is soft-deleted.
- System-generated events may have no user actor only where explicitly modeled.

## Dashboard/reporting
- Use authorized read-only aggregation over domain-owned tables/views.
- Apply the same visibility and authorization rules as the source records.
- Do not create a second source of truth for task or assignment state.
- If caching/materialized projections are added later, document freshness, invalidation and consistency behavior.

---

# 16. Local development and configuration

## 16.1 Suggested repository layout

Adapt to an existing repository rather than forcing a restructuring without reason.

```text
taskflow/
  apps/
    web/                 # React + TypeScript + Vite
    api/                 # Node.js + Express + TypeScript
  packages/
    contracts/           # Shared API schemas/types; no secret authority
  docs/
    architecture/
    api/
    database/
  prisma/ or db/
    migrations/
    seed/
  tests/
    integration/
    security/
```

## 16.2 Environment configuration

Maintain `.env.example` with placeholders only. Likely settings include:
- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- separate direct/migration database URL if needed
- `SESSION_SECRET`
- `APP_BASE_URL`
- `API_BASE_URL`
- email provider settings after provider selection
- object-storage endpoint/bucket/access credentials (server-side only)
- malware scanner adapter configuration
- allowed frontend origins
- logging level and request/correlation ID settings

Requirements:
- Never commit real `.env` files.
- Validate required variables at startup.
- Fail clearly if required secrets/configuration are missing; do not silently use insecure defaults.
- Separate development, test and production credentials.
- No provider-specific production values are selected in Phase 1.

## 16.3 Local workflow

1. Install supported Node.js/toolchain versions and dependencies.
2. Start a local PostgreSQL database.
3. Apply versioned migrations.
4. Load deterministic development-only seed data.
5. Start the API and frontend independently.
6. Test API contracts and permissions before building dependent UI flows.
7. Keep provider integrations behind adapters and use test doubles/local fixtures when possible.
8. Never use real production secrets or real user data in development seed data.

---

# 17. Database migrations, seed data and test strategy

## 17.1 Migrations

- Every schema change is version-controlled.
- Test migrations against a fresh database and representative existing data.
- Review destructive changes and provide a migration/recovery plan.
- Validate and clean existing data before adding strict constraints.
- Do not make ad hoc production schema edits.
- Seed data is deterministic and development/test-only; never ship default production credentials.

## 17.2 Test layers

1. **Unit tests:** business rules, visibility and status transitions.
2. **Database integration tests:** constraints, transactions, soft deletion, restoration, FKs and migrations against PostgreSQL.
3. **API tests:** authentication, authorization, validation, pagination, error shape and rate limits.
4. **Concurrency tests:** competing assignment acceptance, duplicate contact requests, quota reservations, simultaneous reviews and job claiming.
5. **Security tests:** cross-user ID tampering, demo/real isolation, CSRF/session handling, expired/reused tokens and signed URL authorization.
6. **File tests:** supported/unsupported types, MIME spoofing, oversized files, quota races, clean/malicious/indeterminate scans, checksum mismatch and storage failures.
7. **Lifecycle tests:** task recovery, notification retention, submission withdrawal, review outcomes, contact removal and retained message history.
8. **Recovery tests:** database export/restore and object backup/restore.
9. **End-to-end smoke tests:** registration/verification, login/logout, task assignment, submission/review, notifications and file availability rules.

Tests are planned but have not been executed as part of this specification.

---

# 18. Deployment direction and constraints

Deployment is deliberately deferred. The user requires ₹0 cost, no payment-card signup, a shared public URL for approximately 6–15 users, and the best practical availability within those constraints.

## Proposed candidates, not accepted providers

- Cloudflare Pages for the static frontend.
- Cloudflare Workers as a serverless API/runtime candidate.
- Neon Free PostgreSQL as a database candidate.
- A private S3-compatible object-storage option, still to be verified.
- A no-card email-verification provider, still to be selected.
- A safe, compatible malware-scanning arrangement, still unresolved.

These are candidates only. Current provider signup requirements, free limits, regional availability, runtime compatibility, billing behavior and security capabilities must be checked against official current documentation before accounts are created or production is deployed.

## Trade-offs

- Serverless hosting can reduce traditional backend cold starts but does not guarantee instant responses; databases may scale to zero and providers may have rate limits/incidents.
- A conventional free web service may sleep after inactivity.
- Free plans are not lifetime guarantees and may change limits or terms.
- Persistence is not backup. Database and object storage require independent recoverable copies and tested restore steps.
- The file upload feature cannot be launched safely until malware scanning works in the selected environment.
- No custom domain, paid service, paid upgrade or card-based verification is assumed.
- The user's own computer must not be required to remain powered on for the public deployment to work.

## Verification checklist before deployment

- [ ] Verify each provider signup flow requires no payment-card details.
- [ ] Verify free-plan limits and availability for the intended account/region.
- [ ] Verify no automatic paid upgrade/overage is enabled.
- [ ] Verify runtime compatibility with required libraries and session/database approach.
- [ ] Verify private object storage, signed URLs and object backup/restore.
- [ ] Verify scanner safety, supported types, limits and fail-closed behavior.
- [ ] Verify email verification delivery and restrictions.
- [ ] Verify durable background job execution/retries.
- [ ] Test database and object restore.
- [ ] Test access control with at least two separate accounts.
- [ ] Test public HTTPS from mobile data.
- [ ] Verify the deployment works without the user's laptop being on.

---

# 19. Phase 1 acceptance checklist

| Deliverable | Phase 1 planning status |
|---|---|
| High-level architecture and module boundaries | Documented |
| Core business rules | Documented and referenced |
| Database conventions | Documented |
| Logical entity inventory | Drafted |
| Logical relationship map / ERD | Drafted |
| API endpoint inventory | Drafted |
| Shared API contracts | Documented at blueprint level |
| Authentication and authorization blueprint | Documented |
| Background-job contract | Documented |
| File security and scan-state flows | Documented |
| Local development/configuration blueprint | Documented |
| Migration and test strategy | Documented |
| Deployment provider selection | Deferred by choice |
| Physical SQL schema/migrations | Not implemented |
| Formal OpenAPI document | Not generated |
| Application code | Not implemented |
| Automated tests | Not executed |
| Provider no-card eligibility | Not verified |
| Malware scanner in final free runtime | Unresolved |
| Production backup/restore | Not implemented/tested |

## Phase 1 completion statement

**Phase 1 is complete for architecture and planning purposes.** It provides a sufficiently detailed blueprint to begin Phase 2 implementation planning.

This status does not imply that code, migrations, tests, external provider verification, deployment or production recovery have been completed. The logical ERD and API inventory require physical schema/API definitions during implementation.

---

# 20. Remaining risks and Phase 2 plan

## Open items to resolve when relevant

1. Select and verify a no-card deployment provider after reviewing current official terms.
2. Select an email verification provider.
3. Verify a secure malware-scanning approach that fits the chosen runtime/free limits; keep uploads disabled until solved.
4. Finalize exact physical table columns, unique constraints, partial indexes and FK actions while creating migrations.
5. Finalize request/response schemas and status-code specifics in an OpenAPI document as endpoints are implemented.
6. Define account closure/anonymization and permanent file/task deletion details in the relevant feature implementation.
7. Execute security, concurrency, lifecycle and recovery tests.
8. Prove backup restoration before real users rely on the application.

## Recommended Phase 2 implementation order

1. **Physical database schema and migrations:** turn the logical inventory into reviewed executable PostgreSQL migrations.
2. **Backend foundation:** project setup, TypeScript config, error handling, request validation, logging/correlation IDs, configuration validation and health endpoint.
3. **Identity & Accounts:** registration, email verification, login/logout, sessions, password reset and account authorization.
4. **Tasks & Assignments:** implement state transitions and concurrency-safe expiry/acceptance.
5. **Submissions & Reviews:** implement submit/withdraw/approve/return lifecycle.
6. **Contacts & Messaging:** implement relationship permissions and retained history.
7. **Notifications and Activity History:** transactional event creation and lifecycle rules.
8. **Files & Documents:** implement only after secure storage and malware scanning have a verified path; otherwise leave upload feature disabled.
9. **Background Jobs:** durable retries, leases, idempotency and terminal failure handling.
10. **Dashboard/Reporting:** authorized read-only aggregation.
11. **Frontend integration:** build UI flows against tested API contracts.
12. **End-to-end/security/recovery tests:** validate the full application before deployment.
13. **Deployment:** revisit no-card provider selection and production readiness.

Do not code all modules simultaneously. Each stage should include migration review, unit/integration/API tests and an update to this specification when decisions change.

---

# 21. Decision history

This consolidated document preserves the decision history from the prior versions:
- ADR-001: modular monolith.
- MD-001 through MD-040: module boundaries, API conventions, sessions, authorization, file policies, object-storage abstraction, free/no-card deployment proposals, UUID IDs, soft deletion, explicit relationship behavior, timezone-aware timestamps, relational modeling and transaction/constraint-based consistency.

The latest full decision log and prior explanatory notes are retained in the source material used to build this consolidated version. This Version 42 document is intended as the main human-readable Phase 1 reference. If the detailed historical notes are needed for audit, keep the earlier versioned decision-log file alongside this consolidated document.

**End of Phase 1 specification.**
