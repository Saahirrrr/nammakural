# NammaKural

**Every voice heard. Every issue connected. Every resolution accountable.**

NammaKural is a voice-first civic reporting prototype for India, built for the Scaler × Wispr Flow Build for Bharat Hackathon. Residents can describe a pothole, a garbage pile or another public infrastructure issue in their preferred language. Requiring residents to type and classify an issue can make reporting harder, while separately filed complaints can obscure the fact that several residents are describing the same problem.

## Run with Docker

From the repository root, with Docker Engine and Compose available:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Compose exposes port 3000 on the host loopback interface. No account, API keys or `.env` file are needed. A named Docker volume saves reports and issue history across ordinary restarts. Use `docker compose down` to stop the application and retain that volume.

## Run locally

Use Node.js 22.13 or newer. The matching development and Docker release is Node.js 22.23.1.

```sh
npm ci
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). For source edits, use `npm run dev`. SQLite uses a local `data/civic.sqlite` by default and creates its schema on first run.

| Optional variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` locally, `0.0.0.0` in Docker | Server bind address |
| `PORT` | `3000` | Server port |
| `DATA_DIR` | `data` locally, `/data` in Docker | SQLite directory |
| `SEED_DEMO` | `1` | Use `0` on an empty database to skip the fictional starter records |

The app reads these values from its process environment. `.env.example` is a reference.

## Voice and the keyless experience

**English (India), Tamil and Hindi** are configured for browser speech recognition. They also have tested deterministic extraction and sample transcripts. Browser speech is separate from the keyless app workflow and depends on the browser, microphone permission, language availability and sometimes network access. Use Chrome on localhost or HTTPS for the voice path. The browser may send speech audio to its recognition service. The app receives the transcript and stores confirmed text and fields.

Select a language, choose **Start microphone**, speak, stop and review the visible transcript. Missing locations can be supplied with a second microphone interaction. The confirmation screen allows corrections before saving. Use **Use sample transcript** for a labelled fictional scenario, or type into the transcript field if the browser speech service is unavailable. Text, samples, extraction and all issue management can run entirely locally. Browser API reference is available in the [Web Speech API specification](https://webaudio.github.io/web-speech-api/).

## Civic Pulse

Civic Pulse keeps each complaint and gives the shared physical issue its own persistent ID. It compares canonical category, specific landmark (including known cross-language aliases), common symptoms or wording, recency and coordinates when present. Strong, unambiguous matches are associated automatically. Weaker evidence opens a separate issue with a suggested relationship. Different landmarks or contradictory location details are kept separate. Matching is rule-based, with reasons and scores shown next to the linked reports.

The administrator demo shows counts, original languages and transcripts, assignment, priority reasons and a timeline. Potential hazards, long unresolved history and recurrence affect priority. Report count adds evidence without raising severity. After resolution, a compatible complaint can flag a potential recurrence on the same issue. Citizens can track their reference, mark that a recorded resolution appears fixed or send a follow-up. Administrative and citizen confirmations each have a distinct timeline entry.

## Demo

1. Start with a fresh demo database. Select **தமிழ்** and use the microphone or the labelled Tamil sample for the Lotus Nagar Bus Stop pothole. If using live speech, mark the report fictional under **More demo options** before reviewing. Confirm and keep the `NK-` reference.
2. Select **हिन्दी** and repeat with the Hindi sample or live speech marked fictional. Verify that the second reference is different.
3. Open **Civic Pulse**, select the Lotus Nagar road issue, and show both original transcripts and the matching rationale.
4. Set the issue to **Assigned**, choose **Public Works**, and save. Then select **Resolved**, add a note, and save again.
5. Use the English recurrence sample under **More demo options** on the reporting page. Review and save. Civic Pulse shows **Recurrence Reported**, all three complaints and the original resolution note.

To rehearse again without touching earlier data, run the native server with a fresh temporary database. To create an independent Docker demo volume, use a fresh Compose project name when port 3000 is free:

```sh
DATA_DIR="$(mktemp -d)" npm start
docker compose -p nk-rehearsal up --build
```

See [the demo runbook](docs/DEMO.md) for narration, phrases and backup steps.

## Architecture and tests

The frontend uses browser JavaScript and CSS. A small Node HTTP server serves the app and the JSON API. Node's bundled SQLite driver and the repository's versioned SQL migration make the deployment independent of native npm builds. SQLite transactions cover matching, insertion, assignment and timeline changes. The server validates JSON, uses parameterised queries and never renders report text as raw HTML. Playwright is a development-only dependency.

```sh
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

To use installed Chrome instead of downloading Chromium, set `NK_CHROME_PATH` to its executable. The browser suite covers the full Tamil/Hindi sample lifecycle, typed mobile clarification, and speech event wiring with a mock. Live speech verification requires a real browser and audio input.

## Prototype boundaries

Civic Pulse is a clearly labelled local demo role with no authentication. Anyone who can access the instance can view the dashboard and update issues. Keep the instance local and use fictional data. Reports request public landmarks and no contact details. The workflow does not dispatch complaints to government systems or emergency services. Matching uses a short dictionary and a limited set of location aliases. Review extracted details and suggested relationships, especially around common or ambiguous landmarks. Coordinate-aware matching is supported by the API, with manual landmarks in the citizen interface.

A ward pilot would test regional speech and landmark matching with consenting participants. Before wider use, the project would need authenticated administration, data retention controls, stronger geographic identifiers and a municipal handoff.
