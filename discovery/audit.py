#!/usr/bin/env python3
"""Read-only public discovery audit. Python standard library only; not an index check."""
import argparse
import concurrent.futures
import datetime as dt
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET

BOTS = ['Googlebot', 'Bingbot', 'Yeti', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']
LIMIT = 2_000_000
UA = 'databrew-discovery-audit/1.0 (read-only technical audit)'

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    try:
        with urllib.request.urlopen(req, timeout=12) as res:
            data = res.read(LIMIT + 1)
            return dict(status=res.status, final_url=res.url, content_type=res.headers.get('Content-Type',''),
                        x_robots=res.headers.get('X-Robots-Tag',''), text=data[:LIMIT].decode('utf-8','replace'),
                        truncated=len(data)>LIMIT, error=None)
    except urllib.error.HTTPError as ex:
        return dict(status=ex.code, final_url=ex.url, error=str(ex), text='', x_robots=ex.headers.get('X-Robots-Tag',''))
    except (OSError, ValueError) as ex:
        return dict(status=None, final_url=None, error=str(ex), text='', x_robots='')

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.title = ''; self.desc = ''; self.canonical = ''; self.robots = {}
        self.schema_count = 0; self.body_chars = 0; self.in_title = False
        self.in_body = False; self.skip = 0
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title': self.in_title = True
        if tag == 'body': self.in_body = True
        if tag in ('script','style','template'): self.skip += 1
        if tag == 'meta':
            name = (a.get('name') or '').lower()
            if name == 'description': self.desc = a.get('content') or ''
            if name in ['robots'] + [b.lower() for b in BOTS]: self.robots[name] = a.get('content') or ''
        if tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split(): self.canonical = a.get('href') or ''
        if tag == 'script' and a.get('type') == 'application/ld+json': self.schema_count += 1
    def handle_endtag(self, tag):
        if tag == 'title': self.in_title = False
        if tag == 'body': self.in_body = False
        if tag in ('script','style','template'): self.skip = max(0,self.skip-1)
    def handle_data(self, data):
        if self.in_title: self.title += data
        if self.in_body and not self.skip: self.body_chars += len(data.strip())

def robots_result(res, url):
    if res['status'] in (404,410): return {bot: True for bot in BOTS}, []
    if res['status'] != 200 or res.get('truncated') or '<html' in res['text'].lower()[:300]:
        return {bot: None for bot in BOTS}, []
    # robotparser is a basic interpretation, not a search engine's full implementation.
    parser = urllib.robotparser.RobotFileParser()
    parser.parse(res['text'].splitlines())
    return {bot: parser.can_fetch(bot,url) for bot in BOTS}, parser.site_maps() or []

def sitemap_result(res):
    if res['status'] != 200 or res.get('truncated'): return None
    try:
        root = ET.fromstring(res['text'])
        return root.tag.split('}')[-1] in ('urlset','sitemapindex')
    except ET.ParseError: return False

def noindex(text):
    return bool(re.search(r'\b(noindex|none)\b',text,re.I))

def audit(target):
    url = target['url']
    host = urllib.parse.urlparse(url).hostname or ''
    if not (url.startswith('https://') and (host=='databrew.co.kr' or host.endswith('.databrew.co.kr'))):
        raise ValueError('Only registered databrew HTTPS origins are supported')
    home = fetch(url); origin = 'https://' + host
    robots = fetch(origin + '/robots.txt')
    bots, maps = robots_result(robots,url)
    # Only inspect a same-origin sitemap; note cross-origin declarations for manual review.
    same = [m for m in maps if urllib.parse.urlparse(m).netloc == host and m.startswith('https://')]
    sitemap_url = same[0] if same else origin + '/sitemap.xml'
    sm = fetch(sitemap_url)
    html = Page(home['text']) if home['status']==200 else None
    checks = {}
    def put(k, status, detail): checks[k] = dict(status=status,detail=detail)
    put('http', 'pass' if home['status']==200 else 'unknown' if home['status'] is None else 'fail', {'status':home['status'],'final_url':home['final_url'],'error':home['error']})
    put('robots_file','pass' if robots['status']==200 else 'warn' if robots['status'] in (404,410) else 'unknown',{'status':robots['status'],'error':robots['error']})
    put('robots_search_hint','fail' if any(v is False for v in bots.values()) else 'unknown' if any(v is None for v in bots.values()) else 'pass',bots)
    if html:
        blocked = noindex(home['x_robots']) or any(noindex(v) for v in html.robots.values())
        put('index_directives','fail' if blocked else 'pass',{'meta':html.robots,'x_robots':home['x_robots']})
        canonical = urllib.parse.urljoin(home['final_url'],html.canonical) if html.canonical else None
        put('canonical','pass' if canonical==home['final_url'] else 'warn',canonical)
        put('metadata','pass' if html.title.strip() and html.desc.strip() else 'warn',{'title':html.title.strip(),'description':html.desc.strip()})
        put('structured_data','pass' if html.schema_count else 'warn',{'jsonld_blocks':html.schema_count,'validity':'not_checked'})
        put('initial_html','unknown' if home.get('truncated') else 'warn' if html.body_chars<120 else 'pass',{'body_text_characters':html.body_chars,'data_presence':'manual_review'})
    else:
        for key in ('index_directives','canonical','metadata','structured_data','initial_html'): put(key,'unknown',None)
    valid = sitemap_result(sm)
    put('sitemap','pass' if valid else 'warn' if sm['status'] in (200,404,410) else 'unknown',{'url':sitemap_url,'declared':maps,'status':sm['status'],'xml_root_valid':valid,'url_coverage':'not_checked'})
    return {'url':url,'publication':target['publication'],'checked_at':dt.datetime.now(dt.timezone.utc).isoformat(),
            'checks':checks,'actual_index':'unknown','ai_citations':'unknown'}

def self_test():
    p=Page('<html><head><title>Test</title><meta name="description" content="hello"><meta name="robots" content="noindex"><link rel="canonical" href="/"><script type="application/ld+json">{}</script></head><body>data<script>ignore</script></body></html>')
    assert p.title=='Test' and p.desc=='hello' and p.schema_count==1 and p.body_chars==4
    assert noindex(p.robots['robots']) and not noindex('index, follow')
    res={'status':200,'text':'User-agent: *\nDisallow: /\n'}
    assert all(v is False for v in robots_result(res,'https://databrew.co.kr/')[0].values())
    assert all(v is True for v in robots_result({'status':404},'https://databrew.co.kr/')[0].values())
    assert all(v is None for v in robots_result({'status':503},'https://databrew.co.kr/')[0].values())
    assert sitemap_result({'status':200,'text':'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'})
    assert not sitemap_result({'status':200,'text':'<html/>'})
    print('PASS: HTML metadata, noindex, robots block/missing/error, sitemap XML')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--targets',type=Path,default=Path(__file__).with_name('targets.json'))
    ap.add_argument('--output',type=Path,default=Path('discovery-report.json'))
    ap.add_argument('--target',help='Only one exact registered URL')
    ap.add_argument('--self-test',action='store_true')
    args=ap.parse_args()
    if args.self_test: self_test();return
    targets=json.loads(args.targets.read_text(encoding='utf-8'))['targets']
    if args.target: targets=[t for t in targets if t['url']==args.target]
    if not targets: ap.error('No matched registered targets')
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        rows=list(pool.map(audit,targets))
    counts={s:sum(c['status']==s for row in rows for c in row['checks'].values()) for s in ('pass','warn','fail','unknown')}
    report={'version':1,'count':len(rows),'check_status_counts':counts,'limitations':'HTTP/static HTML and basic robots interpretation only. Not actual search-engine indexing, bot IP/WAF access, rendered content, or AI citations.','results':rows}
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'target_count':len(rows),'checks':counts},ensure_ascii=False))

if __name__=='__main__': main()
