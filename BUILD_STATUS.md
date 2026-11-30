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

- Production build and clean lockfile install passed on Node 22.23.1. All 13 automated tests passed: nine unit/integration and four Chrome Playwright. Browser coverage includes mobile at 375 px, explicit confirmation, cross-language sample matching, recurrence, simulated speech and speech-service failure.
- Docker Engine 29.9.3 and Compose 5.7.2 ran in a disposable Alpine ARM64 VM on the Mac. A clean build and healthy startup passed with no `.env` or API keys. Mac loopback on port 3000 reached the container through an IPv6 SSH forward. After container restart, a fictional test complaint, its issue association, department assignment, resolution note and timeline were still present.
- Standalone Chrome captured genuine English speech and displayed missing-location clarification. The participant reported that spoken location filled and that the English report saved. The agent observed an empty location after the subsequent retry and has no saved reference for that voice test. The participant reported recognisable Tamil and Hindi results with the correct dropdown selections. The agent observed genuine Hindi text in the Hindi review, with a misrecognised word that needed correction. No Tamil transcript was independently observed. The embedded browser previously returned a speech-service connection error.
- The revised eight-page pitch PDF rendered and contained selectable text. The 2:44 narrated backup shows the running app with labelled samples.

## Decisions and limitations

Use browser JavaScript and the Node HTTP and SQLite built-ins, with Playwright as a dev dependency. The Docker service binds to all container interfaces and Compose publishes to host loopback. Speech depends on browser permissions and services. Regional extraction uses written rules and a limited alias dictionary. Demo admin access is intentionally shared. Use fictional reports and public landmarks.

## Submission

GitHub source publication was approved. Follow `docs/DEMO.md` for the genuine live voice take. YouTube upload and competition submission each require explicit approval. The public organizer dashboard lists a live link, while the supplied brief treats it as optional. Confirm the participant submission form before relying on optional status.
