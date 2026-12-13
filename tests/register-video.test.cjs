const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function video(id, overrides = {}) {
  return {
    seriesId: 'news', seriesName: '뉴스', contentId: 'news-' + id, episode: String(id).padStart(3, '0'),
    title: '제목 ' + id, subtitle: '', countryCode: null, publishedAt: '2026-12-13', duration: 69,
    videoUrl: 'media/' + id + '.mp4', thumbnailUrl: 'https://cdn.example.org/' + id + '.webp',
    relatedUrl: '/stories/', status: 'published', ...overrides
  };
}

// Exercise the actual CLI in an isolated directory. Never open the repository's feed.
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'databrew-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'videos'));
  fs.mkdirSync(path.join(root, 'scripts'));
  const script = 'scripts/register-video.cjs';
  fs.copyFileSync(path.join(__dirname, '..', script), path.join(root, script));
  const file = name => path.join(root, 'videos', name);
  return {
    read: (name = 'feed.json') => JSON.parse(fs.readFileSync(file(name), 'utf8')),
    write: (name, page) => fs.writeFileSync(file(name), JSON.stringify(page)),
    run(item, error) {
      fs.writeFileSync(path.join(root, 'item.json'), JSON.stringify(item));
      const result = spawnSync(process.execPath, [script, 'item.json'], { cwd: root, encoding: 'utf8' });
      assert.equal(result.status, error ? 1 : 0, result.stderr);
      if (error) assert.match(result.stderr, error);
    }
  };
}

test('preserves metadata, orders same-day registrations and makes replay a no-op', t => {
  const f = fixture(t);
  const first = video(1, { countryCode: 'CHE', country: '스위스', captionsUrl: 'media/sub.vtt', allowDownload: true,
    en: { country: 'Switzerland' }, relatedUrl: 'https://atlas.databrew.co.kr/#/country/CHE' });
  const second = video(2);
  const older = video(3, { publishedAt: '2026-12-12' });
  f.run(first);
  f.run(second);
  f.run(older);
  f.run(first);
  assert.deepEqual(f.read(), { items: [second, first, older], older: null });
});

test('rolls over eight-item pages and updates contentId across pages without duplicates', t => {
  const f = fixture(t);
  const items = Array.from({ length: 16 }, (_, i) => video(i + 1));
  f.write('feed.json', { items: items.slice(0, 8), older: 'feed-2.json' });
  f.write('feed-2.json', { items: items.slice(8), older: null });
  f.run(video(17));
  assert.deepEqual(f.read(), { items: [video(17), ...items.slice(0, 7)], older: 'feed-2.json' });
  assert.deepEqual(f.read('feed-2.json'), { items: items.slice(7, 15), older: 'feed-3.json' });
  assert.deepEqual(f.read('feed-3.json'), { items: [video(16)], older: null });
  const updated = video(16, { publishedAt: '2026-12-14', title: '수정' });
  f.run(updated);
  const all = [f.read(), f.read('feed-2.json'), f.read('feed-3.json')].flatMap(page => page.items);
  assert.deepEqual(all, [updated, video(17), ...items.slice(0, 15)]);
});

test('rejects invalid metadata and unsafe URLs before writing', t => {
  const f = fixture(t);
  const original = { items: [video(1)], older: null };
  f.write('feed.json', original);
  for (const [key, value] of [
    ['status', 'draft'], ['duration', 0], ['publishedAt', '2026-02-29'], ['countryCode', undefined],
    ['contentId', 'Episode 1'], ['relatedProjectId', 'not valid'],
    ['videoUrl', 'javascript:alert(1)'], ['thumbnailUrl', '//example.org/test.webp'],
    ['relatedUrl', 'http://example.org'], ['captionsUrl', '%2e%2e/file.vtt'], ['allowDownload', 'false']
  ]) f.run(video(2, { [key]: value }), new RegExp(key));
  assert.deepEqual(f.read(), original);
});

test('a 195-episode series keeps only eight records on the hub page', t => {
  const f = fixture(t);
  const previous = Array.from({length: 194}, (_, i) => video(194 - i));
  for (let i = 0; i < previous.length; i += 8) {
    const number = 1 + i / 8;
    f.write(i === 0 ? 'feed.json' : 'feed-' + number + '.json', {
      items: previous.slice(i, i + 8),
      older: i + 8 < previous.length ? 'feed-' + (number + 1) + '.json' : null
    });
  }
  f.run(video(195));
  const all = [];
  let file = 'feed.json';
  while (file) {
    const page = f.read(file);
    assert(page.items.length <= 8);
    all.push(...page.items);
    file = page.older;
  }
  assert.deepEqual(all, [video(195), ...previous]);
  assert.equal(f.read().items.length, 8);
});

test('fails safely on circular and out-of-directory page links', t => {
  const f = fixture(t);
  for (const older of ['feed.json', '../item.json']) {
    const original = { items: [video(1)], older };
    f.write('feed.json', original);
    f.run(video(2), /older page/);
    assert.deepEqual(f.read(), original);
  }
});
