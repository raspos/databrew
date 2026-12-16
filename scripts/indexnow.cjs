'use strict';
// On a main push compare the published Stories against this push's immutable
// base. Neither a new template nor the first installation submits old URLs.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const {setTimeout: delay} = require('node:timers/promises');
const seo = require('./search-discovery.js');

const host = 'databrew.co.kr';
const base = 'https://' + host + '/';
const endpoint = 'https://searchadvisor.naver.com/indexnow';
const normalize = s => s.replace(/\r\n/g, '\n');
const read = p => normalize(fs.readFileSync(p, 'utf8'));
const git = (...args) => normalize(execFileSync('git', args, {encoding:'utf8', maxBuffer:8*1024*1024}));
const isStory = a => (!a.status || a.status === 'published') && !a.draft && !a.unlisted && !a.noindex;
const fingerprint = (a, html) => JSON.stringify([a.title, a.summary, a.author || a.outlet,
  a.representative?.path, seo.body(html).replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, '')
    .replace(/\s+/g, ' ').trim()]);

function changed(entries, old, files, prior, current=read) {
  const published = seo.rows(entries).filter(isStory);
  const previous = new Map(seo.rows(old).filter(isStory).map(a => [a.url, a]));
  const selected = new Map();
  for (const a of published) {
    seo.validate(a);
    const p = a.url + 'index.html';
    const prev = previous.get(a.url);
    const media = files.some(f => f === a.representative.path ||
      (f.startsWith(a.url) && /\.(?:png|webp|jpe?g|svg|gif|avif)$/i.test(f) && current(p).includes(f.slice(a.url.length))));
    if (!prev || media || ((files.includes(p) || files.includes('articles.json')) &&
        fingerprint(a, current(p)) !== fingerprint(prev, prior(p)))) selected.set(a.url, a);
  }
  return [...selected.values()];
}

// The editor uploads images, HTML and Markdown as individual commits, then
// saves articles.json. Compare that final push against the pre-save revision,
// not merely against the preceding Markdown upload. Ignore automatic NOW commits.
function publicationBase(subject, before, history) {
  if (!subject.startsWith('CMS:')) return before;
  if (!/^CMS: 기사 (추가|수정) - /.test(subject)) return null;
  let base = before;
  for (const [sha, message] of history()) {
    if (!/^CMS: (사진 |기사 페이지 |기사 원본 )/.test(message)) return base;
    base = sha + '^';
  }
  throw Error('Cannot establish a safe pre-publication revision');
}

function fromPush(before) {
  assert.match(before, /^(?!0{40}$)[a-f0-9]{40}$/);
  git('merge-base', '--is-ancestor', before, 'HEAD');
  before = publicationBase(git('log', '-1', '--format=%s').trim(), before, () =>
    git('log', '--first-parent', '-100', '--format=%H%x09%s', before, '--', 'articles', 'articles.json')
      .trim().split('\n').map(line => line.split('\t')));
  if (!before) return [];
  const files = git('diff', '--name-only', '--no-renames', '--diff-filter=AM', before, 'HEAD',
    '--', 'articles.json', 'articles', 'shots').trim().split('\n');
  const prior = path => git('show', before + ':' + path);
  return changed(JSON.parse(read('articles.json')), JSON.parse(prior('articles.json')), files, prior);
}

async function get(path) {
  assert.ok(!path.includes('..') && /^[a-zA-Z0-9_.-][a-zA-Z0-9_./-]*$/.test(path), 'Unsafe public path');
  const res = await fetch(base + path, {redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000)});
  if (res.status !== 200) throw Object.assign(Error('Public GET HTTP ' + res.status), {code:res.status});
  if (/\b(noindex|none)\b/i.test(res.headers.get('x-robots-tag') || '')) throw Error('Indexing blocked by header');
  return normalize(await res.text());
}

function validatePage(a, html, sitemap) {
  const url = base + a.url;
  assert.ok(sitemap.includes('<loc>' + url + '</loc><lastmod>' + (a.updated || a.date) + '</lastmod>'), 'Missing canonical in deployed sitemap');
  const canonical = [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)];
  assert.ok(canonical.length === 1 && /\bhref=["']([^"']+)["']/i.exec(canonical[0][0])?.[1] === url,
    'Missing or unexpected canonical');
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (/\bname=["'](?:robots|yeti|naverbot)["']/i.test(tag) && /\b(?:noindex|none)\b/i.test(tag))
      throw Error('Indexing blocked by meta');
  }
  return url;
}

async function verify(entries, key, request=get, expected=read) {
  if ((await request(key + '.txt')).trim() !== key) throw Error('IndexNow proof differs');
  if (!entries.length) return [];
  // A changed crawl policy requires review. The current hub explicitly allows all.
  const robots = (await request('robots.txt')).split('\n')
    .map(line => line.split('#')[0].toLowerCase().replace(/\s/g, ''))
    .filter(line => line && !line.startsWith('sitemap:'));
  assert.deepEqual(robots, ['user-agent:*', 'allow:/'], 'Review production crawl policy before notifying');
  const sitemap = await request('sitemap.xml');
  const urls = new Set();
  for (const article of entries) {
    seo.validate(article);
    const html = await request(article.url);
    if (html !== expected(article.url + 'index.html')) throw Error('Pages HTML differs from release');
    urls.add(validatePage(article, html, sitemap));
  }
  return [...urls];
}

async function submit(urls, key, send=fetch) {
  if (!urls.length) return 'IndexNow · proof verified, no editorial changes, no request';
  assert.ok(urls.length <= 10000 && urls.every(url => /^https:\/\/databrew\.co\.kr\/articles\/[\w-]+\/$/.test(url)),
    'Disallowed batch');
  const res = await send(endpoint, {method:'POST', redirect:'error', signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json; charset=utf-8'}, body:JSON.stringify({host,key,urlList:urls})});
  if (![200,202].includes(res.status)) throw Error('IndexNow HTTP ' + res.status + ', no automatic resubmission');
  return 'IndexNow · HTTP ' + res.status + (res.status === 202 ? ' · key check pending' : ' · received') +
    ' · indexing unconfirmed\n' + urls.join('\n');
}

// A successful Pages deployment of this commit or its successor is a
// prerequisite. A workflow success alone says nothing about the live HTML.
function pagesReady() {
  const api = path => JSON.parse(execFileSync('gh', ['api', 'repos/raspos/databrew/' + path], {encoding:'utf8'}));
  const deployments = api('deployments?environment=github-pages&per_page=5');
  for (const d of deployments) {
    if (!Number.isSafeInteger(d.id) || !/^[0-9a-f]{40}$/.test(d.sha)) continue;
    if (d.sha !== process.env.GITHUB_SHA) {
      const relation = api('compare/' + process.env.GITHUB_SHA + '...' + d.sha + '?per_page=1');
      if (relation.status !== 'ahead') continue;
    }
    const [latest] = api('deployments/' + d.id + '/statuses?per_page=1');
    if (latest?.state === 'success') return true;
  }
  return false;
}

async function main() {
  const {BEFORE, NAVER_INDEXNOW_KEY='', GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_REPOSITORY} = process.env;
  assert.ok(GITHUB_REPOSITORY === 'raspos/databrew' && GITHUB_EVENT_NAME === 'push' &&
    GITHUB_REF === 'refs/heads/main', 'Main pushes only');
  const entries = fromPush(BEFORE);
  console.log('Changed public Stories:', entries.length);
  const key = NAVER_INDEXNOW_KEY.trim();
  if (!key) {
    console.log('::warning::IndexNow paused. Production ownership proof not configured. No request sent.');
    return;
  }
  if (!/^[0-9a-f]{48}$/.test(key)) throw Error('Invalid ownership proof format');
  if (entries.length) {
    assert.match(process.env.GITHUB_SHA, /^[a-f0-9]{40}$/);
    for (let i = 0; !pagesReady(); i++) {
      if (i === 10) throw Error('Pages deployment not confirmed');
      await delay(15000);
    }
  }
  let urls;
  // Legacy Pages deploys independently. Wait only for read-only site checks, never repeat a POST.
  for (let i = 0; i <= 8; i++) {
    try {
      urls = await verify(entries, key);
      break;
    } catch (err) {
      if (i === 8 || [401,403,429].includes(err.code)) throw err;
      await delay(15000);
    }
  }
  console.log(await submit(urls, key));
}

module.exports = {publicationBase, changed, fromPush, validatePage, verify, submit};
if (require.main === module) main().catch(err => {
  console.error('IndexNow ·', err.message.replace(/[a-f0-9]{48}/ig, '[redacted]'));
  process.exitCode = 1;
});
