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
- Standalone Chrome showed real English transcription and the missing-location prompt. The participant reported that the spoken landmark filled on an attempt. The saved English reference inspected through the API was labelled text. Chrome also produced genuine Hindi script with a misheard word. After correcting the description and filling the fictional landmark, the agent explicitly confirmed the Hindi report and verified that its saved source was `voice` and the original transcript was preserved. The participant reported recognisable Tamil output. No Tamil transcript was independently observed. The embedded browser previously returned a speech-service connection error.
- The revised eight-page pitch PDF rendered and contained selectable text. The 2:44 narrated backup shows the running app with labelled samples.

## Decisions and limitations

Use browser JavaScript and the Node HTTP and SQLite built-ins, with Playwright as a dev dependency. The Docker service binds to all container interfaces and Compose publishes to host loopback. Speech depends on browser permissions and services. Regional extraction uses written rules and a limited alias dictionary. Demo admin access is intentionally shared. Use fictional reports and public landmarks.

## Final submission audit

- Pulled the public `main` branch over HTTPS without credentials and matched it to the local commit. Docker and runtime files remain identical to the verified keyless build and persistence test.
- The frozen pitch PDF is 352,179 bytes, with eight selectable-text pages. It covers the problem and solution, target users and potential reach, technical dependencies, costs, fallbacks, and the launch and growth plan.
- The participant supplied an updated Unlisted demo link. Signed-out YouTube playback passed. The player shows a 2:59 runtime, below the three-minute limit. The footage shows live microphone input, a saved complaint reference and linked Civic Pulse reports. The watch URL is in the local submission package.
- Hosting review found that Vercel Functions offer temporary scratch storage and Render Free has no persistent disk. Railway Free could support the container with an eligible account, a writable volume and sufficient credit. No public deployment is verified. The official form accepts a blank live URL.

## Submission

The source was published with approval and verified public on the `main` branch. [GitHub repository](https://github.com/Saahirrrr/nammakural) Follow `docs/DEMO.md` for the genuine live voice take. YouTube upload and competition submission each require explicit approval. The official Round 2 form confirms that a live URL is optional.
