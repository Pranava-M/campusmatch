# CampusMatch

Campus hiring decision support for HR teams. An HR lead types the hire as a sentence:

> We need **10 Frontend Developers** within **40 km** of **Coimbatore** at **6.5 LPA**.

CampusMatch ranks every college in that area with an explainable score out of 100, shows them on a map, suggests
which campuses to visit to fill the openings, and tracks each campus from first contact to campus drive.

The key idea: a college's overall placement number mixes every branch. A frontend role cares about CSE and IT,
partly about ECE, and not at all about Civil. So each job role has **branch weights**, and placement and packages
are measured only for the branches that fit the role.

![Search results](docs/screenshots/search.png)

## Real data

CampusMatch ships with **110 real engineering colleges in 25 states and union territories**: the whole NIRF 2025
Engineering top 100 plus colleges ranked up to 200 in Coimbatore, Chennai, Bengaluru and Hyderabad. HR can search
from any of **1,139 Indian cities and towns**. Placement figures come from each college's own **NIRF 2025** filing: graduates, students placed and median salary for three batches. Every figure
links back to the government PDF it came from. NIRF publishes college-wide figures, not branch-wise ones, so the app
estimates the matching share for each role and says so on screen. See [docs/DATASET.md](docs/DATASET.md) for sources
and caveats. A fictional branch-wise dataset is included for demos (`campusmatch.dataset: demo`).

On first start the backend also downloads AICTE's public list of approved institutes for 2025-26: **about 13,000
campuses across all 35 states and union territories**, with the programmes each one runs. These appear on the map,
in the explorer and under "more campuses in range" so HR can see every option nearby. They have no published
placement figures, so they are listed but never scored or ranked. An admin can fetch the list again from the
Campus data page.

## Accounts and verification

New accounts confirm their email with a 6-digit code before they can use the app. After that, HR users verify
that they work at the company they named (Settings, then HR verification):

- If the work email is on the company website's domain (`neha@acme.com` and `acme.com`), they are verified at once.
- A personal address (Gmail, Outlook, Yahoo and so on) or a different domain goes to an admin, who sees the
  request on the Campus data page with the person's LinkedIn and title, and approves or declines it.

The demo accounts are already verified.

### Sending real emails

With no mail server configured, no email is sent and the code is shown on the verification screen, so the
project runs on a laptop. To send real emails, set these before starting the backend (Gmail needs an
[app password](https://support.google.com/accounts/answer/185833); Amazon SES or Brevo work the same way):

```powershell
$env:SPRING_MAIL_HOST = "smtp.gmail.com"
$env:SPRING_MAIL_PORT = "587"
$env:SPRING_MAIL_USERNAME = "you@gmail.com"
$env:SPRING_MAIL_PASSWORD = "your-16-letter-app-password"
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH = "true"
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE = "true"
$env:CAMPUSMATCH_MAIL_FROM = "CampusMatch <you@gmail.com>"
# In production, never show codes on screen:
$env:CAMPUSMATCH_MAIL_SHOW_CODES_WITHOUT_SERVER = "false"
```

## Features

- **Sign in and accounts** for HR users, with JWT authentication and an admin role (Spring Security)
- **Sentence-style search** by role, openings, city, radius and offered package
- **Role to branch matching**: 34 roles across software, data, business, electronics and core engineering, each with
  weights across 12 branches (CSE, IT, AI&DS, AI&ML, CSBS, ECE, EEE, MECH, CIVIL, CHEM, BIOTECH, AERO)
- **Explainable 5-part score** with one sentence per part, so HR can defend the shortlist
- **"Where your offer lands" curve**: what share of students in the matching branches were paid less than your offer,
  with a slider that re-scores the campus as you change the offer
- **Suggested offer** that would beat 60% of packages at that campus
- **Hiring plan**: the fewest campuses to visit to fill all openings, and the shortfall if they can't
- **Map and 3D view** of campuses coloured by match
- **Compare** two or three campuses side by side, with the best value in each row marked
- **Hiring report**: a one-page A4 report with the plan, the ranking and the NIRF sources, saved as PDF from the browser
- **College page** with branch-wise results and a 3-year placement and package trend
- **Shortlist pipeline**: Shortlisted, Contacted, Drive scheduled, Hired, Dropped, with notes, drive dates and CSV export
- **Admin CSV import** for colleges and branch results, with row-level error reporting
- **Flyway** database migrations, REST API documented with **Swagger UI**, **Docker Compose** with PostgreSQL,
  **GitHub Actions** CI, backend tests (JUnit, MockMvc) and frontend tests (Vitest, Testing Library)

| Compare campuses | Hiring report |
|---|---|
| ![Compare page](docs/screenshots/compare.png) | ![Hiring report](docs/screenshots/report.png) |
| **College breakdown** | **Shortlist** |
| ![College page](docs/screenshots/college.png) | ![Shortlist](docs/screenshots/shortlist.png) |

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Java 17, Spring Boot 3.5, Spring Web, Spring Data JPA (Hibernate), Spring Security with OAuth2 resource server (JWT), Bean Validation |
| Database | H2 file database for development, PostgreSQL 16 with Docker, schema managed by Flyway |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Motion, Three.js (React Three Fiber), Leaflet maps, Recharts |
| Tooling | Maven, JUnit 5, AssertJ, MockMvc, Vitest, Testing Library, springdoc OpenAPI, Docker, GitHub Actions |

## Where everything is

| What | Where |
|---|---|
| Dataset (real colleges) | `backend/src/main/resources/data/real/` (`colleges.csv`, `branch_stats.csv`, `cities.csv`), built by `tools/build_nirf_dataset.py` |
| Job roles and branch weights | `backend/src/main/resources/data/roles.csv` |
| Database (H2 file) | `backend/data/campusmatch.mv.db`, created on first run. Tables come from `backend/src/main/resources/db/migration/` (Flyway); the CSV data is loaded or refreshed on every start. Browse it at http://localhost:8080/h2-console with JDBC URL `jdbc:h2:file:./data/campusmatch`, user `sa`, empty password |
| Backend (Spring Boot) | `backend/src/main/java/com/campusmatch/`, runs on http://localhost:8080 |
| Frontend (React) | `frontend/src/`, runs on http://localhost:5173 |
| API docs | http://localhost:8080/swagger-ui.html |

## Open it in VS Code

1. Install [Git](https://git-scm.com), [JDK 17+](https://adoptium.net) (tick "Set JAVA_HOME") and
   [Node.js 20+](https://nodejs.org).
2. In VS Code: **Ctrl+Shift+P**, then **Git: Clone**, paste `https://github.com/Pranava-M/campusmatch`, and pick a folder.
3. Install the recommended extensions when VS Code asks (Java and Spring Boot packs).
4. **Terminal > Run Task > Frontend: install** once, then **Ctrl+Shift+B** (**Run everything**) starts the backend and the
   frontend. On Windows the backend launcher (`backend/run.ps1`) finds a JDK 17-25 by itself, or downloads a portable
   Java 21 the first time.
5. To get the latest changes, click **Sync Changes** in the Source Control panel.

## Run it locally

You need **JDK 17 or newer** and **Node.js 20+**. Maven is not needed: the `mvnw` wrapper downloads it.

**1. Backend** (port 8080)

```bash
cd backend
./mvnw spring-boot:run        # Windows: .\mvnw.cmd spring-boot:run
```

The first start creates `backend/data/` and loads the demo dataset. Swagger UI is at
http://localhost:8080/swagger-ui.html.

**2. Frontend** (port 5173), in a second terminal

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and choose **Sign in to the demo**.

| Demo account | Email | Password |
|---|---|---|
| HR user | `hr@demo.campusmatch.dev` | `Demo@1234` |
| Admin (can import data) | `admin@demo.campusmatch.dev` | `Admin@1234` |

To start again with a fresh database, stop the backend and delete `backend/data/`.

**Run the tests**

```bash
cd backend && ./mvnw test     # Windows: .\mvnw.cmd test
```

### Run with Docker

```bash
docker compose up --build
```

This builds the React app into the Spring Boot jar, starts PostgreSQL, and serves everything at
http://localhost:8080.

## Deploy it

`render.yaml` is a Render blueprint. Sign in to [Render](https://render.com), choose **New > Blueprint**, and pick
this repository. Render builds the Docker image, creates a free PostgreSQL database, generates a JWT secret and
connects them. Flyway creates the tables on the first start and the NIRF data is loaded automatically.
Free services sleep when idle, so the first request after a while takes about a minute.

## How the score works

Only branches that fit the role count, each in proportion to its weight. For a Frontend Developer role,
100 CSE graduates and 100 ECE graduates count as 100 + 50 = 150 relevant graduates.

| Part | Points | How it is measured |
|---|---|---|
| Package competitiveness | 30 | Share of relevant-branch students paid less than your offer. 0 points at 20% or less, full points at 70% or more |
| Placement strength | 25 | Weighted placement rate of relevant branches in the latest batch. 0 points at 40%, full at 95% |
| Talent pool | 20 | Graduates likely to find your offer attractive, against the 10 per opening you need |
| Placement trend | 10 | Change in placement rate from the oldest to the newest batch |
| Institution quality | 15 | NIRF rank or NAAC grade, whichever scores higher |

**Verdict.** 80+ is a strong match, 65+ good, 50+ fair, below 50 weak. If your offer beats fewer than 40% of
packages, the campus is flagged as "offer below this campus's market" whatever the score.

### The salary model

Placement reports usually publish only the **median** and **average** package, not every salary. CampusMatch
models packages as a log-normal distribution, which suits salaries because a few high offers stretch the right
side. For a log-normal distribution:

```
average = median × e^(σ²/2)    so    σ = √(2 × ln(average / median))
```

With the median and σ, the share of students paid less than your offer is

```
Φ( (ln offer − ln median) / σ )
```

where Φ is the standard normal distribution. The same model gives the suggested offer: the package that beats
60% of students. All of this is in `SalaryModel.java` and `Stats.java`, with tests.

### The hiring plan

Each campus's expected hires is the number of graduates who would find your offer attractive divided by 10
(roughly 1 in 10 applies, clears the rounds and accepts). The planner visits the highest-scoring campuses
first until the openings are covered, and reports any shortfall.

## Project structure

```
backend/src/main/java/com/campusmatch/
  scoring/    Plain Java, no Spring: ScoringEngine, SalaryModel, HiringPlanner, Stats, Branch
  domain/     JPA entities and repositories: College, BranchStat, JobRole, City, AppUser, ShortlistEntry
  search/     Search, college detail and lookup endpoints
  shortlist/  Shortlist pipeline and CSV export
  security/   JWT issuing and validation, login and registration
  data/       CSV parsing, demo data seeding, admin import
  web/        Error handling, OpenAPI config, React route forwarding
backend/src/main/resources/data/   Demo dataset (CSV)
frontend/src/
  pages/       Landing, sign in, search, college, shortlist, admin
  components/  OfferCurve, score bar, map, hiring sentence, layout
tools/generate_demo_data.py        Regenerates the fictional demo dataset
```

The scoring package deliberately has no Spring or database dependency, so it can be unit tested in
milliseconds and reused anywhere.

## API

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | Create an HR account, returns a JWT |
| POST | `/api/auth/login` | anyone | Sign in, returns a JWT |
| GET | `/api/auth/me` | signed in | Current user |
| GET | `/api/meta/cities`, `/roles`, `/branches` | anyone | Lists for the search form |
| POST | `/api/search` | signed in | Rank campuses for a role, city, radius, openings and offer |
| GET | `/api/colleges/{id}?roleCode=&openings=&offerLpa=` | signed in | College details, branch results and score |
| GET, POST | `/api/shortlist` | signed in | List or add shortlist entries |
| PATCH, DELETE | `/api/shortlist/{id}` | owner | Change stage, notes or drive date; remove |
| GET | `/api/shortlist/export` | signed in | Shortlist as CSV |
| GET | `/api/admin/colleges` | admin | All colleges with data coverage |
| POST | `/api/admin/import/colleges`, `/branch-stats` | admin | CSV upload |

Errors use the standard problem-detail format, for example
`{"status":404,"detail":"We don't have campus data for Mysuru yet"}`.

## Adding data

The real dataset and how to extend it are described in [docs/DATASET.md](docs/DATASET.md). Branch-wise figures from
placement cells make the scores much sharper. Sign in as the admin, open **Campus data**, and upload two CSV files:

```
colleges.csv
code,name,city,state,latitude,longitude,naacGrade,nirfRank,institutionType,established

branch_stats.csv
collegeCode,branch,year,graduating,placed,medianLpa,averageLpa,highestLpa,higherStudies,source
```

`branch` is CSE, IT, AI&DS, AI&ML, CSBS, ECE, EEE, MECH, CIVIL, or ALL_UG for college-wide figures.
Only `collegeCode` to `medianLpa` are required. Put the URL of the document each figure came from in `source`.

## Limitations

- The score is only as good as the data. NIRF figures are self-reported by colleges and college-wide.
- The log-normal model is an approximation built from two numbers. With full salary lists you could replace
  it with the real distribution.
- Branch weights and score thresholds are sensible defaults, not learned from hiring outcomes.
- The JWT is stored in the browser's local storage for simplicity. A production app would use an HttpOnly
  cookie or short-lived tokens with refresh.
