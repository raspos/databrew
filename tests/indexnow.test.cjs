'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ix = require('../scripts/indexnow.cjs');
const seo = require('../scripts/search-discovery.js');
const articles = seo.rows(require('../articles.json'));
const a = articles[0];
const root = 'https://databrew.co.kr/';
const read = path => fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n');

test('only published new or changed local editorial pages, never templates, external links or drafts', () => {
  const entry = { ...a, id:'test', url:'articles/test/', representative:{...a.representative,path:'articles/test/preview.png'} };
  const external = {...a,url:'https://example.org/'};
  assert.deepEqual(ix.changed([...articles,entry,external], articles, ['articles.json'], read), [entry]);
  assert.deepEqual(ix.changed([...articles,{...entry,draft:true}], articles, ['articles.json'], read), []);
  assert.deepEqual(ix.changed(articles, articles, ['articles.json', 'index.html'], read), []);
  assert.deepEqual(ix.changed([a], [a], [a.url+'index.html'], p=>read(p)+'<footer>old</footer>'), []);
  assert.deepEqual(ix.changed([a], [a], [a.url+'index.html'], p=>read(p).replace(seo.body(read(p)), 'before')), [a]);
  assert.deepEqual(ix.changed([a], [a], [a.representative.path], read), [a]);
  assert.throws(()=>ix.fromPush('0'.repeat(40)));
});

test('production proof, unchanged crawl policy, release HTML, sitemap and canonical must agree', async () => {
  const get = async path => path === 'articles/indexnow-382e619f589ec387fa0b679224bdb983ee1022921c6a0e8fed141b67fc0c2ca8.txt' ? 'proof' : read(path.endsWith('/') ? path+'index.html' : path);
  assert.deepEqual(await ix.verify(articles, 'proof', get), articles.map(article=>root+article.url));
  for (const [blocked,replacement] of [['articles/indexnow-382e619f589ec387fa0b679224bdb983ee1022921c6a0e8fed141b67fc0c2ca8.txt','wrong'],['robots.txt','User-agent: Yeti\nDisallow: /'],
      ['sitemap.xml',''], [a.url,'outdated']]) {
    await assert.rejects(ix.verify([a],'proof',p=>p===blocked ? replacement : get(p)));
  }
  const html = await get(a.url);
  const sitemap = await get('sitemap.xml');
  assert.throws(()=>ix.validatePage(a,html.replace('rel="canonical"','rel="other"'),sitemap));
  assert.throws(()=>ix.validatePage(a,'<meta name="Yeti" content="noindex">'+html,sitemap));
});

test('no empty or third-party POST, no resubmission on 429, 202 remains pending', async () => {
  let calls = 0;
  const fake = async (url, options) => {
    calls++;
    assert.equal(url, 'https://searchadvisor.naver.com/indexnow');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(JSON.parse(options.body), {host:'databrew.co.kr',key:'proof',keyLocation:root+'articles/indexnow-382e619f589ec387fa0b679224bdb983ee1022921c6a0e8fed141b67fc0c2ca8.txt',urlList:[root+a.url]});
    return {status: calls===1 ? 202 : 429};
  };
  await ix.submit([], 'proof', fake);
  await assert.rejects(ix.submit(['https://example.org/'], 'proof', fake));
  assert.equal(calls,0);
  assert.match(await ix.submit([root+a.url],'proof',fake),/pending/);
  await assert.rejects(ix.submit([root+a.url],'proof',fake),/429/);
  assert.equal(calls,2);
});

test('the multi-commit CMS save produces a single diff including images and HTML', () => {
  const history = () => [['c','CMS: 기사 원본 item'], ['b','CMS: 기사 페이지 item'],
    ['a','CMS: 사진 cover.jpg (item)'], ['9','CMS: 기사 추가 - old']];
  for (const [, subject] of history().slice(0,3)) {
    assert.equal(ix.publicationBase(subject, 'c', null), null);
  }
  assert.equal(ix.publicationBase('CMS: 기사 수정 - A', 'c', history), 'a^');
  assert.equal(ix.publicationBase('CMS: 기사 추가 - A', 'c', history), 'a^');
  assert.equal(ix.publicationBase('CMS: search discovery rss.xml', 'c', null), null);
  assert.equal(ix.publicationBase('Publish the whole story', 'c', null), 'c');
  assert.throws(() => ix.publicationBase('CMS: 기사 추가 - A', 'c', () => []));
});

test('only a confirmed paused run can recover an unchanged batch once', () => {
  const run = {event:'push',head_branch:'main',path:'.github/workflows/indexnow.yml',
    head_repository:{full_name:'raspos/databrew'},run_attempt:1,status:'completed',head_sha:'a'.repeat(40)};
  const log = 'Changed public Stories: 1\nIndexNow paused. Production ownership proof not configured. No request sent.';
  const invoke = (patch={}, dispatches=[], text=log, count=dispatches.length) => ix.recover('42','121',
      p=>p.includes('workflows/')?{workflow_runs:dispatches,total_count:count}:{...run,...patch},
      ()=>text,()=>[a]);
  assert.deepEqual(invoke(), [a]);
  assert.throws(()=>invoke({event:'pull_request'}));
  assert.throws(()=>invoke({head_branch:'other'}));
  assert.throws(()=>invoke({head_repository:{full_name:'other/databrew'}}));
  assert.throws(()=>invoke({run_attempt:2}));
  assert.throws(()=>invoke({},[{run_number:120,display_title:'Resume Stories 42'}]));
  assert.throws(()=>invoke({},[],log,101));
  assert.throws(()=>invoke({},[],log.replace(': 1',': 2')));
  assert.throws(()=>invoke({},[],log+'\nIndexNow POST started'));
  assert.throws(()=>invoke({},[],log+'\nIndexNow · HTTP 202'));
  assert.throws(()=>invoke({},[],''));
  assert.throws(()=>ix.recover('../','121'));
});

test('the public proof is deliberately noindex and its filename never includes the key', async (t) => {
  const key = 'ef'.repeat(24);
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  global.fetch = async url => {
    assert.ok(!url.includes(key));
    const name = require('node:crypto').createHash('sha256').update('databrew:stories:' + key).digest('hex');
    assert.equal(url, 'https://databrew.co.kr/articles/indexnow-' + name + '.txt');
    return new Response(key, {headers:{'x-robots-tag':'noindex, nosnippet'}});
  };
  assert.deepEqual(await ix.verify([],key), []);
});

test('edge HTML can only add the single observed Cloudflare performance script, not change a publication', () => {
  const tag = '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/v' + 'a'.repeat(32) +
    '" integrity="sha512-' + 'x'.repeat(86) + '==" data-cf-beacon=\'{"version":"2024.11.0","token":"' +
    'b'.repeat(32) + '","r":1,"spa":2}\' crossorigin="anonymous"></script>\n';
  const body = '<html><body>article<script src="detail.js"></script></body></html>';
  const plus = html => body.replace('</body>',html+'</body>');
  assert.ok(ix.releaseMatches(plus(tag),body));
  for (const html of [plus(tag+tag), plus(tag).replace('article','changed'), plus(tag).replace('detail.js','new.js'),
    plus(tag.replace('cloudflareinsights.com', 'example.org')),plus(tag.replace('module','module" onload="extra()')),
    plus(tag+'<script>alert(1)</script>'), tag+body]) assert.equal(ix.releaseMatches(html,body),false);
});
