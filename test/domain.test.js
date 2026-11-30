import test from 'node:test';
import assert from 'node:assert/strict';
import { extract, locationKey, scoreMatch, priority, scenarios } from '../public/domain.js';

const at = '2026-11-30T12:00:00Z';
const english = extract(scenarios['en-IN']);
const issue = {
  category: english.category, location_key: locationKey(english.location), last_at: at,
  descriptions: [english.description], lat: 13, lon: 80
};

test('extracts supported examples without replacing the original language', () => {
  for (const example of Object.values(scenarios)) {
    const data = extract(example);
    assert.equal(data.category, 'Road damage');
    assert.equal(locationKey(data.location), 'lotus nagar bus stop');
    assert.ok(data.duration);
    assert.equal(data.description, example);
    assert.equal(data.needsLocation, false);
  }
});

test('missing and vague information prompts review', () => {
  assert.equal(extract('There is a pothole').needsLocation, true);
  assert.equal(extract('There is a pothole near the bus stop').needsLocation, true);
  assert.equal(extract('There is a problem near Lotus Nagar Bus Stop.').needsCategory, true);
  assert.equal(extract('There is garbage and a broken road.').needsCategory, true);
});

test('specific cross-language reports score above threshold, broad word overlap does not', () => {
  const hindi = extract(scenarios['hi-IN']);
  assert.equal(scoreMatch(hindi, issue, at).score, 96);
  assert.equal(scoreMatch({ ...hindi, category: 'Drainage' }, issue, at).score, 0);
  assert.equal(scoreMatch({ ...hindi, description: 'Road surface needs repair' }, issue, at).score, 84);
  assert.equal(scoreMatch({ ...hindi, description: 'Still broken' }, issue, at, true).score, 96);
});

test('keeps different nearby issues separate and flags uncertain proximity', () => {
  const nearby = { ...english, lat: 13.0001, lon: 80 };
  assert.equal(scoreMatch({ ...nearby, location: 'Behind Lotus Nagar Bus Stop' }, issue, at).score, 0);
  assert.equal(scoreMatch({ ...nearby, location: 'Fern Nagar Bus Stop' }, issue, at).score, 77);
  assert.equal(scoreMatch({ ...nearby, lat: 13.002 }, issue, at).score, 0);
  const generic = { ...issue, location_key: 'bus stop', lat: null, lon: null };
  assert.equal(scoreMatch({ ...english, location: 'Bus stop' }, generic, at).score, 0);
});

test('priority is driven by evidence, age and recurrence, not raw report count', () => {
  const report = { duration: 'three days', severity: 'Standard' };
  assert.equal(priority('Submitted', Array(10).fill(report), at, at).level, 'Routine');
  assert.equal(priority('Assigned', [{ ...report, duration: 'two weeks' }], at, at).level, 'Monitor');
  assert.equal(priority('Submitted', [{ ...report, severity: 'Elevated' }], at, at).level, 'Elevated');
  assert.equal(priority('Recurrence Reported', [report], at, at).level, 'Elevated');
});
