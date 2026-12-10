# Ray Quiz Portal rebuild (development only)
Original production rollback reference: Cloudflare Pages deployment fcc92a5d-2ac3-484b-961b-08bc9009e9b3. Existing source and database have not been recovered; do not replace original production or attach its D1 database.

## Implemented foundation
- Original-style sign-in screen, role selector, account registration by class code
- 102 source-verified questions in four sets; independent discussion mode with reveal/hide, bookmarks, notes, timer and local progress.
- D1 schema and Pages Functions: server-side password hashing, cookie sessions, teacher-class ownership, student submissions, server-side scoring, study material link sharing.
- Student exam navigation and teacher submission list, responsive layout, theme and text size.

## Setup and test (new isolated environment only)
Create a NEW D1 database, apply schema.sql, bind as DB, and configure a new preview Pages project with root directory rebuild and output public. Provision the first teacher securely via a reviewed administrative seed mechanism before enabling sign-in. Never place passwords or API tokens in GitHub. Existing production database stays untouched.

## Outstanding
Original quizzes (130+), original account and submission migration, teacher provisioning, password reset/email, rate limiting and authentication hardening, exam break/pause enforcement, custom question/exam editor, student review and redo, protected material storage/viewer, full automated integration tests. This is not production-ready. The sample discussion bank is already intentionally public.
