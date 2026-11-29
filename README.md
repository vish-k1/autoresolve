<div align="center">

# AutoResolve

**A student complaint management system for colleges.**
Students raise complaints. AutoResolve routes each one to the right teacher, HOD or principal, tracks deadlines, and keeps the student updated until it's resolved.

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

<img src="docs/screenshots/16-hod-dashboard.png" alt="HOD dashboard" width="900">

</div>

---

## Contents

- [Features](#features)
- [How a complaint flows](#how-a-complaint-flows)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
  - [Option A: run locally](#option-a-run-locally)
  - [Option B: Docker](#option-b-docker)
  - [Demo accounts](#demo-accounts)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [Running the tests](#running-the-tests)
- [Screenshots](#screenshots)

---

## Features

| Role | What they can do |
|---|---|
| **Student** | Register and sign in · raise a complaint with a category, privacy level (public, confidential or anonymous) and file evidence · follow its status on a timeline · request a review if they are not satisfied with the resolution |
| **Class Teacher** | See complaints assigned to them and complaints from the divisions they look after · update status, with an optional message that the student can see · leave internal notes for other staff |
| **HOD** | See every complaint in the department, except complaints about the HOD · reassign complaints · approve or reject review requests · assign teachers to divisions · edit routing rules · manage users · view analytics and teacher workload |
| **Principal** | Everything the HOD can do, plus complaints about the HOD and an **Escalated** queue |

**Highlights**

- **Automatic routing.** Each category goes to the class teacher of the student's division or to the HOD. Complaints about a teacher go to the HOD, and complaints about the HOD go to the Principal.
- **Deadlines and overdue tracking.** Every category has an escalation window, and overdue complaints are flagged everywhere they appear.
- **Privacy.** In anonymous complaints the student's name is hidden from all staff. Internal notes are never shown to students.
- **Status rules.** Each role can only move a complaint along certain paths (for example *In Progress → Resolved*). The backend enforces these rules.
- **Analytics.** Monthly submitted vs resolved, resolution rate, average time to resolve per category, and per-teacher performance.
- **Responsive UI.** It works on desktop and mobile.

---

## How a complaint flows

```mermaid
flowchart LR
    A([Student submits]) --> R{Routing}
    R -->|about a teacher| HOD[HOD]
    R -->|about the HOD| P[Principal]
    R -->|by category| CT[Class teacher of<br/>student's division]
    R -->|by category, or no<br/>class teacher set| HOD

    subgraph Status
      direction LR
      S1[Submitted] --> S2[Assigned] --> S3[In Progress] --> S4[Under Review] --> S5[Resolved] --> S6[Closed]
      S3 --> S5
      S5 -. student requests review .-> S7[Review Requested]
      S7 -. approved .-> S3
      S7 -. rejected .-> S5
      S2 & S3 & S4 -. HOD / Principal .-> S8[Escalated]
    end
```

Default routing rules. The HOD or Principal can change these from the **Routing rules** page.

| Category | Sent to | HOD approval | Escalation window |
|---|---|---|---|
| Teacher Related | HOD | Required | 3 days |
| Classroom | Class teacher | — | 7 days |
| Cleaning & Housekeeping | Class teacher | — | 7 days |
| Computer Lab & Equipment | Class teacher | — | 5 days |
| Lift & Infrastructure | Class teacher | — | 3 days |
| Timetable & Academic | HOD | Required | 5 days |
| Facilities & Maintenance | Class teacher | — | 7 days |
| Other | Class teacher | — | 7 days |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide icons, react-hot-toast |
| Backend | FastAPI, SQLAlchemy 2, Pydantic 2, JWT auth (python-jose), passlib |
| Database | SQLite for local development, MySQL 8 with Docker |
| Testing | pytest, Playwright |

---

## Getting started

### Prerequisites

- **Python 3.11 or 3.12.** The pinned FastAPI/Pydantic versions do not support 3.13+ yet.
- **Node.js 18+** and npm
- Git
- *(Option B only)* Docker and Docker Compose

```bash
git clone https://github.com/vish-k1/autoresolve.git
cd autoresolve
```

### Option A: run locally

**1. Backend** (FastAPI on http://localhost:8000)

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env               # Windows: copy .env.example .env
# then edit .env and set SECRET_KEY to a long random string

python init_db.py                  # creates tables, staff accounts, divisions and routing rules
python seed_demo.py                # optional: realistic demo students and complaints

uvicorn app.main:app --reload --port 8000
```

Interactive API docs are at **http://localhost:8000/docs**.

**2. Frontend** (Vite on http://localhost:5173). Run this in a second terminal.

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** and sign in with one of the [demo accounts](#demo-accounts).

> The frontend calls `http://localhost:8000/api` by default. To point it somewhere else, create `frontend/.env.local` containing `VITE_API_URL=http://your-host:8000/api`.

### Option B: Docker

This runs MySQL, the backend and the frontend together:

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend and API docs: http://localhost:8000/docs

The database tables and staff accounts are created automatically on first start. To add the demo complaints too:

```bash
docker compose exec backend python seed_demo.py
```

### Demo accounts

| Role | Email | Password | Created by |
|---|---|---|---|
| HOD | `hod@college.edu` | `hod123` | `init_db.py` |
| Principal | `principal@college.edu` | `principal123` | `init_db.py` |
| Class Teacher (Year 1 A) | `teacher1@college.edu` | `teacher123` | `init_db.py` |
| Class Teacher (Year 1 B) | `teacher2@college.edu` | `teacher123` | `init_db.py` |
| Class Teacher (Year 2 A / 2 B) | `teacher3@college.edu` / `teacher4@college.edu` | `teacher123` | `init_db.py` |
| Student (Year 1 A) | `student1@college.edu` | `student123` | `seed_demo.py` |

In development mode the login page also has one-click buttons that fill these in. Students can also register themselves from the login page.

> **These are demo credentials.** Change them, and set a real `SECRET_KEY`, before using this anywhere public.

---

## Configuration

Backend settings are read from `backend/.env`. See `backend/.env.example`.

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./autoresolve.db` | Any SQLAlchemy URL, e.g. `mysql+pymysql://user:pass@host:3306/autoresolve` |
| `SECRET_KEY` | *(placeholder)* | Signs login tokens. **Set this to a long random value.** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `10080` (7 days) | How long a login lasts |
| `UPLOAD_DIR` | `uploads` | Where evidence files are stored |
| `MAX_FILE_SIZE` | `10485760` (10 MB) | Maximum size per evidence file |
| `ALLOWED_EXTENSIONS_STR` | `pdf,png,jpg,jpeg,doc,docx` | Allowed evidence file types |
| `CORS_ORIGINS` | `["http://localhost:5173", ...]` | Frontend origins allowed to call the API (JSON list) |

Frontend: `VITE_API_URL` (default `http://localhost:8000/api`).

---

## Project structure

```
autoresolve/
├── backend/
│   ├── app/
│   │   ├── api/routes.py        # REST endpoints (/api/...)
│   │   ├── core/                # settings, database session, JWT & password hashing
│   │   ├── models/              # SQLAlchemy models (User, Complaint, StatusUpdate, ...)
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/            # business logic: routing, status rules, stats
│   │   └── main.py              # FastAPI app, CORS, public auth routes
│   ├── tests/                   # API and end-to-end tests
│   ├── init_db.py               # create tables + default staff, divisions, routing
│   ├── seed_demo.py             # realistic demo data
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/          # Layout, ComplaintList, ComplaintTable, ui/ (Button, Card, Modal, ...)
│   │   ├── pages/               # Dashboard, NewComplaint, ComplaintDetail, Analytics, ...
│   │   ├── contexts/            # AuthContext
│   │   ├── lib/                 # API client and helpers
│   │   ├── types/               # shared TypeScript types
│   │   └── index.css            # design tokens and component styles
│   └── tailwind.config.js
├── docs/screenshots/            # screenshots used in this README
└── docker-compose.yml
```

### Data model

```mermaid
erDiagram
    USER ||--o{ COMPLAINT : "raises"
    USER ||--o{ COMPLAINT : "is assigned"
    USER ||--o{ DIVISION_ASSIGNMENT : "teaches"
    COMPLAINT ||--o{ STATUS_UPDATE : "has"
    COMPLAINT ||--o{ INTERNAL_NOTE : "has"
    COMPLAINT ||--o{ EVIDENCE : "has"
    COMPLAINT ||--o{ REASSIGNMENT : "has"
    COMPLAINT ||--o{ REVIEW_REQUEST : "has"
    CATEGORY_ROUTING ||--o{ COMPLAINT : "routes"

    USER {
        int id
        string email
        string full_name
        enum role
        enum academic_year
        enum division
        bool is_active
    }
    COMPLAINT {
        int id
        string tracking_id
        string title
        text description
        enum category
        enum visibility
        enum status
        datetime deadline
    }
    STATUS_UPDATE {
        int id
        enum old_status
        enum new_status
        text message
        bool is_visible_to_student
    }
    DIVISION_ASSIGNMENT {
        int id
        enum academic_year
        enum division
        bool is_active
    }
    CATEGORY_ROUTING {
        enum category
        enum default_assignee_role
        bool requires_hod_approval
        int escalation_days
    }
```

---

## API overview

All endpoints are under `/api`. Full interactive docs are at `/docs` while the backend is running.

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/auth/register` | public | Student self-registration |
| POST | `/auth/login` | public | Log in with `{email, password}` and get a JWT |
| GET | `/auth/me` | any | Current user |
| GET / POST | `/complaints` | any / student | List (role-filtered, paginated, searchable) / create with evidence |
| GET | `/complaints/{id}` | any | Complaint with timeline, notes, evidence |
| POST | `/complaints/{id}/status` | staff | Change status (validated per role) |
| POST | `/complaints/{id}/notes` | staff | Add an internal note |
| POST | `/complaints/{id}/reassign` | HOD, Principal | Reassign to another teacher |
| POST | `/complaints/{id}/review` | student | Request a review |
| PUT | `/complaints/{id}/reviews/{rid}` | staff | Approve or reject a review request |
| GET / POST / DELETE | `/divisions` | HOD, Principal | Teacher ↔ division assignments |
| GET / PUT | `/routing` | HOD, Principal | Category routing rules |
| GET / POST / PUT | `/users` | HOD, Principal | Manage users |
| GET | `/stats/dashboard` · `/stats/teacher-workload` · `/stats/analytics` | role-based | Dashboard numbers and analytics |

---

## Running the tests

The tests call a running backend on port 8000, so start it first (see above).

```bash
cd backend
pip install pytest-playwright && playwright install chromium   # one time
pytest tests/test_api.py tests/test_api_working.py              # API tests
pytest tests/test_e2e.py                                         # browser tests (also needs the frontend on :5173)
```

Frontend type-check and production build:

```bash
cd frontend
npm run build
```

---

## Screenshots

All screenshots below were taken from a fresh install with `seed_demo.py` data. The full-size images are in [`docs/screenshots`](docs/screenshots).

### 1. Authentication

| Fig. 1: Sign in | Fig. 2: Student registration |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) | ![Register](docs/screenshots/02-register.png) |

**Fig. 3: Form validation on sign in**
![Login validation](docs/screenshots/03-login-validation.png)

### 2. Student

**Fig. 4: Student dashboard**
![Student dashboard](docs/screenshots/04-student-dashboard.png)

**Fig. 5: Raising a new complaint**
![New complaint](docs/screenshots/05-new-complaint.png)

| Fig. 6: Validation errors | Fig. 7: Filled-in complaint (anonymous) |
|---|---|
| ![Validation](docs/screenshots/06-new-complaint-validation.png) | ![Filled](docs/screenshots/07-new-complaint-filled.png) |

**Fig. 8: Complaint about a teacher, routed straight to the HOD**
![Against teacher](docs/screenshots/08-new-complaint-against-teacher.png)

**Fig. 9: My complaints, with search and filters**
![My complaints](docs/screenshots/09-student-my-complaints.png)

| Fig. 10: Complaint detail and timeline (student view) | Fig. 11: Requesting a review of a closed complaint |
|---|---|
| ![Student detail](docs/screenshots/10-student-complaint-detail.png) | ![Request review](docs/screenshots/11-student-request-review.png) |

### 3. Class Teacher

**Fig. 12: Teacher dashboard**
![Teacher dashboard](docs/screenshots/12-teacher-dashboard.png)

| Fig. 13: Complaints assigned to me | Fig. 14: Complaints from my divisions |
|---|---|
| ![Assigned](docs/screenshots/13-teacher-assigned.png) | ![Division](docs/screenshots/14-teacher-division.png) |

**Fig. 15: Updating status with a message for the student, plus internal notes**
![Update status](docs/screenshots/15-teacher-update-status.png)

### 4. HOD

**Fig. 16: HOD dashboard**
![HOD dashboard](docs/screenshots/16-hod-dashboard.png)

**Fig. 17: All complaints**
![All complaints](docs/screenshots/17-hod-all-complaints.png)

**Fig. 18: Filtering by status**
![Filtered](docs/screenshots/18-hod-filtered.png)

| Fig. 19: Full complaint history (staff view) | Fig. 20: Reassigning to another teacher |
|---|---|
| ![HOD detail](docs/screenshots/19-hod-complaint-detail.png) | ![Reassign](docs/screenshots/20-hod-reassign.png) |

**Fig. 21: Deciding on a student's review request**
![Review decision](docs/screenshots/21-hod-review-decision.png)

**Fig. 22: Analytics**
![Analytics](docs/screenshots/22-analytics.png)

| Fig. 23: Teacher workload (table) | Fig. 24: Teacher workload (cards) |
|---|---|
| ![Workload](docs/screenshots/23-workload.png) | ![Workload cards](docs/screenshots/24-workload-cards.png) |

| Fig. 25: Division assignment | Fig. 26: Assigning a class teacher |
|---|---|
| ![Divisions](docs/screenshots/25-divisions.png) | ![Assign division](docs/screenshots/26-assign-division.png) |

| Fig. 27: Routing rules | Fig. 28: Editing a routing rule |
|---|---|
| ![Routing](docs/screenshots/27-routing.png) | ![Routing edit](docs/screenshots/28-routing-edit.png) |

**Fig. 29: User management**
![Users](docs/screenshots/29-users.png)

| Fig. 30: Adding a user | Fig. 31: Deactivation confirmation | Fig. 32: User menu |
|---|---|---|
| ![Add user](docs/screenshots/30-add-user.png) | ![Deactivate](docs/screenshots/31-deactivate-confirm.png) | ![User menu](docs/screenshots/32-user-menu.png) |

### 5. Principal

| Fig. 33: Principal dashboard | Fig. 34: Escalated complaints |
|---|---|
| ![Principal dashboard](docs/screenshots/33-principal-dashboard.png) | ![Escalated](docs/screenshots/34-principal-escalated.png) |

### 6. Mobile

| Fig. 35: Sign in | Fig. 36: Dashboard | Fig. 37: Navigation | Fig. 38: Complaint detail |
|---|---|---|---|
| <img src="docs/screenshots/35-mobile-login.png" width="200"> | <img src="docs/screenshots/36-mobile-dashboard.png" width="200"> | <img src="docs/screenshots/37-mobile-menu.png" width="200"> | <img src="docs/screenshots/38-mobile-complaint-detail.png" width="200"> |
