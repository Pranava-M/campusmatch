# Project plan and status

## Done

- Spring Boot backend: JWT sign-in, search, scoring engine, hiring planner, shortlist pipeline, admin CSV import,
  Swagger UI, H2 for development and PostgreSQL with Docker
- Real dataset: 29 engineering colleges in Coimbatore, Chennai, Bengaluru and Hyderabad from NIRF 2025 filings, each
  figure linked to its PDF (`tools/build_nirf_dataset.py`, `docs/DATASET.md`)
- Flyway migrations (`backend/src/main/resources/db/migration`); Hibernate only validates the schema
- React frontend: landing page with the 3D campus scene, sentence search, map and 3D views, college page with the
  offer curve, shortlist board with drag and drop
- Compare page (two or three campuses side by side) and a printable A4 hiring report (save as PDF)
- Tests: 28 backend tests (scoring, salary model, planner, CSV, API integration) and 10 frontend tests (Vitest),
  run by GitHub Actions on every push
- VS Code tasks for running and testing both halves, a Windows launcher that finds or downloads a JDK

## Left for you

These need your accounts, your voice or your judgement, so they are yours to do.

1. **Deploy.** Create accounts on Render (or Railway) and Neon (free PostgreSQL). Deploy the Docker image with
   the `postgres` profile and set `DB_URL`, `DB_USER`, `DB_PASSWORD` and a long random `JWT_SECRET`.
   Set `CAMPUSMATCH_SEED_DEMO_DATA=false` once real HR users exist, so the demo accounts are not created.
2. **Branch-wise data.** NIRF only has college-wide numbers. Ask two or three placement cells (start with your
   own college) for branch-wise placed counts and medians and import them on the admin page. This is what makes
   the role matching precise, and it is a strong story for interviews.
3. **NAAC grades.** The `naacGrade` column is empty. Fill it from each college's latest NAAC certificate, never
   from memory.
4. **Demo video and report.** Record a 3-minute walkthrough: search, compare, report, shortlist. Write the project
   report: problem, design, scoring model, data sources, testing, results.
5. **One feature of your own**, with tests. Ideas: placement officer contacts with a drafted outreach email,
   Redis caching of searches, an admin editor for role-to-branch weights, refresh tokens in an HttpOnly cookie
   instead of the token in localStorage.

## Before an interview

Read the code in this order and be able to explain each part without notes: `ScoringEngine` and `SalaryModel`,
`SearchService`, `SecurityConfig` and `TokenService`, the entities and `V1__initial_schema.sql`, then
`SearchPage.tsx`, `CollegePage.tsx` and `ComparePage.tsx`. Change one scoring weight, predict what will happen, and
check it in the app.

**Resume line.** Built CampusMatch, a full-stack campus hiring decision tool (Spring Boot, Spring Security JWT,
JPA, Flyway, PostgreSQL, React, TypeScript, Three.js) that ranks 29 real colleges from NIRF 2025 data for a role
using branch-weighted placement figures and a log-normal salary model; includes a hiring-plan optimiser, campus
comparison, PDF reports, Docker and CI with 38 automated tests.

**Questions to be ready for**

- Why median and not average? One very high offer pulls the average up; the median is what a typical student got.
- Why is the score rule-based and not machine learning? There is no labelled hiring-outcome data yet, and HR
  needs to see why a campus ranked where it did.
- How do you avoid N+1 queries in search? All branch results for nearby colleges load in one `IN` query.
- How is the radius search done? A bounding-box query in the database, then the exact great-circle distance in Java.
- Why Flyway and not `ddl-auto=update`? Every schema change is a reviewed, versioned SQL file that runs the same
  way on every database; Hibernate's update can't rename or drop safely and leaves no history.
- Why does the browser compute the offer percentile too? So the curve and slider respond instantly; a test checks
  the TypeScript model gives the same answer as the Java one.
- What would you change at scale? Spatial index (PostGIS), caching, pagination, refresh tokens.
