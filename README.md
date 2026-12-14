# Smart Roster Management System

**Live Application:** https://smart-roster-management-r0et.onrender.com  
*Note: Hosted on Render's free tier — if the server has spun down from inactivity, the initial load may take 30–60 seconds.*

> **Automated monthly workforce scheduling, real-time constraint validation, and 1-click backup resolution for D2C customer experience & operations teams.**

[![Node.js](https://img.shields.io/badge/Node.js-ESM-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-API-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)

---

## Why This Exists

Managing monthly rosters for a D2C operations agency isn't just filling a calendar—it's solving a multi-constraint resource problem:
- **80% of brands** rely on a **single dedicated associate** across all processes (`CS`, `ACC`, `Retention`, `NDR`). One unplanned leave or weekly off can leave an entire client uncovered.
- **20% of brands** have **multi-employee teams**—some split by process with mixed operating calendars (e.g., `CS` runs 365 days while `ACC`/`NDR` are closed Sundays & holidays), and others sharing a process that requires staggered weekly offs.
- **Multi-brand associates** create hidden ripple effects where a single unavailability impacts multiple client accounts simultaneously.

This system replaces fragile spreadsheets with a **deterministic scheduling engine**, **live conflict validator**, and **ranked backup recommender**.

---

## Key Capabilities

| Capability | What It Does |
| :--- | :--- |
| **Deterministic Scheduler** | Generates monthly rosters (`YYYY-MM`) using Monday–Sunday ISO weeks, locking approved leaves/comp-offs first, applying applicable public holidays, and allocating weekly offs with **Hard Constraints > Soft Preferences**. |
| **Real-Time Conflict Engine** | Validates every `(date, brand, process)` slot on generation, cell edits, or rule changes—separating blocking **Hard Conflicts** from informational **Soft Warnings**. |
| **1-Click Backup Recommender** | Ranks eligible associates by **Same Pod (+40)**, **Skill Match (+30)**, **Safe Spare Capacity (+20)**, and **Float Load (+15)**, penalizing candidates whose own primary brand would break (`-50`). |
| **5 Stakeholder Views** | Switch seamlessly between **Company-wide**, **Pod-wise**, **Brand-wise**, **Process-wise**, and **Employee-wise** views. |
| **Post-Generation Simulator** | Test urgent leaves/comp-offs with quick-fill presets to inspect **Before vs. After** coverage diffs and resolve gaps in 1 click. |
| **Full UI Configuration** | Add, edit, or remove Employees, Pods, Brands, Process Rules, Resource Assignments, Leaves, and Public Holidays directly in the browser. |
| **CSV Export & Demo Reset** | Download clean monthly CSV rosters or reset the dataset to its seeded state at any time. |

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind UI<br/>(5 Views, Simulator, Conflict Drawer, Config)"] -->|"REST JSON /api/*"| API["Express API<br/>(server/routes/api.js)"]
    API --> Engine["Deterministic Scheduler & Validator<br/>(server/engine/scheduler.js)"]
    API --> Store["Atomic JSON Store<br/>(server/data/db.json)"]
    Seed["Realistic D2C Seed<br/>(34 Staff • 20 Brands • 4 Pods)"] -->|"Auto-seed on boot / reset"| Store
```

### Project Structure

```text
├── package.json              # Root scripts (install:all, dev, build, start, test:engine)
├── .env.example              # Environment template (PORT=5000, NODE_ENV=development)
├── server/
│   ├── index.js              # Express app, CORS, auto-seeding, production static serving
│   ├── db.js                 # Atomic JSON file persistence + reset helper
│   ├── seed.js               # 34 employees, 20 brands (80/20 split), 4 pods, holidays, leaves
│   ├── test-engine.js        # Automated engine verification smoke test
│   ├── engine/scheduler.js   # Pure-JS roster generator, validator, and backup scorer
│   └── routes/api.js         # REST endpoints for CRUD, roster ops, simulation, CSV export
└── client/
    └── src/
        ├── App.jsx           # Main layout, month picker, KPI strip, navigation
        ├── api.js            # Fetch client wrapper
        └── components/
            ├── RosterGrid.jsx      # 5 stakeholder views + click-to-edit cell modal
            ├── ConflictDrawer.jsx  # Hard/Soft conflict filter + 1-click backup resolution
            ├── ChangeSimulator.jsx # Post-generation leave/comp-off impact analyzer
            └── ConfigManager.jsx   # Full CRUD for all entities & operating rules
```

---

## Quick Start

### Prerequisites
- **Node.js** `v18+` and **npm**

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Run Locally (Development)
Starts the Express API (`http://localhost:5000`) and Vite dev server (`http://localhost:5173`) concurrently:
```bash
npm run dev
```

### 3. Run Engine Smoke Test
Verifies seed invariants, monthly generation, conflict detection, `MULTI_BRAND_RIPPLE`, and backup resolution:
```bash
npm run test:engine
```

### 4. Production Build & Start
Builds `client/dist` and serves both API and frontend from a single Express server:
```bash
npm run build
npm start
```

---

## Conflict Classification

| Severity | Code | Meaning |
| :--- | :--- | :--- |
| **HARD** | `NO_COVERAGE` | Brand + process requires coverage on a date, but `0` assigned/backup staff are working. |
| **HARD** | `UNDERSTAFFED` | Working headcount is `> 0` but below `minStaffRequired`. |
| **HARD** | `MULTI_BRAND_RIPPLE` | One employee's unavailability simultaneously breaks coverage across `2+` brands. |
| **HARD** | `OVERLOAD_OR_CONFLICT` | Employee is marked working/backup on an approved `PLANNED_LEAVE` or `COMP_OFF`. |
| **SOFT** | `PREFERENCE_VIOLATED` | Weekly off was moved away from `preferredOffDay` to protect mandatory client coverage. |
| **SOFT** | `CONSECUTIVE_DAYS_EXCEEDED` | Employee is scheduled for `7+` consecutive working days without an off. |
| **SOFT** | `SINGLE_POINT_OF_FAILURE` | Single-resource brand operating on a weekend/holiday has no standby backup configured. |

---

## Documented Assumptions

1. **Weekly Off Policy:** Every active associate is entitled to `1` weekly off per Monday–Sunday calendar week. Statutory weekly offs are honored even on `365_DAYS` single-resource brands—the validator explicitly flags the resulting `NO_COVERAGE` gap for Pod Lead backup assignment rather than silently scheduling 30 straight working days.
2. **Public Holidays:** If *all* of an employee's assigned brand-processes are closed on a public holiday, they are marked `PUBLIC_HOLIDAY`. If at least one assigned process operates (`365_DAYS`), they remain `WORKING` and are tagged as Comp-Off eligible.
3. **Saturday Operations:** In D2C operations, Saturday is a standard working day for `NO_SUNDAYS_AND_HOLIDAYS` brands; only Sundays and public holidays are closed.

---

## How We Think (Engineering & Design Decisions)

### 1. How employees, brands, processes, pods, and relationships are modeled
- **Pods (`pods`)**: Operational units (`id`, `name`, `podLeadId`) grouping related D2C brands and associates.
- **Processes (`processes`)**: Standardized D2C workflows (`CS`, `ACC`, `Retention`, `NDR`), extensible via configuration.
- **Employees (`employees`)**: Associates (`id`, `name`, `podId`, `role`, `skills[]`, `weeklyOffCount`, `preferredOffDay`, `isActive`). Pod Leads and unencumbered associates act as float capacity.
- **Brands (`brands`)**: D2C clients (`id`, `name`, `podId`, `defaultOperatingRule`, `processes[]`), where each process entry can override the brand's operating rule and specify `minStaffWeekday`, `minStaffWeekend`, and `minStaffHoliday`.
- **Assignments (`assignments`)**: Explicit many-to-many join records (`employeeId`, `brandId`, `processCodes[]`, `isPrimary`), supporting single-resource brands (80%), multi-employee shared/split-process brands (20%), and multi-brand associates.

### 2. How the roster is generated and validated against constraints
Generation runs in 3 deterministic phases:
1. **Hard Locks**: Approved `PLANNED_LEAVE` and `COMP_OFF` dates are locked first.
2. **Holiday Expansion**: Public holidays are evaluated per employee against their assigned brand-process calendars.
3. **Smart Weekly-Off Allocation**: Each Monday–Sunday week is scored lexicographically per candidate day: zero coverage gaps caused (`-10000` per gap) > zero-impact days where all assigned processes are closed (`+1000`) > `preferredOffDay` (`+100`) > Sunday fairness rotation (`+20`).

Validation (`validateRoster`) runs after generation and after every cell or rule edit, computing a daily `coverageSummary` (`required` vs. `actual`) across every `(date, brand, process)` and emitting categorized `HARD` and `SOFT` conflicts.

### 3. How single-resource brands vs. multi-employee brands are handled differently
- **Single-resource brands (80%)**: On `NO_SUNDAYS_AND_HOLIDAYS` brands, the scheduler places weekly offs on Sundays (zero-impact). On `365_DAYS` single-resource brands, no zero-impact day exists; the scheduler honors the employee's weekly off and the validator flags `NO_COVERAGE` on that day so a Pod backup is explicitly assigned.
- **Multi-employee brands (20%)**: When teammates share a process (e.g., 2–3 associates on `CS`), the scheduler staggers their weekly offs across different days so `workingCount >= minStaffRequired` is preserved without external backups. When teammates own different processes with mixed calendars (e.g., `CS` = `365_DAYS`, `ACC`/`NDR` = `NO_SUNDAYS_AND_HOLIDAYS`), each associate's off-day scoring is driven strictly by their own assigned process calendars.

### 4. What happens when a single-resource employee is unavailable on a required working day
When a single-resource employee has a `PLANNED_LEAVE`, `COMP_OFF`, or `WEEKLY_OFF` on an operating day, `validateRoster` immediately emits a `HARD` conflict (`NO_COVERAGE`, or `MULTI_BRAND_RIPPLE` if they cover 2+ brands). The **Conflict Drawer** and **Change Simulator** invoke `recommendBackups()`, which ranks eligible associates by **Same Pod (+40)**, **Matching Process Skill (+30)**, **Spare Capacity / Safe to Cover (+20)**, and **Lowest Brand Load (+15)**, penalizing (`-50`) anyone whose own primary brand would break. A single click assigns `BACKUP_COVER` and clears the conflict.

### 5. How conflicting requirements or insufficient staffing are handled
Constraints are strictly tiered:
- **Hard Constraints (Red / Blocking)**: `NO_COVERAGE`, `UNDERSTAFFED`, `MULTI_BRAND_RIPPLE`, and `OVERLOAD_OR_CONFLICT`. These block a clean publish and require a backup assignment or a rule/leave adjustment.
- **Soft Constraints (Amber / Informational)**: `PREFERENCE_VIOLATED`, `CONSECUTIVE_DAYS_EXCEEDED`, and `SINGLE_POINT_OF_FAILURE`. Soft warnings inform Pod Leads without blocking roster publication.

### 6. Which parts are automated vs. left under human control, and why
- **Automated**: Calendar expansion, holiday applicability, zero-impact/staggered weekly-off allocation, multi-brand ripple detection, and ranked backup scoring. These are deterministic, high-volume calculations where manual planning is error-prone.
- **Human Control**: Approving leaves, overriding individual cells, choosing *which* recommended backup to assign, and editing client SLAs/operating rules. Backup selection involves human context (burnout, client rapport, ad-hoc training) that shouldn't be silently auto-committed without Pod Lead sign-off.

### 7. What changes if the company doubled its team and brand count
At ~70 employees and ~40 brands (~2,100 cells/month), the pure-JS scheduler still runs in `<15ms` in memory. For production scale, three upgrades would follow:
1. **Storage**: Migrate `db.json` to PostgreSQL (or SQLite/Turso) with indexed `(year_month, employee_id)` tables and optimistic locking for concurrent Pod Lead edits.
2. **UI Virtualization & Bulk Actions**: Default the Company-wide grid to Pod-scoped pagination/virtualized rows and add bulk-resolve ("Auto-assign top safe backups for all 365-day gaps").
3. **Role-Based Access**: Scope write permissions so Pod Leads edit their own pod while Ops Heads manage cross-pod floaters.

### 8. What would be improved first with one additional week
1. **Auto-Fill Safe Backups**: A 1-click "Auto-Resolve Safe Gaps" action that assigns zero-impact Pod floaters to `365_DAYS` weekly-off gaps while leaving cross-pod/ambiguous gaps for manual review.
2. **Comp-Off Ledger**: Automatically accrue comp-off credits whenever an associate works a public holiday, with expiry tracking.
3. **Publish Workflow & Audit Log**: Draft vs. Published roster states with Slack/email notifications when a published shift changes.
