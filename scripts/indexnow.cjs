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
// The proof response contains the key. Request logs must not contain it.
const proofPath = key => 'articles/indexnow-' + require('node:crypto').createHash('sha256')
  .update('databrew:stories:' + key).digest('hex') + '.txt';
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
  if (!/^articles\/indexnow-[0-9a-f]{64}\.txt$/.test(path) && /\b(noindex|none)\b/i.test(res.headers.get('x-robots-tag') || '')) throw Error('Indexing blocked by header');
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

// A proxied GitHub Pages response can add one Cloudflare RUM script immediately
// before </body>. Keep every byte of the release intact, including all analytics tags.
function releaseMatches(html, release) {
  if (html === release) return true;
  const at = release.lastIndexOf('</body>');
  const extra = html.length - release.length;
  if (at < 0 || extra < 1 || extra > 640 ||
      !html.startsWith(release.slice(0,at)) || !html.endsWith(release.slice(at))) return false;
  const tag = html.slice(at,at+extra);
  return /^<script type="module" src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/v[a-f0-9]{24,96}" integrity="sha(?:256|384|512)-[a-zA-Z0-9+/]{42,88}={0,2}" data-cf-beacon='\{"version":"[0-9.]+","token":"[0-9a-f]{32}","r":1,"spa":2\}' crossorigin="anonymous"><\/script>\n?$/.test(tag);
}

async function verify(entries, key, request=get, expected=read) {
  if ((await request(proofPath(key))).trim() !== key) throw Error('IndexNow proof differs');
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
    if (!releaseMatches(html, expected(article.url + 'index.html'))) throw Error('Pages HTML differs from release');
    urls.add(validatePage(article, html, sitemap));
  }
  return [...urls];
}

async function submit(urls, key, send=fetch) {
  if (!urls.length) return 'IndexNow · proof verified, no editorial changes, no request';
  assert.ok(urls.length <= 10000 && urls.every(url => /^https:\/\/databrew\.co\.kr\/articles\/[\w-]+\/$/.test(url)),
    'Disallowed batch');
  const res = await send(endpoint, {method:'POST', redirect:'error', signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json; charset=utf-8'}, body:JSON.stringify({host,key,keyLocation:base+proofPath(key),urlList:urls})});
  if (![200,202].includes(res.status)) throw Error('IndexNow HTTP ' + res.status + ', no automatic resubmission');
  return 'IndexNow · HTTP ' + res.status + (res.status === 202 ? ' · key check pending' : ' · received') +
    ' · indexing unconfirmed\n' + urls.join('\n');
}

// A successful Pages deployment of this commit or its successor is a
// prerequisite. A workflow success alone says nothing about the live HTML.
function pagesReady() {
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

// A manual recovery is bound to one previously paused main push. Do not
// accept hand-entered URLs or backfill a list from the sitemap.
function recover(runId, runNumber, api, log, compare=missedStories) {
  if (!/^[1-9]\d{0,18}$/.test(runId) || !/^[1-9]\d*$/.test(runNumber)) throw Error('Invalid run reference');
  const run = api('actions/runs/' + runId);
  if (run.event !== 'push' || run.head_branch !== 'main' || run.path !== '.github/workflows/indexnow.yml' ||
      run.head_repository?.full_name !== 'raspos/databrew' || run.run_attempt !== 1 || run.status !== 'completed' ||
      !/^[0-9a-f]{40}$/.test(run.head_sha)) throw Error('Expected a completed original Stories push');
  const list = api('actions/workflows/indexnow.yml/runs?event=workflow_dispatch&per_page=100');
  if (list.total_count > list.workflow_runs.length || list.workflow_runs.some(item =>
    item.run_number < Number(runNumber) && item.display_title === 'Resume Stories ' + runId))
    throw Error('Previous recovery or incomplete history. No resubmission.');
  const lines = log(runId);
  const counts = [...lines.matchAll(/Changed public Stories: (\d+)/g)];
  if (counts.length !== 1 || !lines.includes('IndexNow paused. Production ownership proof not configured. No request sent.') ||
      /IndexNow (?:· )?HTTP|IndexNow POST started/.test(lines)) throw Error('No unambiguous paused receipt');
  const entries = compare(run.head_sha);
  if (!entries.length || entries.length !== Number(counts[0][1])) throw Error('Paused batch and published revision differ');
  return entries;
}

function missedStories(sha) {
  git('merge-base','--is-ancestor',sha,'HEAD');
  const before = git('rev-parse',sha+'^').trim();
  const snapshot = ref => file => git('show',ref+':'+file);
  const previous = snapshot(before), published = snapshot(sha);
  const files = git('diff','--name-only','--no-renames','--diff-filter=AM',before,sha,'--','articles.json','articles','shots').trim().split('\n');
  const entries = changed(JSON.parse(published('articles.json')),JSON.parse(previous('articles.json')),files,previous,published);
  const current = seo.rows(JSON.parse(read('articles.json'))).filter(isStory);
  for (const a of entries) {
    const live = current.find(item => item.url === a.url);
    if (!live || JSON.stringify(live) !== JSON.stringify(a) ||
        git('diff','--name-only',sha,'HEAD','--',a.url,a.representative.path).trim())
      throw Error('Publication changed after the paused notification');
  }
  return entries;
}

const api = route => JSON.parse(execFileSync('gh', ['api', 'repos/raspos/databrew/' + route], {encoding:'utf8'}));
const logs = id => execFileSync('gh', ['run','view',id,'--repo','raspos/databrew','--log'],
  {encoding:'utf8', maxBuffer:2*1024*1024});

async function main() {
  const {BEFORE, NAVER_INDEXNOW_KEY='', GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_REPOSITORY,
    GITHUB_RUN_ATTEMPT, GITHUB_RUN_NUMBER, PAUSED_RUN=''} = process.env;
  assert.ok(GITHUB_REPOSITORY === 'raspos/databrew' &&
    ['push','workflow_dispatch'].includes(GITHUB_EVENT_NAME) &&
    GITHUB_REF === 'refs/heads/main', 'Main releases only');
  if (GITHUB_RUN_ATTEMPT !== '1') throw Error('Rerun blocked to avoid repeating a POST');
  const manual = GITHUB_EVENT_NAME === 'workflow_dispatch';
  const entries = manual ? (PAUSED_RUN ? recover(PAUSED_RUN,GITHUB_RUN_NUMBER,api,logs) : []) : fromPush(BEFORE);
  console.log('Changed public Stories:', entries.length);
  const key = NAVER_INDEXNOW_KEY.trim();
  if (!key) {
    const note = 'IndexNow paused. Production ownership proof not configured. No request sent.';
    if (entries.length || manual) throw Error(note);
    console.log('::notice::No new Stories. ' + note);
    return;
  }
  if (!/^[0-9a-f]{48}$/.test(key)) throw Error('Invalid ownership proof format');
  if (!entries.length && !manual) {
    console.log('No changed public Stories. No request sent.');
    return;
  }
  {
    assert.match(process.env.GITHUB_SHA, /^[a-f0-9]{40}$/);
    for (let i = 0; !pagesReady(); i++) {
      if (i === 16) throw Error('Pages deployment not confirmed');
      await delay(15000);
    }
  }
  let urls;
  // Legacy Pages deploys independently. Wait only for read-only site checks, never repeat a POST.
  for (let i = 0; i <= 6; i++) {
    try {
      urls = await verify(entries, key);
      break;
    } catch (err) {
      if (i === 6 || [401,403,429].includes(err.code)) throw err;
      await delay(15000);
    }
  }
  if (urls.length) console.log('IndexNow POST started');
  console.log(await submit(urls, key));
}

module.exports = {releaseMatches, publicationBase, changed, fromPush, validatePage, verify, submit, recover, missedStories};
if (require.main === module) main().catch(err => {
  console.error('IndexNow ·', err.message.replace(/[a-f0-9]{48,64}/ig, '[redacted]'));
  process.exitCode = 1;
});
