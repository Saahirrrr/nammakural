CREATE TABLE issues (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  location_key TEXT NOT NULL,
  lat REAL CHECK (lat BETWEEN -90 AND 90),
  lon REAL CHECK (lon BETWEEN -180 AND 180),
  status TEXT NOT NULL CHECK (status IN ('Submitted','Under Review','Assigned','In Progress','Resolved','Recurrence Reported')),
  department TEXT,
  first_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  suggested_issue TEXT REFERENCES issues(id),
  suggestion TEXT,
  fictional INTEGER NOT NULL CHECK (fictional IN (0,1))
) STRICT;
CREATE INDEX issues_lookup ON issues (category, fictional, last_at);
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  request_id TEXT UNIQUE,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  language TEXT NOT NULL CHECK (language IN ('en-IN','hi-IN','ta-IN')),
  transcript TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  duration TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Standard','Elevated')),
  source TEXT NOT NULL CHECK (source IN ('voice','text','sample','seed')),
  confirmed INTEGER NOT NULL CHECK (confirmed = 1),
  lat REAL CHECK (lat BETWEEN -90 AND 90),
  lon REAL CHECK (lon BETWEEN -180 AND 180),
  created_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  rationale TEXT NOT NULL
) STRICT;
CREATE INDEX reports_issue ON reports (issue_id, created_at);
CREATE TABLE events (
  seq INTEGER PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL,
  report_id TEXT REFERENCES reports(id)
) STRICT;
CREATE INDEX events_issue ON events (issue_id, seq);
CREATE TABLE metadata (key TEXT PRIMARY KEY) STRICT;
