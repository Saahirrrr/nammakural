# NammaKural demo video

Aim for **2:45**. Record the running app in a browser at 1920×1080, 30 fps, with your microphone, notifications off and browser zoom at 100%. Export H.264 video with AAC audio. Confirm that speech, subtitles and both Indian scripts remain readable at normal playback size. Keep the final file under three minutes and use public or unlisted YouTube visibility as permitted by your account. Publication requires approval.

## Record in standalone Chrome

- On a Mac, press **Shift–Command–5**, choose **Record Selected Portion**, frame only the Chrome app and select your microphone under **Options**. Record a 10-second sound check with both Chrome speech recognition and the recorder running. [Apple screen-recording guide](https://support.apple.com/en-gb/102618)
- Keep the live transcript and selected speech language visible. If Chrome mishears a word, show the correction on screen and describe it. If using a sample for a second report, say so before loading it.
- Open the current recording endpoint at `http://localhost:3030` if it is running. A fresh instance can also be started using the command in the rehearsal section.

## Set up the rehearsal

- From the project folder, stop any conflicting app on port 3000, then run `DATA_DIR="$(mktemp -d)" npm start`. Use a new temporary directory before each final take. Existing reports are preserved.
- In Chrome, open `http://localhost:3000`, allow the microphone and rehearse the phrase in each selected language. Other browser tabs can remain closed. Use a fictional public landmark throughout.
- For a live report in this scenario, open **More demo options** and check **Mark as a fictional practice report** before selecting **Review report**. This lets a live fictional report match a fictional sample.
- Keep [the phrases below](#input-phrases) available off-camera. If the recognised landmark differs, correct the form to **Lotus Nagar Bus Stop**. The original transcription remains visible under **Original input**.

## Narration and screen actions

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:15 | Citizen homepage, microphone in view | “A pothole can be easy to describe and hard to report. Residents may have to type in an unfamiliar language, while separate complaints can hide that the whole neighbourhood is dealing with the same issue.” |
| 0:15–0:33 | Language selector, choose English | “NammaKural is a voice-first civic reporting prototype for India. A resident speaks, checks the details and gets a reference. Civic Pulse gives the underlying issue a history of its own.” |
| 0:33–1:04 | Start microphone, speak the short English phrase, stop, review, speak or enter location, confirm | “I’ll report the pothole by voice.” **Speak:** “There is a pothole on the road.” “It asks where the pothole is.” **Speak:** “Lotus Nagar Bus Stop.” If needed, show a correction before saving. “I confirm, and here’s the saved reference.” |
| 1:04–1:30 | Return to report, choose Hindi, record or use the labelled sample, review and confirm | “Now a second resident reports the same pothole in Hindi.” **Live phrase:** “कमल नगर बस स्टॉप के पास सड़क पर तीन दिनों से एक गड्ढा है।” **If using the sample:** “I’m using the labelled Hindi sample for this report.” “It receives a separate reference.” |
| 1:30–1:59 | Open Civic Pulse and select the Lotus Nagar issue. Point to both reports, a match score and the matching reasons | “Civic Pulse connects the reports through the same landmark and pothole symptoms. The administrator can check why they were linked and still read each original account. Both reports belong to this one issue ID.” |
| 1:59–2:19 | Assign Public Works and save, then resolve with a note | “In the administrator demo, I assign Public Works and record the resolution. The assignment and work note both appear in the history.” **Note:** “Filled and levelled the pothole in the prototype.” |
| 2:19–2:39 | Use the English recurrence sample. Save and revisit the same issue. Show **Why this was flagged** and the prior note | “A later report says the pothole has returned. Civic Pulse flags a potential recurrence for review. The same issue still shows the earlier resolution and every report.” |
| 2:39–2:48 | Hold on issue status and timeline | “NammaKural helps residents speak up and lets neighbourhoods see how the issue was handled.” |

## Input phrases

- English, missing landmark — “There is a pothole on the road.”
- English, spoken clarification — “Lotus Nagar Bus Stop.”

- Tamil, missing landmark — “சாலையில் மூன்று நாட்களாக ஒரு பள்ளம் உள்ளது.”
- Tamil, spoken clarification — “தாமரை நகர் பேருந்து நிறுத்தம்”
- Tamil, complete sample — “தாமரை நகர் பேருந்து நிறுத்தம் அருகே சாலையில் மூன்று நாட்களாக ஒரு பள்ளம் உள்ளது.”
- Hindi, complete sample — “कमल नगर बस स्टॉप के पास सड़क पर तीन दिनों से एक गड्ढा है।”
- English, recurrence — “The pothole near Lotus Nagar Bus Stop has returned.”

If speech recognition fails, show its status and say “The browser’s speech service is unavailable, so I’m using a labelled sample transcript to show the rest of the workflow.” To preserve the clarification beat, load the Tamil sample and remove the opening landmark before review, then supply the landmark. Samples and manually edited fields remain labelled honestly. Keep the existing 2:44 sample-only recording as a labelled backup. The main take should show a real microphone transcript and the review screen.
