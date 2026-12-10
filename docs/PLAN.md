# Your 4-week plan

The app works end to end. The month is for making it yours: understanding every layer, loading real data,
adding one feature you designed, and shipping it. That is what interviewers and project reviewers look for.

## Week 1: Run it and understand it

- Run the backend and frontend. Run `mvn test` and read every test.
- Read the code in this order: `ScoringEngine` and `SalaryModel`, then `SearchService`, then `SecurityConfig`
  and `TokenService`, then the entities, then `SearchPage.tsx` and `CollegePage.tsx`.
- Change one scoring weight, predict what will happen, and check in the app.
- Explain out loud, without notes: how a JWT request is authenticated, why the scoring package has no Spring
  code, and how σ comes from the median and average.
- Push it to GitHub with a clean history (one commit per meaningful change from here on).

## Week 2: Real data

- Pick one city (Coimbatore is a good start) and 10 to 15 colleges.
- Collect NIRF figures and any branch-wise reports from placement cells. Record the source and date.
- Import them through the admin page. Fix whatever breaks.
- Add Flyway migrations instead of `ddl-auto=update` (a strong resume point).
- Add a `source` and `sourceYear` column to branch results and show it on the college page.

## Week 3: One feature of your own

Pick one and build it fully, with tests:

- **Compare page**: two or three campuses side by side.
- **Campus contacts**: placement officer name, email and phone per college, plus a drafted outreach email.
- **PDF report** of the hiring plan for the hiring manager.
- **Skill data**: count of students with React or Java certifications per branch, used in the talent score.
- **Caching** of search results with Spring Cache and Redis.
- **Admin editor** for role to branch weights.

## Week 4: Ship it

- Deploy: the Docker image on Render or Railway, with a managed PostgreSQL (Neon or Supabase).
- Set a real `JWT_SECRET`. Turn off demo seeding in production.
- Retake the README screenshots on your laptop so the map tiles show.
- Record a 3-minute demo video. Write the project report (problem, design, scoring model, testing, results).

## For interviews

**Resume line.** Built CampusMatch, a full-stack campus hiring decision tool (Spring Boot, Spring Security JWT,
JPA, PostgreSQL, React, TypeScript) that ranks colleges for a role using branch-weighted placement data and a
log-normal salary model; includes hiring-plan optimisation, CSV data import, Docker and CI.

**Questions to be ready for**

- Why median and not average? One very high offer pulls the average up; the median is what a typical student got.
- Why is the score rule-based and not machine learning? There is no labelled hiring-outcome data yet, and HR
  needs to see why a campus ranked where it did.
- How do you avoid N+1 queries in search? All branch results for nearby colleges load in one `IN` query.
- How is the radius search done? A bounding-box query in the database, then the exact great-circle distance in Java.
- What would you change at scale? Spatial index (PostGIS), caching, pagination, refresh tokens.
