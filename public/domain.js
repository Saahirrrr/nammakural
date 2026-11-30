export const languages = {
  'en-IN': 'English',
  'ta-IN': 'தமிழ்',
  'hi-IN': 'हिन्दी'
};

export const departments = [
  'Public Works', 'Solid Waste Management', 'Water Supply', 'Stormwater and Drainage',
  'Street Lighting', 'Public Health', 'Ward Office'
];

export const categories = {
  'Garbage': 'Solid Waste Management',
  'Road damage': 'Public Works',
  'Water leakage': 'Water Supply',
  'Drainage': 'Stormwater and Drainage',
  'Streetlights': 'Street Lighting',
  'Sanitation': 'Public Health',
  'Other': 'Ward Office'
};

export const transitions = {
  'Submitted': ['Under Review', 'Assigned'],
  'Under Review': ['Assigned', 'In Progress', 'Resolved'],
  'Assigned': ['Under Review', 'In Progress', 'Resolved'],
  'In Progress': ['Under Review', 'Assigned', 'Resolved'],
  'Resolved': [],
  'Recurrence Reported': ['Under Review', 'Assigned', 'In Progress', 'Resolved']
};

export const scenarios = {
  'en-IN': 'There is a pothole near Lotus Nagar Bus Stop for three days.',
  'ta-IN': 'தாமரை நகர் பேருந்து நிறுத்தம் அருகே சாலையில் மூன்று நாட்களாக ஒரு பள்ளம் உள்ளது.',
  'hi-IN': 'कमल नगर बस स्टॉप के पास सड़क पर तीन दिनों से एक गड्ढा है।'
};

export const recurrenceSample = 'The pothole near Lotus Nagar Bus Stop has returned.';

const terms = {
  'Garbage': /garbage|rubbish|trash|कचरा|कूड़ा|குப்பை/iu,
  'Road damage': /potholes?|road damage|broken road|गड्ढ[ाेों]+|टूटी सड़क|பள்ளம்|பள்ளங்கள்|சாலை சேதம்/iu,
  'Water leakage': /water leak|burst pipe|leaking pipe|पानी.{0,12}(?:रिस|बह)|पाइप.{0,8}(?:टूट|लीक)|நீர் கசிவு|தண்ணீர் கசிவு|குழாய் உடை/iu,
  'Drainage': /drain|sewer|waterlog|नाली|जलभराव|வடிகால்|சாக்கடை/iu,
  'Streetlights': /street\s*light|स्ट्रीट लाइट|बत्ती|தெரு விளக்கு|தெருவிளக்கு/iu,
  'Sanitation': /public toilet|sanitation|शौचालय|கழிப்பறை/iu
};

const symptoms = [
  ['pothole', /potholes?|गड्ढ[ाेों]+|பள்ளம்|பள்ளங்கள்/iu],
  ['pile', /pil(?:e|ing)|accumulat|ढेर|தேங்கி/iu],
  ['blocked', /block|clog|जाम|அடை/iu],
  ['outage', /not working|broken|बंद|எரியவில்லை/iu],
  ['leak', /leak|burst|रिस|लीक|கசிவு/iu]
];

const lotus = /(?:lotus nagar bus stop|தாமரை நகர் பேருந்து நிறுத்தம்|कमल नगर बस स्टॉप)/giu;
const directional = /\b(?:opposite|behind|outside|inside|north|south|east|west|gate\s*\d+)\b|के सामने|के पीछे|எதிரே|பின்னால்/iu;

export function normalize(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]+/gu, ' ').trim();
}

export function locationKey(value) {
  return normalize(value.replace(lotus, 'Lotus Nagar Bus Stop'));
}

function getLocation(input) {
  const known = input.match(lotus)?.[0];
  if (known && !directional.test(input)) return known;
  const match = input.match(/\b(?:near|at|in front of|opposite|behind|outside)\s+([^.!?,\n]+?)(?=\s+(?:for|since|has|have|is|was|with)\b|[.!?,\n]|$)/iu)
    || input.match(/(?:^|[।,.]\s*|\s+(?:है|था)[। ]+)([^।,.\n]+?)\s+(?:के पास|के सामने|के पीछे|पर स्थित)/u)
    || input.match(/(?:^|[.!?,]\s*)([^.!?,\n]+?)\s+(?:அருகே|அருகில்|எதிரே)/u);
  if (!match) return known || '';
  const place = match[1].trim();
  if (/\b(?:opposite|behind|outside|in front of)\s/iu.test(match[0].slice(0, match[0].indexOf(match[1])))) {
    return match[0].trim();
  }
  return /के सामने|के पीछे|எதிரே/u.test(match[0]) ? match[0].trim() : place;
}

export function extract(input) {
  const description = input.trim();
  const detected = Object.entries(terms).filter(([, pattern]) => pattern.test(description)).map(([category]) => category);
  const duration = description.match(/\b(?:\d+|one|two|three|four|five|six|seven|several|a few|a)\s+(?:hours?|days?|weeks?|months?|years?)\b|[\p{L}\p{M}\p{N}]+\s+(?:घंट[ेों]+|दिन(?:ों)?|हफ़्त[ेों]+|सप्ताह|महीन[ेों]+)\s+से|[\p{L}\p{M}\p{N}]+\s+(?:மணி நேரமாக|நாட்களாக|வாரங்களாக|மாதங்களாக)/iu)?.[0] || '';
  const severity = /(?:injur(?:y|ed)|open manhole|dangerous|चोट|खतरा|காயம்|ஆபத்து)/iu.test(description) ? 'Elevated' : 'Standard';
  const location = getLocation(description);
  return {
    category: detected.length === 1 ? detected[0] : 'Other',
    description, location, duration, severity,
    needsCategory: detected.length !== 1,
    needsLocation: !location || !specific(location)
  };
}

function specific(value) {
  const words = locationKey(value).split(' ');
  return words.length > 1 && !/^(?:the )?(?:bus stop|road|street|market|school|park|temple|hospital|bus stand|main road|school gate|बस स्टॉप|பேருந்து நிறுத்தம்)$/iu.test(locationKey(value));
}

function nearbyDistance(a, b) {
  if ([a.lat, a.lon, b.lat, b.lon].some(value => value == null)) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function scoreMatch(report, issue, at, fromReference = false) {
  if (report.category !== issue.category || report.category === 'Other') return { score: 0, reasons: [] };

  const reasons = ['Same issue category'];
  const key = locationKey(report.location);
  const exact = key === issue.location_key && specific(report.location);
  const distance = nearbyDistance(report, issue);
  const close = distance <= 25;
  const conflicts = distance > 80 && Number.isFinite(distance);
  const directionalMismatch = key !== issue.location_key && (directional.test(key) || directional.test(issue.location_key));
  let score = 15;

  if (exact && !conflicts) {
    score += 64;
    reasons.push('Same specific landmark after multilingual normalisation');
  } else if (close && !directionalMismatch) {
    score += 45;
    reasons.push('Reported coordinates within 25 m');
  } else {
    return { score: 0, reasons: [] };
  }

  const descriptions = issue.descriptions || [];
  const normalized = normalize(report.description);
  const similar = descriptions.some(description => {
    if (normalized.length >= 15 && normalize(description) === normalized) return true;
    return symptoms.some(([, pattern]) => pattern.test(report.description) && pattern.test(description));
  });
  if (fromReference && exact) {
    score += 12;
    reasons.push('Follow-up from an existing report at this landmark');
  } else if (similar) {
    score += 12;
    reasons.push('Shared complaint wording or multilingual symptom');
  }
  if (Date.parse(at) - Date.parse(issue.last_at) <= 30 * 86400_000) {
    score += 5;
    reasons.push('Previous activity within 30 days');
  }
  return { score, reasons };
}

export function priority(status, reports, firstAt, now = new Date().toISOString()) {
  const reasons = [];
  let score = 0;
  if (reports.some(report => report.severity === 'Elevated')) {
    reasons.push('A report mentions a possible hazard');
    score += 2;
  }
  if (status === 'Recurrence Reported') {
    reasons.push('New evidence after an administrative resolution');
    score += 2;
  }
  const longDuration = /(?:weeks?|months?|years?|सप्ताह|महीन|வாரங்களாக|மாதங்களாக)/iu;
  if (status !== 'Resolved' && (reports.some(report => longDuration.test(report.duration))
      || Date.parse(now) - Date.parse(firstAt) >= 7 * 86400_000)) {
    reasons.push('Reported duration or issue history is at least a week');
    score++;
  }
  if (reports.length > 1) reasons.push('Multiple reports add evidence. Reporter identity is unverified');
  return { level: score >= 2 ? 'Elevated' : score === 1 ? 'Monitor' : 'Routine', score, reasons };
}
