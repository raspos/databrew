// node scripts/register-video.cjs path/to/metadata.json
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');

const directory = path.resolve(__dirname, '../videos');
const pageSize = 8;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function safeUrl(value) {
  if (!nonempty(value) || /[\s\\\u0000-\u001f]/.test(value)) return false;
  try {
    if (/^https:\/\/[^/]/i.test(value)) {
      const url = new URL(value);
      return !url.username && !url.password;
    }
    const local = decodeURIComponent(value.split(/[?#]/)[0]);
    return !!local && !local.startsWith('//') && !/[:\\\u0000-\u001f]/.test(local)
      && !local.split('/').includes('..');
  } catch {
    return false;
  }
}

function validate(item) {
  function requireField(valid, field) {
    if (!valid) throw new Error('Invalid video metadata: ' + field);
  }
  requireField(item && typeof item === 'object' && !Array.isArray(item), 'object');
  for (const key of ['seriesId', 'seriesName', 'contentId', 'title']) requireField(nonempty(item[key]), key);
  // Analytics discards identifiers outside this format.
  for (const key of ['contentId', 'relatedProjectId']) {
    if (key in item) requireField(/^[a-z0-9][a-z0-9_-]{0,99}$/.test(item[key]), key);
  }
  requireField(nonempty(item.episode) || (Number.isSafeInteger(item.episode) && item.episode > 0), 'episode');
  requireField(typeof item.subtitle === 'string', 'subtitle');
  requireField(item.countryCode === null ||
    (typeof item.countryCode === 'string' && /^[A-Z]{2,3}$/.test(item.countryCode)), 'countryCode');
  const date = item.publishedAt;
  requireField(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date, 'publishedAt');
  requireField(Number.isSafeInteger(item.duration) && item.duration > 0, 'duration');
  requireField(item.status === 'published', 'status');
  for (const key of ['videoUrl', 'thumbnailUrl', 'relatedUrl']) requireField(safeUrl(item[key]), key);
  if ('captionsUrl' in item) requireField(safeUrl(item.captionsUrl), 'captionsUrl');
  if ('allowDownload' in item) requireField(typeof item.allowDownload === 'boolean', 'allowDownload');
  for (const key of ['country', 'relatedLabel', 'relatedProjectId']) {
    if (key in item) requireField(nonempty(item[key]), key);
  }
  if ('en' in item) requireField(item.en && typeof item.en === 'object' && !Array.isArray(item.en)
    && Object.values(item.en).every(value => typeof value === 'string'), 'en');
}

function register(item) {
  validate(item);
  const pages = [];
  const items = [];
  const ids = new Set();
  let name = 'feed.json';
  while (name !== null) {
    if (pages.length && (typeof name !== 'string' || !/^feed-\d+\.json$/.test(name) || pages.includes(name))) {
      throw new Error('Invalid or circular older page: ' + name);
    }
    const file = path.join(directory, name);
    if (!pages.length && !fs.existsSync(file)) break;
    const page = read(file);
    if (!Array.isArray(page.items)) throw new Error('Invalid feed: ' + name);
    for (const entry of page.items) {
      validate(entry);
      if (ids.has(entry.contentId)) throw new Error('Duplicate contentId: ' + entry.contentId);
      ids.add(entry.contentId);
      items.push(entry);
    }
    pages.push(name);
    name = page.older;
  }

  const index = items.findIndex(entry => entry.contentId === item.contentId);
  if (index >= 0 && isDeepStrictEqual(items[index], item)) return;
  if (index >= 0) items.splice(index, 1);
  items.unshift(item);
  // Stable sort keeps the latest registration first for equal publication dates.
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const count = Math.ceil(items.length / pageSize);
  while (pages.length < count) {
    const next = pages.length ? 'feed-' + (pages.length + 1) + '.json' : 'feed.json';
    if (fs.existsSync(path.join(directory, next))) throw new Error('Unlinked feed file: ' + next);
    pages.push(next);
  }
  // Create older pages before publishing their links.
  for (let i = count - 1; i >= 0; i--) {
    const page = { items: items.slice(i * pageSize, (i + 1) * pageSize), older: i + 1 < count ? pages[i + 1] : null };
    const file = path.join(directory, pages[i]);
    const json = JSON.stringify(page, null, 2) + '\n';
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== json) fs.writeFileSync(file, json);
  }
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node scripts/register-video.cjs path/to/metadata.json');
  register(read(process.argv[2]));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
