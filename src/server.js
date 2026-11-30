import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppError, openStore } from './store.js';
import { categories, departments, languages, transitions } from '../public/domain.js';

const assetTypes = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/voice.js': ['voice.js', 'text/javascript'],
  '/domain.js': ['domain.js', 'text/javascript'],
  '/styles.css': ['styles.css', 'text/css']
};
const assets = new Map(Object.entries(assetTypes).map(([route, [filename, type]]) => [
  route, { type: type + '; charset=utf-8', contents: readFileSync(new URL('../public/' + filename, import.meta.url)) }
]));
const headers = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), geolocation=()',
  'Cache-Control': 'no-store'
};

function reply(res, status, data, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { ...headers, 'Content-Type': type });
  res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
}

function clean(value, label, max, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new AppError(label + ' must ' + (required ? 'contain 1–' : 'be at most ') + max + ' characters.');
  }
  return value.trim();
}

function oneOf(value, values, label) {
  if (!values.includes(value)) throw new AppError('Choose a valid ' + label + '.');
  return value;
}

function complaint(body) {
  if (body.confirmed !== true) throw new AppError('Explicit confirmation is required.');
  const requestId = clean(body.requestId, 'Request ID', 36);
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId)) throw new AppError('Invalid request ID.');
  if (body.followupId != null && (typeof body.followupId !== 'string' || !/^NK-[A-F\d]{16}$/.test(body.followupId))) {
    throw new AppError('Invalid follow-up reference.');
  }
  if (typeof body.demo !== 'boolean') throw new AppError('Choose whether this is a fictional report.');
  const hasCoordinates = body.lat != null || body.lon != null;
  if (hasCoordinates && (!Number.isFinite(body.lat) || !Number.isFinite(body.lon) || Math.abs(body.lat) > 90 || Math.abs(body.lon) > 180)) {
    throw new AppError('Invalid coordinates.');
  }
  return {
    requestId, demo: body.demo, followupId: body.followupId,
    lat: body.lat ?? null, lon: body.lon ?? null,
    language: oneOf(body.language, Object.keys(languages), 'language'),
    source: oneOf(body.source, ['voice', 'text', 'sample'], 'input source'),
    category: oneOf(body.category, Object.keys(categories), 'category'),
    severity: oneOf(body.severity, ['Standard', 'Elevated'], 'severity'),
    transcript: clean(body.transcript, 'Transcript', 2000),
    description: clean(body.description, 'Description', 2000),
    location: clean(body.location, 'Location', 180),
    duration: clean(body.duration, 'Duration', 80, false)
  };
}

async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw new AppError('Expected JSON.', 415);
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new AppError('Cross-site requests are blocked.', 403);
  if (req.headers.origin) {
    let origin;
    try { origin = new URL(req.headers.origin); } catch { throw new AppError('Invalid origin.', 403); }
    if (origin.host !== req.headers.host) throw new AppError('Cross-site requests are blocked.', 403);
  }

  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes <= 24_000) chunks.push(chunk);
  }
  if (bytes > 24_000) throw new AppError('Request too large.', 413);
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new AppError('Invalid JSON object.');
  }
}

export function createApp(store) {
  return createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      const method = req.method;
      const asset = assets.get(pathname);
      if (method === 'GET' && asset) return reply(res, 200, asset.contents, asset.type);
      if (method === 'GET' && pathname === '/health') return reply(res, 200, { ok: true });
      if (method === 'GET' && pathname === '/api/issues') return reply(res, 200, store.dashboard());
      if (method === 'POST' && pathname === '/api/reports') return reply(res, 201, store.create(complaint(await readJson(req))));
      const reference = pathname.match(/^\/api\/reports\/(NK-[A-F\d]{16})(\/verify)?$/i);
      if (method === 'GET' && reference && !reference[2]) return reply(res, 200, store.track(reference[1].toUpperCase()));
      if (method === 'POST' && reference?.[2]) {
        await readJson(req);
        return reply(res, 200, store.verifyResolved(reference[1].toUpperCase()));
      }
      const issue = pathname.match(/^\/api\/issues\/(CI-[A-F\d]{16})$/i);
      if (method === 'GET' && issue) return reply(res, 200, store.issue(issue[1].toUpperCase()));
      if (method === 'PATCH' && issue) {
        const body = await readJson(req);
        return reply(res, 200, store.advance(issue[1].toUpperCase(), {
          status: oneOf(body.status, Object.keys(transitions), 'status'),
          department: body.department ? oneOf(body.department, departments, 'department') : '',
          note: clean(body.note ?? '', 'Resolution note', 500, false)
        }));
      }
      throw new AppError('Page or endpoint not found.', 404);
    } catch (error) {
      if (!(error instanceof AppError)) console.error('Request failed:', error.name);
      if (!res.destroyed) reply(res, error.status || 500, { error: error.status ? error.message : 'Something went wrong. Please try again.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const dir = resolve(process.env.DATA_DIR || 'data');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const store = openStore(resolve(dir, 'civic.sqlite'), { seed: process.env.SEED_DEMO !== '0' });
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const app = createApp(store);
  app.listen(port, host, () => console.log('NammaKural available at http://' + host + ':' + port));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close(() => store.close()));
}
