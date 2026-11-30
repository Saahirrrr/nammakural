import { categories, departments, transitions, languages, scenarios, recurrenceSample, extract } from './domain.js';
import { listen, supported } from './voice.js';

const main = document.querySelector('main');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const options = (values, selected) => values.map(([value, label]) => (
  `<option value="${escape(value)}" ${value === selected ? 'selected' : ''}>${escape(label)}</option>`
)).join('');
const pair = values => values.map(value => [value, value]);
const time = value => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const sourceLabel = { voice: 'Live microphone', text: 'Typed text', sample: 'Sample transcript', seed: 'Fictional seed report' };
const stageText = { 'en-IN': 'Where exactly is the issue?', 'ta-IN': 'இந்தப் பிரச்சினை சரியாக எங்கே உள்ளது?', 'hi-IN': 'समस्या ठीक कहाँ है?' };
const statusChip = status => `<span class="chip ${status === 'Resolved' ? 'positive' : status === 'Recurrence Reported' ? 'attention' : ''}">${escape(status)}</span>`;
let revision = 0;
let voiceSession;
let recordingTimer;
let recordingTarget;
let draft = freshDraft();
let currentReport;
let openedIssue = '';

function freshDraft(language = 'en-IN') {
  return { language, transcript: '', original: '', source: 'text', parsed: null, demo: false };
}

async function api(path, method = 'GET', body) {
  const response = await fetch(path, body === undefined ? { method } : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error);
  return payload;
}

function displayError(slot, error) {
  const target = main.querySelector(slot);
  if (target) target.textContent = error.message || 'Something went wrong. Please try again.';
}

function refs(newRef) {
  try {
    const records = JSON.parse(localStorage.getItem('nk-references') || '[]');
    if (!Array.isArray(records)) return [];
    if (newRef) localStorage.setItem('nk-references', JSON.stringify([newRef, ...records.filter(id => id !== newRef)].slice(0, 20)));
    return records.filter(id => /^NK-[A-F\d]{16}$/.test(id));
  } catch { return []; }
}

function micButton(target, label) {
  return `<button type="button" class="mic-trigger ${target === 'transcript' ? 'hero-mic' : 'small-mic secondary'}" data-mic="${target}" ${!supported ? 'disabled' : ''}>${target === 'transcript' ? '<span class="microphone" aria-hidden="true"></span>' : ''}<span>${label}</span></button>`;
}

function reportPage() {
  const parsed = draft.parsed;
  main.innerHTML = `
    <div class="intro"><p class="kicker">PUBLIC INFRASTRUCTURE & CIVIC SERVICES</p>
      <h1>Report a local issue</h1>
      <p class="lede">Tell us what’s happening in your neighbourhood. Speak in your preferred language and review the report before you send it.</p>
    </div>
    <div class="report-layout">
      <section class="panel report-panel" aria-labelledby="report-heading">
        <div class="panel-top"><h2 id="report-heading">${parsed ? 'Review your report' : 'Tell us what happened'}</h2>
          <label for="language">Language <select id="language" ${parsed ? 'disabled' : ''}>${options(Object.entries(languages), draft.language)}</select></label>
        </div>
        ${parsed ? reviewForm(parsed) : inputForm()}
      </section>
      <aside class="report-aside">
        <section class="aside-panel">
          <p class="kicker">WHAT TO INCLUDE</p>
          <h2>What. Where. How long.</h2>
          <p>Describe the issue, name a landmark and say how long it’s been happening, if you know.</p>
          <blockquote lang="${draft.language}">${escape(scenarios[draft.language])}</blockquote>
          <p class="sample-note">Try this fictional example to explore the workflow.</p>
        </section>
        <section class="aside-panel privacy">
          <h2>Your voice and privacy</h2>
          <p>Your browser may process speech online. NammaKural stores the confirmed text and report details. Use a public landmark and leave out names, phone numbers and home addresses.</p>
        </section>
      </aside>
    </div>`;
  main.querySelector('#language').addEventListener('change', event => {
    stopVoice();
    draft.language = event.target.value;
    const lang = draft.language;
    reportPage();
    main.querySelector('#language').focus();
    main.querySelector('#language').value = lang;
  });

  if (parsed) bindReview();
  else bindInput();
  main.querySelectorAll('[data-mic]').forEach(button => {
    button.addEventListener('click', () => toggleVoice(button.dataset.mic));
  });
}

function inputForm() {
  return `<div class="record-box">
      ${draft.followup ? `<p class="followup">Follow-up for ${escape(draft.followup.location)}. Describe what is happening now.</p>` : ''}
      ${micButton('transcript', 'Start microphone')}
      <p id="voice-status" role="status">${supported ? 'Ready when you are' : 'Microphone unavailable in this browser. Use text or a sample.'}</p>
      <p id="interim" class="interim"></p>
    </div>
    <form id="extract-form">
      <div class="field-top"><label for="transcript">Transcript or typed report</label><span id="input-source" class="source">${escape(sourceLabel[draft.source])}</span></div>
      <textarea id="transcript" rows="3" maxlength="2000" placeholder="Describe the issue and where it is…" required>${escape(draft.transcript)}</textarea>
      <div class="form-actions">
        <button class="primary" type="submit">Review report</button>
        <button type="button" class="secondary" id="load-sample">Use sample transcript</button>
      </div>
      <details class="sample-tools"><summary>More demo options</summary>
        <label class="check"><input id="fictional" type="checkbox" ${draft.demo ? 'checked' : ''} ${draft.source === 'sample' ? 'disabled' : ''}> Mark as a fictional practice report</label>
        <button type="button" class="text-button" id="load-recurrence">Use recurrence sample (English)</button>
      </details>
      <p class="error" id="form-error" role="alert"></p>
    </form>`;
}

function reviewForm(parsed) {
  return `<form id="review-form">
    <div class="notice">${parsed.needsLocation ? `<strong lang="${draft.language}">${escape(stageText[draft.language])}</strong><p>Give the name of a specific public landmark or street. You can speak your answer.</p>`
      : '<strong>Check the details</strong><p>Correct anything the transcript or extraction got wrong before confirming.</p>'}</div>
    ${parsed.needsCategory ? '<p class="field-hint">Choose the category that best fits your report.</p>' : ''}
    <div class="fields">
      <label>Category <select name="category" required>${parsed.needsCategory ? '<option value="">Choose a category</option>' : ''}${options(pair(Object.keys(categories)), parsed.needsCategory ? '' : parsed.category)}</select></label>
      <label>Location or landmark <input name="location" id="location" maxlength="180" value="${escape(parsed.needsLocation ? '' : parsed.location)}" required></label>
    </div>
    <div class="form-actions voice-clarify">${micButton('location', 'Speak the location')}<p id="voice-status" role="status"></p></div>
    <p id="interim" class="interim"></p>
    <div class="fields">
      <label>Duration (optional) <input name="duration" maxlength="80" value="${escape(parsed.duration)}"></label>
      <label>Severity suggestion <select name="severity">${options(pair(['Standard', 'Elevated']), parsed.severity)}</select></label>
    </div>
    <label>Description <textarea name="description" maxlength="2000" rows="3" required>${escape(parsed.description)}</textarea></label>
    <details class="original"><summary>Original input · ${escape(sourceLabel[draft.source])}</summary><p lang="${draft.language}">${escape(draft.original || draft.transcript)}</p></details>
    ${draft.demo ? '<p class="field-hint">This report will be marked as fictional in Civic Pulse.</p>' : ''}
    <label class="check"><input type="checkbox" name="confirmed" required> I confirm these details and want to save this report in the prototype.</label>
    <div class="form-actions"><button class="primary" type="submit">Confirm and save</button><button type="button" class="secondary" id="edit-input">Edit transcript</button></div>
    <p id="form-error" class="error" role="alert"></p>
  </form>`;
}

function bindInput() {
  const transcript = main.querySelector('#transcript');
  transcript.addEventListener('input', () => { draft.transcript = transcript.value; });
  main.querySelector('#fictional').addEventListener('change', event => { draft.demo = event.target.checked; });
  main.querySelector('#load-sample').addEventListener('click', () => loadSample(draft.language, scenarios[draft.language]));
  main.querySelector('#load-recurrence').addEventListener('click', () => loadSample('en-IN', recurrenceSample));
  main.querySelector('#extract-form').addEventListener('submit', event => {
    event.preventDefault();
    if (recordingTarget) return displayError('#form-error', new Error('Stop the microphone before reviewing.'));
    const value = transcript.value.trim();
    if (!value) return displayError('#form-error', new Error('Speak or enter a description first.'));
    draft.transcript = value;
    draft.parsed = extract(value);
    if (draft.followup) {
      if (draft.parsed.needsCategory) {
        draft.parsed.category = draft.followup.category;
        draft.parsed.needsCategory = false;
      }
      if (draft.parsed.needsLocation) {
        draft.parsed.location = draft.followup.location;
        draft.parsed.needsLocation = false;
      }
    }
    draft.requestId = crypto.randomUUID();
    reportPage();
    main.querySelector(draft.parsed.needsLocation ? '#location' : '#review-form select').focus();
  });
}

function loadSample(language, transcript) {
  stopVoice();
  draft = { ...freshDraft(language), transcript, original: transcript, source: 'sample', demo: true };
  reportPage();
  main.querySelector('#transcript').focus();
}

function bindReview() {
  main.querySelector('#edit-input').addEventListener('click', () => {
    stopVoice();
    draft.parsed = null;
    reportPage();
    main.querySelector('#transcript').focus();
  });
  main.querySelector('#review-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (recordingTarget) return displayError('#form-error', new Error('Stop the microphone before saving.'));
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    const active = revision;
    try {
      const data = await api('/api/reports', 'POST', {
        ...fields, confirmed: fields.confirmed === 'on', requestId: draft.requestId,
        transcript: draft.original || draft.transcript, language: draft.language,
        source: draft.source, demo: draft.demo, followupId: draft.followup?.id
      });
      refs(data.report.id);
      if (active !== revision || !form.isConnected) return;
      currentReport = data;
      draft = freshDraft(draft.language);
      location.hash = 'saved';
    } catch (error) {
      if (!form.isConnected) return;
      displayError('#form-error', error);
      button.disabled = false;
    }
  });
}

function stopVoice() {
  if (voiceSession) {
    voiceSession.onend = null;
    voiceSession.onstart = null;
    voiceSession.onresult = null;
    voiceSession.onerror = null;
    voiceSession.abort();
  }
  voiceSession = null;
  recordingTarget = '';
  clearTimeout(recordingTimer);
}

function toggleVoice(target) {
  const button = main.querySelector(`[data-mic="${target}"]`);
  const field = main.querySelector('#' + target);
  const status = main.querySelector('#voice-status');
  const interim = main.querySelector('#interim');
  if (voiceSession) {
    button.disabled = true;
    status.textContent = 'Finishing the transcript…';
    voiceSession.stop();
    return;
  }
  const originalLabel = button.lastElementChild.textContent;
  recordingTarget = target;
  button.lastElementChild.textContent = 'Stop microphone';
  field.readOnly = true;
  status.textContent = 'Requesting microphone access…';
  voiceSession = listen(draft.language, {
    onStatus: message => { status.textContent = message; },
    onSpeak: () => {
      button.classList.add('recording');
      recordingTimer = setTimeout(() => voiceSession?.stop(), 45_000);
    },
    onText: (finalText, provisionalText) => {
      interim.textContent = provisionalText;
      if (!finalText) return;
      field.value = finalText.slice(0, field.maxLength);
      if (target === 'transcript') {
        draft.transcript = field.value;
        draft.original = field.value;
        draft.source = 'voice';
        main.querySelector('#input-source').textContent = sourceLabel.voice;
        main.querySelector('#fictional').disabled = false;
      }
    },
    onDone: () => {
      clearTimeout(recordingTimer);
      interim.textContent = '';
      field.readOnly = false;
      voiceSession = null;
      recordingTarget = '';
      button.lastElementChild.textContent = originalLabel;
      button.disabled = !supported;
      button.classList.remove('recording');
    }
  });
}

function heading(kicker, title, description) {
  return `<div class="intro"><p class="kicker">${escape(kicker)}</p><h1>${escape(title)}</h1><p class="lede">${escape(description)}</p></div>`;
}

function timeline(events) {
  return `<ol class="timeline">${events.map(event => `<li><div><strong>${escape(event.kind)}</strong><time datetime="${escape(event.created_at)}">${escape(time(event.created_at))}</time></div><p>${escape(event.detail)}</p></li>`).join('')}</ol>`;
}

function trackPage(saved = false) {
  const previous = refs();
  main.innerHTML = (saved
    ? heading('REPORT SAVED', 'Your report has a reference', 'Keep this reference to check progress later.')
    : heading('CITIZEN SERVICES', 'Track a report', 'Enter your reference to view updates to your issue.')) + `
    <div class="report-layout">
      <section class="panel padded">
        <form id="lookup">
          <label for="reference">Report reference</label>
          <div class="lookup"><input id="reference" name="reference" required maxlength="19" placeholder="NK-…" value="${escape(currentReport?.report.id)}"><button class="primary">Find report</button></div>
        </form>
        <p id="track-error" class="error" role="alert"></p>
        <div id="track-result"></div>
      </section>
      <aside class="aside-panel"><h2>Recent references</h2>
        ${previous.length ? `<ul class="references">${previous.map(id => `<li><a href="#track/${escape(id)}">${escape(id)}</a></li>`).join('')}</ul>` : '<p>References saved on this device appear here.</p>'}
      </aside>
    </div>`;
  main.querySelector('#lookup').addEventListener('submit', event => {
    event.preventDefault();
    const id = main.querySelector('#reference').value.trim().toUpperCase();
    if (!/^NK-[A-F\d]{16}$/.test(id)) return displayError('#track-error', new Error('Enter the complete NK reference.'));
    if (location.hash === '#track/' + id) showReference(id, revision);
    else location.hash = 'track/' + id;
  });
  if (saved && currentReport) showTracked(currentReport);
}

async function showReference(id, active) {
  main.querySelector('#reference').value = id;
  displayError('#track-error', { message: 'Looking up the report…' });
  try {
    const data = await api('/api/reports/' + encodeURIComponent(id));
    if (active !== revision) return;
    main.querySelector('#track-error').textContent = '';
    currentReport = data;
    showTracked(data);
  } catch (error) {
    if (active === revision) displayError('#track-error', error);
  }
}

function showTracked({ report, status, department, timeline: history, fictional, citizenConfirmed }) {
  main.querySelector('#track-result').innerHTML = `<div class="detail">
    <div class="detail-head"><div><p class="mono">${escape(report.id)}</p><h2>${escape(report.category)}</h2></div>${statusChip(status)}</div>
    <p class="location">${escape(report.location)} ${fictional ? '<span class="chip">Fictional demo</span>' : ''}</p>
    <p lang="${escape(report.language)}">${escape(report.description)}</p>
    <p class="muted">${escape(department || 'Department pending')}</p>
    <h3>Issue timeline</h3>${timeline(history)}
    <div class="form-actions"><button id="report-again" type="button" class="secondary">Report that it continues or returned</button>
      ${status === 'Resolved' && !citizenConfirmed ? '<button class="secondary" id="verify" type="button">Confirm it appears resolved</button>' : ''}
      ${citizenConfirmed ? '<p class="field-hint">You confirmed the last recorded resolution.</p>' : ''}
    </div>
  </div>`;
  main.querySelector('#report-again').addEventListener('click', () => {
    draft = { ...freshDraft(report.language), demo: fictional, followup: report };
    location.hash = 'report';
  });
  main.querySelector('#verify')?.addEventListener('click', async event => {
    event.currentTarget.disabled = true;
    const active = revision;
    try {
      const data = await api('/api/reports/' + report.id + '/verify', 'POST', {});
      if (active === revision) showTracked(currentReport = data);
    } catch (error) {
      if (active === revision) {
        displayError('#track-error', error);
        main.querySelector('#verify').disabled = false;
      }
    }
  });
}

async function pulsePage(selected, active) {
  main.innerHTML = heading('ADMINISTRATOR DEMO', 'Civic Pulse', 'See where reports connect, decide what needs attention and follow each issue through resolution.') +
    '<div id="pulse-body" aria-live="polite"><p>Loading Civic Pulse…</p></div>';
  try {
    const data = await api('/api/issues');
    if (active !== revision) return;
    renderPulse(data, selected);
  } catch (error) {
    if (active === revision) displayError('#pulse-body', error);
  }
}

function renderPulse({ totals, issues }, selected) {
  openedIssue = issues.some(issue => issue.id === selected) ? selected : issues[0]?.id;
  const issue = issues.find(item => item.id === openedIssue);
  const metrics = [['Individual reports', totals.reports], ['Active issues', totals.active], ['Resolved issues', totals.resolved], ['Potential recurrences', totals.recurrence]];
  main.querySelector('#pulse-body').innerHTML = `
    <div class="pulse-warning"><b>Prototype role</b> · Shared demo dashboard with no sign-in. Labels identify fictional records.</div>
    <div class="metrics">${metrics.map(([label, value]) => `<div><span>${escape(label)}</span><strong>${value}</strong></div>`).join('')}</div>
    <div class="pulse-layout">
      <section class="panel queue"><h2>Issue queue</h2>
        ${issues.length ? `<ul>${issues.map(item => `<li><a href="#pulse/${escape(item.id)}" ${item.id === openedIssue ? 'aria-current="true"' : ''}>
          <div><strong>${escape(item.category)}</strong><span>${escape(item.location)}</span></div>
          <div class="queue-meta">${statusChip(item.status)} <span>${item.reports.length} ${item.reports.length === 1 ? 'report' : 'reports'}</span></div>
        </a></li>`).join('')}</ul>` : '<p>No issues yet. Add a citizen report to start.</p>'}
      </section>
      ${issue ? `<section class="panel padded issue-detail">${issueDetails(issue)}</section>` : ''}
    </div>`;
  if (issue) bindIssue(issue);
}

function issueDetails(issue) {
  const recurrence = issue.status === 'Recurrence Reported'
    && issue.timeline.findLast(event => event.kind === 'Potential recurrence');
  return `<div class="detail-head"><div><p class="mono">${escape(issue.id)}</p><h2>${escape(issue.category)}</h2></div>${statusChip(issue.status)}</div>
    <p class="location">${escape(issue.location)} ${issue.fictional ? '<span class="chip">Fictional demo</span>' : ''}</p>
    ${recurrence ? `<p class="notice recurrence-notice"><strong>Why this was flagged</strong><br>
      A new report matched this issue after it was marked Resolved. Review the new report and the earlier resolution in the timeline.
      ${recurrence.report_id ? `<a href="#track/${escape(recurrence.report_id)}">View the triggering report</a>.` : ''}</p>` : ''}
    <div class="issue-facts">
      <div><span>Department</span><b>${escape(issue.department || 'Unassigned')}</b></div>
      <div><span>Languages</span><b>${issue.languages.map(language => escape(languages[language])).join(' · ')}</b></div>
      <div><span>Priority suggestion</span><b>${escape(issue.priority.level)}</b></div>
    </div>
    <p class="muted">First reported ${escape(time(issue.first_at))} · Last report ${escape(time(issue.last_at))}</p>
    <p class="priority-reasons">${issue.priority.reasons.length ? issue.priority.reasons.map(escape).join(' · ') : 'No elevated priority indicators recorded.'}</p>
    ${issue.suggested_issue ? `<p class="notice"><strong>Potential relationship</strong><br>${escape(issue.suggestion)}. <a href="#pulse/${escape(issue.suggested_issue)}">Review related issue</a>.</p>` : ''}
    <form id="issue-action">
      <h3>Update issue</h3>
      <div class="fields">
        <label>Status <select name="status" aria-label="Status">${options(pair([issue.status, ...transitions[issue.status]]), issue.status)}</select></label>
        <label>Department <select name="department" aria-label="Department"><option value="">Choose a department</option>${options(pair(departments), issue.department || categories[issue.category])}</select></label>
      </div>
      <label id="note-field" hidden>Resolution note <textarea name="note" maxlength="500" rows="2"></textarea></label>
      <button class="primary" type="submit">Save issue update</button>
      <p id="issue-error" class="error" role="alert"></p>
    </form>
    <h3>Linked reports <span class="count">${issue.reports.length}</span></h3>
    <div class="linked-reports">${issue.reports.map(report => `<article><div class="report-meta"><a href="#track/${escape(report.id)}" class="mono">${escape(report.id)}</a><span>${escape(languages[report.language])} · ${escape(sourceLabel[report.source])}</span></div>
      <p lang="${escape(report.language)}">${escape(report.transcript)}</p>
      ${report.description !== report.transcript ? `<p class="muted">Confirmed description · ${escape(report.description)}</p>` : ''}
      <p class="muted">${escape(report.location)} · ${escape(report.duration || 'No duration')} · ${escape(report.severity)}</p>
      <p class="match">${report.score ? '<strong>Match score ' + escape(report.score) + '/100</strong> · ' : ''}${escape(report.rationale)}</p></article>`).join('')}</div>
    <h3>Issue timeline</h3>${timeline(issue.timeline)}`;
}

function bindIssue(issue) {
  const form = main.querySelector('#issue-action');
  form.elements.status.addEventListener('change', () => {
    const resolving = form.elements.status.value === 'Resolved' && issue.status !== 'Resolved';
    main.querySelector('#note-field').hidden = !resolving;
    form.elements.note.required = resolving;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const fields = Object.fromEntries(new FormData(form));
      await api('/api/issues/' + issue.id, 'PATCH', {
        ...fields, department: fields.department === issue.department ? '' : fields.department
      });
      if (!form.isConnected) return;
      if (location.hash !== '#pulse/' + issue.id) location.hash = 'pulse/' + issue.id;
      else route();
    } catch (error) {
      if (!form.isConnected) return;
      button.disabled = false;
      displayError('#issue-error', error);
    }
  });
}

function route(initial = false) {
  if (location.hash === '#main') return;
  const active = ++revision;
  stopVoice();
  const [page, id] = location.hash.slice(1).split('/');
  const section = ['track', 'saved'].includes(page) ? 'track' : page === 'pulse' ? 'pulse' : 'report';
  document.querySelectorAll('[data-nav]').forEach(link => {
    if (link.dataset.nav === section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (section === 'pulse') pulsePage(id, active);
  else if (section === 'track') {
    trackPage(page === 'saved' && Boolean(currentReport));
    if (page === 'track' && id) showReference(id, active);
  } else reportPage();
  if (!initial) main.focus();
}
window.addEventListener('hashchange', () => route());
if (location.hash === '#main') history.replaceState(null, '', '#report');
route(true);
