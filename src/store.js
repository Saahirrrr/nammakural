import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { locationKey, scoreMatch, priority, transitions, categories } from '../public/domain.js';

const migration = readFileSync(new URL('../migrations/001-initial.sql', import.meta.url), 'utf8');
const identifier = prefix => prefix + '-' + randomBytes(8).toString('hex').toUpperCase();
const timestamp = () => new Date().toISOString();
const seeds = [
  { category: 'Garbage', location: 'Willow Ward Market, Pune', description: 'Garbage has been piling up near Willow Ward Market for three days.', language: 'en-IN', duration: 'three days', severity: 'Standard', age: 2, status: 'Under Review' },
  { category: 'Drainage', location: 'नीलकमल गली, जयपुर', description: 'नीलकमल गली के पास नाली जाम है।', language: 'hi-IN', duration: 'एक सप्ताह से', severity: 'Standard', age: 5, status: 'Assigned' },
  { category: 'Streetlights', location: 'மருதம் தெரு, மதுரை', description: 'மருதம் தெரு அருகே தெரு விளக்கு எரியவில்லை.', language: 'ta-IN', duration: '', severity: 'Standard', age: 9, status: 'Resolved' }
];

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function openStore(path, { seed = true, now = timestamp } = {}) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  transaction(() => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 0) db.exec(migration + '\nPRAGMA user_version = 1;');
    else if (version !== 1) throw new Error('Unsupported database version');
  });

  const issueRow = db.prepare('SELECT * FROM issues WHERE id=?');
  const reportRow = db.prepare('SELECT * FROM reports WHERE id=?');
  const requestRow = db.prepare('SELECT id FROM reports WHERE request_id=?');
  const eventsFor = db.prepare('SELECT seq, kind, detail, created_at, report_id FROM events WHERE issue_id=? ORDER BY seq');
  const reportsFor = db.prepare('SELECT * FROM reports WHERE issue_id=? ORDER BY created_at, rowid');
  const writeEvent = db.prepare('INSERT INTO events(issue_id,kind,detail,created_at,report_id) VALUES(?,?,?,?,?)');
  const updateIssue = db.prepare('UPDATE issues SET status=?, department=? WHERE id=?');
  const candidates = db.prepare('SELECT * FROM issues WHERE category=? AND fictional=? ORDER BY last_at DESC, id');
  const addIssue = db.prepare(`
    INSERT INTO issues(id,category,location,location_key,lat,lon,status,first_at,last_at,suggested_issue,suggestion,fictional)
    VALUES(?,?,?,?,?,?,'Submitted',?,?,?,?,?)
  `);
  const addReport = db.prepare(`
    INSERT INTO reports(id,request_id,issue_id,language,transcript,category,description,location,duration,severity,source,
      confirmed,lat,lon,created_at,score,rationale) VALUES(?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?)
  `);

  function issue(id) {
    const record = issueRow.get(id);
    if (!record) throw new AppError('Issue not found.', 404);
    const reports = reportsFor.all(id).map(publicReport);
    return {
      ...record,
      reports,
      languages: [...new Set(reports.map(report => report.language))],
      timeline: eventsFor.all(id),
      priority: priority(record.status, reports, record.first_at, now())
    };
  }

  function publicReport(report) {
    const { request_id, ...fields } = report;
    return fields;
  }

  function track(id) {
    const report = reportRow.get(id);
    if (!report) throw new AppError('Reference not found. Check the full NK reference.', 404);
    const record = issueRow.get(report.issue_id);
    const history = eventsFor.all(record.id);
    const lastResolution = history.findLast(event => event.kind === 'Administrative resolution');
    return {
      report: publicReport(report), status: record.status, department: record.department,
      fictional: Boolean(record.fictional),
      timeline: history.map(({ kind, detail, created_at, report_id }) => (
        kind === 'Report received' || kind === 'Potential recurrence'
          ? { kind, detail: report_id === id ? detail : 'Related evidence was added.', created_at }
          : { kind, detail, created_at }
      )),
      citizenConfirmed: Boolean(lastResolution && history.some(event => event.seq > lastResolution.seq
        && event.report_id === id && event.kind === 'Citizen confirmed resolution'))
    };
  }

  function save(report, at) {
    const existing = report.requestId && requestRow.get(report.requestId);
    if (existing) return track(existing.id);

    const fictional = Number(report.demo || report.source === 'sample' || report.source === 'seed');
    const matches = candidates.all(report.category, fictional).map(candidate => {
      const descriptions = reportsFor.all(candidate.id).map(item => item.description);
      const fromReference = report.followupId && reportRow.get(report.followupId)?.issue_id === candidate.id;
      return { candidate, ...scoreMatch(report, { ...candidate, descriptions }, at, fromReference) };
    }).filter(match => match.score > 0).sort((a, b) => b.score - a.score);

    const best = matches[0];
    const margin = best ? best.score - (matches[1]?.score ?? 0) : 0;
    const linked = best?.score >= 90 && margin >= 8;
    const suggestion = !linked && best?.score >= 60
      ? (margin < 8 ? 'Several similar candidates. ' : '') + best.reasons.join(' · ')
      : null;
    const issueId = linked ? best.candidate.id : identifier('CI');
    if (!linked) {
      addIssue.run(issueId, report.category, report.location, locationKey(report.location), report.lat ?? null,
        report.lon ?? null, at, at, suggestion ? best.candidate.id : null, suggestion, fictional);
    } else {
      db.prepare('UPDATE issues SET last_at=?, lat=COALESCE(lat,?), lon=COALESCE(lon,?) WHERE id=?')
        .run(at, report.lat ?? null, report.lon ?? null, issueId);
    }

    const id = identifier('NK');
    const rationale = linked ? best.reasons.join(' · ') : suggestion ? 'Separate issue pending review' : 'New issue opened';
    addReport.run(id, report.requestId ?? null, issueId, report.language, report.transcript, report.category,
      report.description, report.location, report.duration, report.severity, report.source,
      report.lat ?? null, report.lon ?? null, at, linked || suggestion ? best.score : 0, rationale);
    writeEvent.run(issueId, 'Report received', id + ' · ' + rationale, at, id);

    if (linked && best.candidate.status === 'Resolved') {
      updateIssue.run('Recurrence Reported', best.candidate.department, issueId);
      writeEvent.run(issueId, 'Potential recurrence', 'A compatible report arrived after resolution. Review the new evidence.', at, id);
    }
    return track(id);
  }

  function advance(id, { status, department, note }, at) {
    const current = issueRow.get(id);
    if (!current) throw new AppError('Issue not found.', 404);
    const nextDepartment = department || current.department;
    if (status !== current.status && !transitions[current.status].includes(status)) {
      throw new AppError('This status change is no longer available. Refresh the issue.', 409);
    }
    if (['Assigned', 'In Progress', 'Resolved'].includes(status) && !nextDepartment) {
      throw new AppError('Choose a responsible department first.');
    }
    if (status === current.status && !department) throw new AppError('Choose a new status or department.');
    if (status === 'Resolved' && status !== current.status && !note) throw new AppError('Add a resolution note.');
    if (nextDepartment === current.department && status === current.status) return issue(id);

    updateIssue.run(status, nextDepartment, id);
    if (nextDepartment !== current.department) writeEvent.run(id, 'Department assigned', nextDepartment, at, null);
    if (status !== current.status) {
      writeEvent.run(id, status === 'Resolved' ? 'Administrative resolution' : 'Status updated',
        status === 'Resolved' ? note : status, at, null);
    }
    return issue(id);
  }

  function verifyResolved(id) {
    return transaction(() => {
      const tracked = track(id);
      if (tracked.citizenConfirmed) return tracked;
      if (tracked.status !== 'Resolved') throw new AppError('You can verify a resolution once it is recorded.', 409);
      writeEvent.run(tracked.report.issue_id, 'Citizen confirmed resolution', 'A citizen verified the resolution in the prototype.', now(), id);
      return track(id);
    });
  }

  if (seed) transaction(() => {
    if (!db.prepare("INSERT OR IGNORE INTO metadata VALUES ('seed-v1')").run().changes) return;
    const today = Date.parse(now());
    for (const sample of seeds) {
      const at = new Date(today - sample.age * 86400_000).toISOString();
      const { report } = save({ ...sample, source: 'seed', transcript: sample.description }, at);
      advance(report.issue_id, { status: 'Under Review' }, at);
      if (sample.status !== 'Under Review') {
        advance(report.issue_id, { status: sample.status, department: categories[sample.category], note: 'Fictional work log records lamp replacement.' }, at);
      }
    }
  });

  return {
    create: report => transaction(() => save(report, now())),
    advance: (id, update) => transaction(() => advance(id, update, now())),
    track, issue, verifyResolved,
    dashboard() {
      const issues = db.prepare('SELECT id FROM issues ORDER BY last_at DESC, id').all().map(({ id }) => issue(id));
      const totals = {
        reports: issues.reduce((sum, row) => sum + row.reports.length, 0),
        active: issues.filter(row => row.status !== 'Resolved').length,
        recurrence: issues.filter(row => row.status === 'Recurrence Reported').length,
        resolved: issues.filter(row => row.status === 'Resolved').length
      };
      issues.sort((a, b) => b.priority.score - a.priority.score || b.last_at.localeCompare(a.last_at));
      return { totals, issues };
    },
    close: () => db.close()
  };
}
