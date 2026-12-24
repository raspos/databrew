"""Select a checked editorial lead once per Korean newsroom day.

The operating site uses public project data and the existing GitHub Actions
schedule. Stale or unverified observations never substitute for a probability.
Manual newsroom editions remain separately controlled by hub2/edition.json.
"""
from pathlib import Path
import argparse
import datetime as dt
from html import escape
import json
import re

ROOT = Path(__file__).resolve().parents[1]
HUB = ROOT / 'hub2'
KST = dt.timezone(dt.timedelta(hours=9))

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def age(day, value):
    try:
        return (day - dt.date.fromisoformat(str(value)[:10])).days
    except ValueError:
        return None

def fresh(day, value, span=2):
    days = age(day, value)
    return days is not None and 0 <= days < span

def events(day, key, metric):
    if key not in ('bok','lee') or metric.get('status') != 'ok':
        return []
    result = []
    if key == 'bok':
        meeting = metric.get('meeting')
        if age(day, meeting) in (0,-1,-2):
            result.append(f"{meeting} 금통위 예정")
    else:
        for g in metric.get('next_games', []):
            try:
                when = dt.datetime.fromisoformat(g['date'].replace('Z','+00:00')).astimezone(KST)
                distance = (when.date()-day).days
                if 0 <= distance <= 1 and g.get('home_name') and g.get('away_name'):
                    result.append(f"{when.strftime('%m.%d %H:%M')} KST · {g['away_name']} vs {g['home_name']} 예정")
            except (ValueError,KeyError,TypeError):
                continue
    return result

def score(day, project, metrics, stories, seen, videos=(), key=None):
    key = key or project['id']
    launch = 20 if fresh(day, project.get('first_seen'), 3) else 0
    recent = any(fresh(day, a.get('date'), 3) for a in stories)
    latest_video = any(fresh(day, v.get('publishedAt'), 3) for v in videos)
    observed = age(day, metrics.get('as_of'))
    update = 25 if observed is not None and 0 <= observed < 2 and metrics.get('status') == 'ok' else 0
    change = abs(metrics.get('comparison_change') or 0) if update and key in ('bok','lee') else 0
    event = 15 if events(day,key,metrics) else 0
    timeliness = 30 if recent or (update and key in ('bok','lee') and (change >= .5 or event)) else 20 if latest_video else 0
    if latest_video and not update:
        update = 15
    return dict(launch=launch,timeliness=timeliness,update=update,event=event,interest=0,
                rotation=5 if not seen and (launch or timeliness or update or event) else 0)

def select_videos(day, videos):
    entries = [v for v in videos if v.get('status') == 'published' and fresh(day,v.get('publishedAt'), 365)
               and all(v.get(k) for k in ('contentId','seriesId','title','thumbnailUrl','videoUrl'))]
    entries.sort(key=lambda v:v['publishedAt'],reverse=True)
    if not entries: return []
    first = entries[0]
    other = next((v for v in entries[1:] if v['seriesId'] != first['seriesId']),None)
    return [v['contentId'] for v in [first]+([other] if other else [])+[v for v in entries[1:] if v is not other]][:3]

def choose_lead(options, recent):
    """Rotate a routine repeat when a verified alternative is competitive."""
    options.sort(key=lambda p:(-p['score'],p['id'] in recent[-1:],p['id']))
    best = options[0]
    if (recent[-2:] == [best['id']] * 2
            and not best['scores']['event'] and not best['scores']['launch']):
        alternative = next((p for p in options[1:]
                            if p['score'] >= max(15, best['score'] - 15)), None)
        if alternative:
            best = alternative
    return best

def make(day, reselect=False):
    lib = read(HUB / "library.json")
    metrics = read(HUB / 'metrics.json')
    projects = {p['id']: p for p in read(ROOT / 'now/activity.json')['projects']}
    stories = read(ROOT / "articles.json")
    videos = read(ROOT / "videos/feed.json")['items']
    previous = read(HUB / 'daily.json') if (HUB / 'daily.json').exists() else {}
    if previous.get('date') == day.isoformat() and not reselect:
        return previous
    history = previous.get("history",[])
    if 'date' in previous and previous['date'] != day.isoformat():
        history = (history + [{k:previous[k] for k in ('date','id','headline','score','source_url')}])[-30:]
    recent = [h['id'] for h in history[-3:]]
    options = []
    for pid, meta in lib['reg'].items():
        project = projects.get(meta['img'])
        if not project or project.get('paused'): continue
        related = [a for a in stories if a.get('project') in (pid,meta['img']) and fresh(day,a.get('date'),3)]
        clips = [v for v in videos if v.get('status')=='published' and v.get('relatedProjectId') in (pid,meta['img'])
                 and fresh(day,v.get('publishedAt'),3)]
        meter = metrics.get(pid,{})
        values = score(day,project,meter,related,pid in recent,clips,pid)
        total = sum(values.values())
        if total <= 0: continue
        matching = next((i for i,f in enumerate(lib['features']) if f[0]==pid),None)
        confirmed = meter.get('status')=='ok' and fresh(day,meter.get('as_of'),2) and meter.get('value') and meter.get('label')
        evidence = []
        if confirmed:
            metric = meter['value']+meter.get('unit','')
            label = meter['label']
            detail = f"{meter['as_of']} 기준 · {meter.get('model','자료')}"
            ev = events(day,pid,meter)
            deck = (meter.get('note') or label) + f" · {meter['as_of']} 기준."
            if ev: deck += ' ' + ev[0]
            if pid in ('bok','lee','fx'): deck += ' 독자 모형 추정치입니다.'
            headline = f"{meta['title']} · {label}"
            evidence.append(dict(url=meter.get('source_url') or meta['url'],observed_at=meter['as_of'],evidence=f"{label}: {metric} · {detail}"))
        elif related:
            item=related[0];headline=item['title'];deck=item.get('summary') or project['description']
            metric=label=detail=''
            evidence.append(dict(url='https://databrew.co.kr/'+item['url'].lstrip('/') if not item['url'].startswith('https://') else item['url'],observed_at=item['date'],evidence=item['title']))
        elif clips:
            item=clips[0];headline=item['title'];deck=f"{item['seriesName']} · {item['publishedAt']} 발행 영상"
            metric=label=detail=''
            evidence.append(dict(url='https://videos.databrew.co.kr/#'+item['contentId'],observed_at=item['publishedAt'],evidence=item['title']))
        elif values['launch']:
            headline=meta['title'];deck=project['description'];metric=label=detail=''
            evidence.append(dict(url=project['url'],observed_at=project['first_seen'],evidence='허브에서 신규 등록 확인'))
        else:
            continue
        if values['event']:
            evidence.append(dict(url=meter.get('source_url') or meta['url'],observed_at=meter['as_of'],evidence=' / '.join(events(day,pid,meter))))
        feature=dict(id=pid,metric=metric,metric_label=label,detail=detail)
        options.append(dict(pick=matching if matching is not None else 0,id=pid,score=total,scores=values,
                            source_url=meta['url'],headline=headline,deck=deck,featured=feature,sources=evidence))
    if len(options)<3 or max((p['score'] for p in options),default=0)<15:
        if previous: return previous
        raise ValueError('Insufficient verified candidates; keep previous edition')
    best=choose_lead(options, recent)
    others=[p for p in options if p['id'] != best['id']]
    mags=[];series={lib['reg'][best['id']]['series']}
    for p in others:
        group=lib['reg'][p['id']]['series']
        if group not in series: mags.append(p['id']);series.add(group)
        if len(mags)==3:break
    for p in others:
        if len(mags)==3:break
        if p['id'] not in mags:mags.append(p['id'])
    return dict(best,date=day.isoformat(),history=history,candidates=options,mags=mags,
                video_ids=select_videos(day,videos),
                not_reviewed=[pid for pid in lib['reg'] if pid not in {p['id'] for p in options}])

def render_initial_lead(html, item, library, edition):
    """Publish the same initial lead as home.js, preserving all other markup."""
    if not edition.get('auto') or not item.get('featured'):
        return html
    lead = item['featured']
    project = library['reg'][lead['id']]
    headline = item['headline'][:90].strip()
    deck = item['deck'][:240].strip()
    asset = project.get('lead_art') or {}
    dedicated = bool(re.fullmatch(r'hub2/lead/[a-z0-9_-]+\.webp', asset.get('src', '')))
    art = asset['src'] if dedicated else ('hub2/park.webp' if lead['id'] == 'mlb' else 'thumbs/magazine/' + project['img'] + '.webp')
    alt = (asset.get('alt') or project['title']+' 특집 일러스트') if dedicated else ('다저스 유니폼을 입은 박찬호와 야구장 일러스트' if lead['id'] == 'mlb' else project['title']+' 프로젝트 대표 이미지')
    def attr(tag, name, value):
        tag = re.sub(r' '+name+r'="[^"]*"', '', tag)
        return tag[:-1] + ' '+name+'="'+escape(str(value), quote=True)+'">'
    def hidden(tag, hide):
        tag = re.sub(r'\s+hidden(?=[\s>])', '', tag)
        return tag[:-1] + (' hidden>' if hide else '>')
    def replace(block, pattern, fn):
        result, count = re.subn(pattern, fn, block, count=1, flags=re.S)
        if count != 1:
            raise ValueError('Initial lead markup changed: '+pattern)
        return result
    def render(match):
        block = match[0]
        block = replace(block, r'<section class="feature"[^>]*>', lambda m: attr(m[0], 'aria-label', '오늘의 특집 · '+project['title']))
        block = replace(block, r'<a class="hero-link"[^>]*>', lambda m: attr(m[0], 'href', project['url']))
        def image_tag(m):
            tag = attr(attr(m[0], 'src', art), 'alt', alt)
            tag = re.sub(r' (?:width|height)="[^"]*"', '', tag)
            if dedicated and all(type(asset.get(k)) is int and asset[k]>0 for k in ('width','height')):
                tag = attr(attr(tag,'width',asset['width']),'height',asset['height'])
            return tag
        block = replace(block,r'<img\b[^>]*class="hero-art"[^>]*>',image_tag)
        block = replace(block,r'<span class="hero-credit"[^>]*>',lambda m:hidden(m[0],not(dedicated and asset.get('ai_generated') is True)))
        block = replace(block,r'(<div class="kicker">.*?<span>).*?(</span>)',lambda m:m[1]+escape(project['title'])+m[2])
        block = replace(block,r'(<h1>).*?(</h1>)',lambda m:m[1]+escape(headline)+m[2])
        block = replace(block,r'(<p class="deck">).*?(</p>)',lambda m:m[1]+escape(deck)+m[2])
        block = replace(block,r'(<div class="lead-metric"[^>]*>).*?</div>',lambda m:hidden(m[1],not lead.get('metric'))+'<b>'+escape(lead.get('metric') or '')+'</b><span>'+escape(lead.get('metric_label') or '')+'</span><small>'+escape(lead.get('detail') or '')+'</small></div>')
        block = replace(block,r'<div class="split"[^>]*>',lambda m:hidden(m[0],True))
        block = replace(block,r'(<a class="cta"[^>]*>).*?(<svg)',lambda m:attr(m[1],'href',project['url'])+'프로젝트 열기\n'+m[2])
        return block
    html, count = re.subn(r'<section class="feature"[^>]*>.*?</section>',render,html,flags=re.S)
    if count != 2:
        raise ValueError('Expected exactly two initial lead sections')
    html, count = re.subn(r'<time class="edition-date"[^>]*>.*?</time>',lambda m:'<time class="edition-date" datetime="'+escape(item['date'])+'">'+escape(item['date'])+'</time>',html,flags=re.S)
    if count != 2:
        raise ValueError('Expected two edition dates')
    return html

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--reselect', action='store_true', help='Correct the current edition without duplicating history')
    args = parser.parse_args()
    day = (dt.datetime.now(KST)-dt.timedelta(hours=6)).date()
    item = make(day, reselect=args.reselect)
    index = ROOT / 'index.html'
    original = index.read_text(encoding='utf-8')
    rendered = render_initial_lead(original, item, read(HUB/'library.json'), read(HUB/'edition.json'))
    if rendered != original:
        index.write_text(rendered, encoding='utf-8')
    (HUB/'daily.json').write_text(json.dumps(item,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(day, item['id'], item['score'])
