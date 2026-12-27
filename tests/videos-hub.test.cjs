// Run with Playwright and Chromium installed. All HTTP responses are supplied in memory.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const dir = path.join(__dirname, '..', 'videos');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}
const check = (name, fn) => test(name, { skip: !chromium && 'Requires Playwright' }, fn);
const media = 'media/atlas_001_switzerland';
function item(id, series = 'atlas', overrides = {}) {
  return {
    seriesId: series, seriesName: series === 'atlas' ? '어른들의 사회과부도' : '국뽕의 과학',
    contentId: series + '-' + id, episode: id, title: series + ' 영상 ' + id,
    status: 'published', publishedAt: '2026-12-16', duration: 69, allowDownload: true,
    videoUrl: media + '.mp4', thumbnailUrl: media + '.webp', captionsUrl: media + '.vtt',
    relatedUrl: 'https://atlas.databrew.co.kr/', relatedProjectId: 'sahoegwabudo', ...overrides
  };
}
const body = `<!doctype html><html lang="ko"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>*{box-sizing:border-box}body{margin:20px}#videos{max-width:560px}</style>
  <link rel="stylesheet" href="videos/hub.css">
  <section id="videos" hidden><p class="stories-sub"></p><article class="video-latest"></article>
    <button class="video-all" aria-haspopup="dialog">전체 영상 보기</button>
  </section><script src="videos/hub.js"></script></html>`;
let browser;
test.before(async () => {
  if (chromium) browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
test.after(async () => { if (browser) await browser.close(); });

async function load(t, pages, preview) {
  const page = await browser.newPage({ viewport: { width: 1190, height: 910 } });
  t.after(() => page.close());
  page.setDefaultTimeout(7000);
  const requests = [];
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  t.after(() => assert.deepEqual(errors, []));
  await page.addInitScript(items => {
    window.__videosPreview = items;
    window.trace = [];
    window.__databrewAnalytics = { track: (...args) => window.trace.push(args) };
  }, preview);
  if (!pages) {
    await page.goto(pathToFileURL(path.join(dir, '..', 'VIDEOS.md')).href);
    await page.setContent(body);
  } else {
    await page.route('**/*', route => {
      const pathName = new URL(route.request().url()).pathname;
      if (route.request().url() === 'https://videos.databrew.co.kr/') return route.fulfill({ contentType: 'text/html', body: 'Videos' });
      if (pathName === '/') return route.fulfill({ contentType: 'text/html', body });
      const file = pathName.replace(/^\/videos\//, '');
      requests.push(file);
      if (pages[file]) return route.fulfill({ json: pages[file] });
      if (file === 'index.html') return route.fulfill({ contentType: 'text/html', body: 'Videos' });
      const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range || '');
      if (file === media + '.mp4' && range) {
        const data = fs.readFileSync(path.join(dir,file));
        const from = Number(range[1]), to = Math.min(Number(range[2] || data.length-1),data.length-1);
        return route.fulfill({ status:206, contentType:'video/mp4', body:data.subarray(from,to+1),
          headers:{'accept-ranges':'bytes','content-range':'bytes ' + from + '-' + to + '/' + data.length} });
      }
      if (['hub.js','hub.css',media+'.mp4',media+'.webp',media+'.vtt'].includes(file)) {
        return route.fulfill({ path: path.join(dir, file) });
      }
      return route.fulfill({status:404});
    });
    await page.goto('https://test.invalid/');
  }
  await page.locator('#videos').waitFor();
  return { page, requests };
}

check('prefers distinct series, filters previews on HTTPS, opens a synced and keyboard-accessible player', async t => {
  const preview = item(9,'ranked',{status:'preview',publishedAt:undefined});
  const { page, requests } = await load(t, {
    'feed.json': { items: [preview, item(8,'ranked',{publishedAt:'2026-02-30'}),item(4),item(3)], older:'feed-2.json' },
    'feed-2.json': { items: [item(2),item(1,'ranked')], older:'feed-3.json' }
  }, [preview]);
  assert.deepEqual(await page.locator('.video-title').allTextContents(), ['atlas 영상 4','ranked 영상 1']);
  assert.deepEqual(requests.filter(f => f.includes('feed')), ['feed.json','feed-2.json']);
  assert.ok(!requests.some(f => /\.(mp4|vtt)$/.test(f)));
  const first = page.locator('.video-title').first();
  await first.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name:'atlas 영상 4' }).waitFor();
  await page.locator('.video-cue[aria-current]').waitFor();
  assert.ok(await page.locator('.video-cue').count() > 3);
  const video = page.locator('video');
  const script = page.locator('.video-transcript');
  assert.ok((await video.boundingBox()).x < (await script.boundingBox()).x);
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2 || document.querySelector('video').error);
  assert.equal(await video.evaluate(v => v.error?.message || ''), '');
  await page.locator('.video-cue').nth(2).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime >= 7);
  assert.equal(await page.locator('.video-cue').nth(2).getAttribute('aria-current'), 'true');
  assert.ok(await page.locator('a.video-download').getAttribute('href'));
  await page.locator('a.video-related').evaluate(link => {
    link.addEventListener('click', e => e.preventDefault()); link.click();
  });
  assert.deepEqual(await page.evaluate(() => trace.map(event => event[1].feature_id)), ['video_play','video_related']);
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await first.evaluate(b => b === document.activeElement), true);
  await page.locator('.video-all').click();
  await page.waitForURL('https://videos.databrew.co.kr/');
});

check('only one series, paginated fallback, no duplicates or loops, two covers even on phones', async t => {
  const { page, requests } = await load(t, {
    'feed.json': {items:[item(4)],older:'feed-2.json'},
    'feed-2.json': {items:[item(4),item(3),item(2)],older:'feed-2.json'}
  });
  assert.deepEqual(await page.locator('.video-title').allTextContents(), ['atlas 영상 4','atlas 영상 3']);
  assert.equal(requests.filter(f => f === 'feed-2.json').length,1);
  for (const width of [320,390,520,600,1024]) {
    await page.setViewportSize({width,height:800});
    const [a,b] = await page.locator('.video-poster').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()));
    assert.equal(a.y,b.y);
    assert.ok(a.width >= 90 && a.right < b.left && b.right <= width);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

check('injected local review copy can use undated previews with inline captions', async t => {
  const draft = {status:'preview',publishedAt:undefined,cues:[{start:0,end:2,text:'첫 줄'},{start:2,end:6,text:'둘째 줄'}]};
  const { page } = await load(t, null, [item(1,'ranked',draft),item(4,'atlas',draft)]);
  assert.equal(await page.locator('.video-open').count(),2);
  assert.equal(await page.locator('.video-date').count(),0);
  await page.setViewportSize({width:375,height:812});
  await page.locator('.video-title').first().click();
  await page.locator('.video-cue').nth(1).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime >= 2);
  assert.match(await page.locator('[aria-current]').innerText(),/둘째 줄/);
  const link = await page.locator('.video-related').boundingBox();
  assert.ok(link.y + link.height <= 812);
  await page.locator('.video-close').click();
  await page.locator('dialog').waitFor({state:'detached'});
});

test('legacy video entry preserves episode links and safe campaign tags without moving QA traffic', () => {
  const page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const base = 'https://databrew.co.kr/videos/';
  const target = 'https://videos.databrew.co.kr/';
  assert.ok(page.includes('<link rel="canonical" href="' + target + '">'));
  const code = page.split('<script id="legacy-video-route">')[1].split('</script>')[0];
  function destination(href, debug = false) {
    let next;
    const location = new URL(href, base);
    location.replace = url => { next = url; };
    require('node:vm').runInNewContext(code, {
      location, URL, URLSearchParams, sessionStorage: { getItem: () => debug ? '1' : null }
    });
    return next;
  }
  assert.equal(destination(base), target);
  assert.equal(destination('index.html?utm_source=threads&code=private&utm_medium=social#ranked-001'),
               target + '?utm_source=threads&utm_medium=social#ranked-001');
  assert.equal(destination('?utm_term=user%40example.com&next=https://example.org#access_token=test'), target);
  for (const entry of fs.readdirSync(dir).filter(n => /^feed(?:-\d+)?\.json$/.test(n))) {
    for (const item of JSON.parse(fs.readFileSync(path.join(dir, entry), 'utf8')).items) {
      if (item.status === 'published') assert.equal(destination('#' + item.contentId), target + '#' + item.contentId);
    }
  }
  for (const uri of ['?qa=1','?databrew_debug=1','?preview','?databrew_qa=1','?debug_mode=1','?admin=1','?debug=1','?gtm_debug=1','?utm_source=web&DEBUG_MODE=1','feed.json','media/demo.mp4','http://localhost/videos/',target]) {
    assert.equal(destination(uri), undefined);
  }
  assert.equal(destination(base, true), undefined);
});
