# Massage Therapy Quiz

Cloudflare Pages app with a D1 account and submissions database. Students register with their full name, email, password and teacher-provided class code. The teacher account is provisioned by the deployment migration, not public signup. Teachers can review students' scores, selected answers and submission times, change their password and rotate the class code.

Quiz 1 preserves all 130 PDF questions across exactly 20 compact pages, with 6 or 7 questions per page. Progress, bookmarks, theme and navigation position save per signed-in student in their browser. Final submissions save online, and scores and answer keys are computed on the server. Practice answer key is prepared, not an official instructor key. Passwords are PBKDF2 hashes; sessions use secure HttpOnly cookies. Source seed contains hashes only; private credentials are delivered separately.

Build: from this directory run `node server/build.mjs`. The GitHub Actions deployment first runs `node server/prepare-cloudflare.mjs` using existing Cloudflare credentials, then builds and deploys `dist` with its generated D1 binding. Database migrations and teacher seeding are idempotent and preserve existing accounts and submissions. Never deploy the source directory as static assets.
