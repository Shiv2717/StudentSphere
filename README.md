# StudentSphere

StudentSphere connects skill goals, project history and résumé building. Students can select logged projects for their profile, edit the wording for a résumé, or attach a project to a community post. Signed-in calendars sync across devices. The planner imports earlier account-specific events on each device and keeps guest calendars local.

## Repository layout

- `site/pages/`, `site/js/`, and `site/css/` contain the application pages, scripts, and styles.
- `site/assets/` holds images and fonts. Shared UI components and their licenses live in `site/ui-kit/`.
- `site/public/` holds the sitemap, crawler directives, and Search Console verification file.
- `firebase/` contains database access rules. The Firebase CLI reads their paths from `firebase.json`.
- `scripts/`, `tests/`, and `docs/` contain the build, browser regression suite, and project documentation.

## Run locally

Set FIREBASE_WEB_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_AUTH_DOMAIN and FIREBASE_DATABASE_URL in your local environment. Run `node scripts/build.mjs`, then serve the generated site with `python -m http.server 8000 --bind 127.0.0.1 --directory dist`. The frontend uses Firebase Authentication, Cloud Firestore and Realtime Database. The résumé editor downloads its PDF libraries from cdnjs.

The [local site](http://127.0.0.1:8000/) uses the configured production Firebase web app, just like the hosted site.

## Browser regression

With Node.js, Chrome, Python Playwright, Java 21 and the Firebase CLI available, run the two-student workflow against an isolated emulator project:

```sh
firebase emulators:exec --project demo-studentsphere --only "auth,firestore,database" "python tests/student_journey.py"
```

The test server supplies its own emulator configuration. The check covers sign-up, password reset, goal removal, project retention, profile selection, résumé drafts and PDF export, community posting, chat, sign-out and cross-account access rules.

## Data and rollout

StudentSphere can run on Firebase's [Spark plan](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) within the product quotas. The existing backend uses Firebase Authentication, the default Cloud Firestore database, and the default Realtime Database. Check the plan and usage in the Firebase console before rollout.

The dashboard queries only the nearest upcoming event. The planner keeps its full calendar and real-time sync. Calendar writes enforce workspace ownership and validate event fields and size limits in Firestore. Existing event documents remain readable and editable through the planner.

Private profile details, goals, projects and résumé drafts live under `students/{uid}` in Firestore. Removing a goal preserves its project history. Choosing “Show on profile” features a project on the private profile. From My work, students can edit projects, add skill tags, record milestones and write a public summary. From Profile, they can preview selected projects, publish a snapshot and revoke its link. Publishing changes refreshes the snapshot. Republishing after revocation creates a new link. Personal contact fields, milestones and private reflections stay in the private workspace. Publishing a community post copies the selected project's title and link into the public feed. The community board filters its latest 100 posts by skill tag and teammate availability. Chat is available to signed-in users.

The repository includes Firestore and Realtime Database rules in `firebase.json`. Review existing production rules and any other applications sharing the Firebase project before deploying these rules alongside the frontend. The earlier shared profile and skill records contain no reliable student ownership. The new workspace leaves them untouched. Only migrate records whose ownership can be established.

The configured sign-in methods are email/password and Google. Enable the appropriate providers and authorize the frontend domain in Firebase Authentication for a hosted rollout.
