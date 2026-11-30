# NammaKural build status · 30 Nov 2026

## Working

- Native Node server, SQLite migration and persistent report and issue records.
- English, Tamil and Hindi language choices, browser microphone, visible transcript, typed and labelled sample modes.
- Rule-based extraction, missing landmark prompts, editable fields and explicit confirmation.
- Citizen reference tracking, administrator assignment and resolution, related-report scoring, individual records, recurrence and citizen verification.
- Local Docker packaging, pitch PDF and editable HTML, demo narration and submission checklist.

## Run and test

`npm ci && npm run build && npm start` opens the native app on [localhost:3000](http://localhost:3000). With a working Docker engine use `docker compose up --build`. Run `npm test` for Node tests and `npm run test:browser` for Playwright.

## Verification

- Native keyless startup from a fresh local Git clone and production syntax checks passed on Node 22.23.1. Nine unit and integration tests passed. A clean temporary checkout installed from the lockfile.
- Three Chrome Playwright tests passed. They covered the Tamil/Hindi sample lifecycle through resolution and recurrence, typed clarification at 375 px, and speech event handling with simulated recognition. A separate Chrome walkthrough also verified the linked reports and resolution history.
- Docker Compose configuration validated on Linux ARM64. Local disk pressure made the disposable VM's filesystem read-only during a clean build, leaving corrupt files on restart. Clean Docker service startup and Docker volume persistence need verification on a working Docker host. SQLite reopen and retention passed in native integration tests.
- Chrome exposed its recognition API. With prerecorded test audio on a synthetic microphone, headless Chrome entered listening state and returned no transcript after stopping, with the text fallback offered. The physical microphone attempt in the embedded Codex preview returned a speech-service network error. Live transcription in standalone Chrome remains unverified.
- All eight PDF pages rendered and had extractable text. The 2:44 narrated backup captures the running app with labelled samples.

## Decisions and limitations

Use browser JavaScript and the Node HTTP and SQLite built-ins, with Playwright as a dev dependency. The Docker service binds to all container interfaces and Compose publishes to host loopback. Speech depends on browser permissions and services. Regional extraction uses written rules and a limited alias dictionary. Demo admin access is intentionally shared. Use fictional reports and public landmarks.

## Submission

Keep GitHub local per the user's instruction. Verify Docker and physical microphone capture, then follow `docs/DEMO.md` for the live take. YouTube upload and competition submission require explicit approval.
