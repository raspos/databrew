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
import hashlib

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

def seeded_order(day, key, salt):
    # Stable for a full Korean newsroom day, not a per-visitor shuffle.
    return hashlib.sha256(f"{day.isoformat()}|{salt}|{key}".encode()).hexdigest()

def choose_lead(options, recent, day, exclude=()):
    """Shuffle without replacement: unshown projects first, then oldest exposure."""
    if not options:
        raise ValueError('No eligible public project')
    last = {key:i for i,key in enumerate(recent)}
    pool = [p for p in options if p['id'] not in exclude] or list(options)
    return min(pool,key=lambda p:(last.get(p['id'],-1),seeded_order(day,p['id'],'lead')))

def thumb_for(meta, key, slot="hero"):
    art = meta.get('lead_art') or {}
    choices = [(meta.get('covers') or {}).get(slot),art.get('src'),'hub2/park.webp' if key=='mlb' else None,
               'thumbs/magazine/'+meta['img']+'.webp','thumbs/'+meta['img']+'.webp']
    return next((path for path in choices if path and (ROOT/path).is_file()),None)

def recommend(day, library, projects, options, lead_id, history, exclude=()):
    """Rotate six distinct catalogue projects by exposure, not update frequency."""
    reg = library['reg']
    active = {key: projects[meta['img']] for key, meta in reg.items()
              if key != lead_id and meta['img'] in projects
              and not projects[meta['img']].get('paused')
              and projects[meta['img']].get('description') and thumb_for(meta,key)}
    last = {}
    for i,h in enumerate(history):
        for key in h.get('recommendations', []):
            last[key] = i
    pool = sorted(active,key=lambda key:(key in exclude,last.get(key,-1),
                                         seeded_order(day,key,'recommend')))
    chosen=[];series=set()
    # Start with the least-exposed cohort, preferring varied categories on ties.
    # A large category never loses its turn merely because a small one repeats.
    while pool and len(chosen)<6:
        oldest=(pool[0] in exclude,last.get(pool[0],-1))
        peers=[k for k in pool if (k in exclude,last.get(k,-1))==oldest]
        key=next((k for k in peers if reg[k]['series'] not in series),peers[0])
        chosen.append(key);series.add(reg[key]['series']);pool.remove(key)
    if len(chosen)!=6:
        raise ValueError('Insufficient registered recommendation projects')
    result = []
    categories = {'ATLAS':'데이터·비교','WATCH':'데이터 추적','SPORTS':'스포츠 기록',
                  'CRAFT':'시뮬레이션','WATCHDOG':'검증·기록','LAB':'데이터 실험'}
    for i,key in enumerate(chosen):
        meta, project = reg[key], active[key]
        thumb = thumb_for(meta,key,"main" if i==0 else ("compact" if i<3 else "banner"))
        result.append(dict(id=key,title=meta['title'],series=meta['series'],
                           category=categories.get(meta['series'],'데이터 프로젝트'),
                           headline=re.split(r'(?<=[.!?])\s+',project['description'],maxsplit=1)[0],
                           description=project.get('story') or project['description'],
                           url=meta['url'],image=thumb))
        if i==0: result[-1]['image_mobile']=thumb_for(meta,key,'wide')
    return result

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
        archived = {k:previous[k] for k in ('date','id','headline','score','source_url')}
        if previous.get('recommendations'):
            archived['recommendations'] = [p['id'] for p in previous['recommendations']]
        history = (history + [archived])[-90:]
    recent = [h['id'] for h in history]
    replacing = previous.get('date') == day.isoformat() and reselect
    excluded_leads = {previous['id']} if replacing and previous.get('id') else set()
    excluded_cards = {p['id'] for p in previous.get('recommendations',[])} if replacing else set()
    options = []
    for pid, meta in lib['reg'].items():
        project = projects.get(meta['img'])
        if not project or project.get('paused') or not project.get('description') or not thumb_for(meta,pid): continue
        related = [a for a in stories if a.get('project') in (pid,meta['img']) and fresh(day,a.get('date'),3)]
        clips = [v for v in videos if v.get('status')=='published' and v.get('relatedProjectId') in (pid,meta['img'])
                 and fresh(day,v.get('publishedAt'),3)]
        meter = metrics.get(pid,{})
        values = score(day,project,meter,related,pid in recent,clips,pid)
        total = sum(values.values())
        # A registered public project is eligible even without a fresh event.
        # Rotation points describe editorial eligibility, not new observations.
        if total <= 0:
            values['rotation'] = 15
            total = 15
        matching = next((i for i,f in enumerate(lib['features']) if f[0]==pid),None)
        confirmed = meter.get('status')=='ok' and fresh(day,meter.get('as_of'),2) and meter.get('value') and meter.get('label')
        evidence = []
        lead_art = None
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
            item=max(clips,key=lambda v:v['publishedAt']);headline=item['title'];deck=f"{item['seriesName']} · {item['publishedAt']} 발행 영상"
            lead_art=lib.get('video_lead_art',{}).get(item['contentId'])
            metric=label=detail=''
            evidence.append(dict(url='https://videos.databrew.co.kr/#'+item['contentId'],observed_at=item['publishedAt'],evidence=item['title']))
        elif values['launch']:
            headline=meta['title'];deck=project['description'];metric=label=detail=''
            evidence.append(dict(url=project['url'],observed_at=project['first_seen'],evidence='허브에서 신규 등록 확인'))
        else:
            headline = re.split(r'(?<=[.!?])\s+',project['description'],maxsplit=1)[0] if project.get('story') else meta['title']
            deck = project.get('story') or project['description']
            metric=label=detail=''
            evidence.append(dict(url=project.get('project_url') or meta['url'],
                                 evidence='등록된 공개 프로젝트 소개 · '+project['description']))
        if values['event']:
            evidence.append(dict(url=meter.get('source_url') or meta['url'],observed_at=meter['as_of'],evidence=' / '.join(events(day,pid,meter))))
        feature=dict(id=pid,metric=metric,metric_label=label,detail=detail)
        if lead_art: feature['lead_art']=lead_art
        options.append(dict(pick=matching if matching is not None else 0,id=pid,score=total,scores=values,
                            source_url=meta['url'],headline=headline,deck=deck,featured=feature,sources=evidence))
    if len(options)<3 or max((p['score'] for p in options),default=0)<15:
        if previous: return previous
        raise ValueError('Insufficient verified candidates; keep previous edition')
    best=choose_lead(options, recent, day, excluded_leads)
    recommendations = recommend(day, lib, projects, options, best['id'], history, excluded_cards)
    return dict(best,date=day.isoformat(),history=history,candidates=options,
                recommendations=recommendations,mags=[p['id'] for p in recommendations[3:]],
                video_ids=select_videos(day,videos),
                not_reviewed=[pid for pid in lib['reg'] if pid not in {p['id'] for p in options}])

def render_initial_watch(html, metrics):
    """Match the first paint (both layouts) to the verified JSON masthead."""
    def spark(data, width, height, color):
        low, high = min(data), max(data)
        points = [(3+(width-6)*i/max(1,len(data)-1),
                   height-3-(v-low)*(height-6)/(high-low or 1))
                  for i,v in enumerate(data)]
        coords = ' '.join(f'{x:.2f},{y:.2f}' for x,y in points)
        x,y = points[-1]
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
                f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"/>'
                f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.6" fill="{color}"/></svg>')
    def meta(v, mobile=False, ident=''):
        m = v['meta'].replace('전일 대비 ', '') if mobile and ident=='lee' else v['meta']
        return escape(m + (' · 지연' if v.get('status') in ('stale','delayed') else ''))
    for i, ident in enumerate(('bok','lee','fx')):
        v = metrics.get(ident)
        if not v or not v.get('value'): continue
        def render(m):
            block=m[0]
            mobile='width="46"' in block
            block=re.sub(r'(<div class="metric-label">).*?(</div>)',lambda x:x[1]+escape(v['label'])+x[2],block,count=1)
            block=re.sub(r'(<span class="mono">).*?(</span>)',lambda x:x[1]+escape(v['value'])+'<b>'+escape(v['unit'])+'</b>'+x[2],block,count=1)
            block=re.sub(r'(<div class="sub">).*?(</div>)',lambda x:x[1]+meta(v,mobile,ident)+x[2],block,count=1)
            if ident in ('bok','lee') and v.get('data'):
                block=re.sub(r'(<div class="read">.*?</span>)<svg[^>]*>.*?</svg>',lambda x:x[1]+spark(v['data'],46 if mobile else 80,24 if mobile else 32,'#F2C4A0' if ident=='lee' else '#8ED7C2'),block,count=1,flags=re.S)
            return block
        html,n=re.subn(r'<a class="metric met'+str(i)+r'"[^>]*>.*?</a>',render,html,flags=re.S)
        if n != (1 if ident=='fx' else 2):
            raise ValueError('Unexpected masthead markup: '+ident)
    if metrics.get('fx',{}).get('value'):
        v=metrics['fx']
        html,n=re.subn(r'(<div class="fx-detail"><b>).*?(</b><span>).*?(</span></div>)',
            lambda m:m[1]+escape(v['value'])+'<small>'+escape(v['unit'])+'</small>'+m[2]+meta(v)+m[3],html,flags=re.S)
        if n!=1: raise ValueError('Unexpected mobile FX markup')
    return html


def render_initial_lead(html, item, library, edition):
    """Publish the same initial lead as home.js, preserving all other markup."""
    if not edition.get('auto'):
        # New editor records identify manual projects explicitly. Legacy
        # manual records retain their existing curated rendering.
        manual = edition.get('feature_id')
        if manual not in library['reg']:
            return html
        item = dict(headline=edition['headline'], deck=edition['deck'],
                    date=item['date'], featured=dict(id=manual))
    if not item.get('featured'):
        return html
    lead = item['featured']
    project = library['reg'][lead['id']]
    headline = item['headline'][:90].strip()
    deck = item['deck'][:240].strip()
    asset = lead.get('lead_art') or project.get('lead_art') or {}
    dedicated = bool(re.fullmatch(r'hub2/lead/[a-z0-9_-]+\.webp', asset.get('src', '')))
    art = asset['src'] if dedicated else ('hub2/park.webp' if lead['id'] == 'mlb' else 'thumbs/magazine/' + project['img'] + '.webp')
    alt = (asset.get('alt') or project['title']+' 특집 일러스트') if dedicated else ('다저스 유니폼을 입은 박찬호와 야구장 일러스트' if lead['id'] == 'mlb' else project['title']+' 프로젝트 대표 이미지')
    cover = (project.get('covers') or {}).get('hero') if not lead.get('lead_art') else None
    if cover and (ROOT/cover).is_file():
        art = cover
        asset = dict(asset, width=1035, height=666)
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
            if (dedicated or cover) and all(type(asset.get(k)) is int and asset[k]>0 for k in ('width','height')):
                tag = attr(attr(tag,'width',asset['width']),'height',asset['height'])
            return tag
        block = replace(block,r'<img\b[^>]*class="hero-art"[^>]*>',image_tag)
        block = replace(block,r'<span class="hero-credit"[^>]*>',lambda m:hidden(m[0],not(dedicated and asset.get('ai_generated') is True)))
        block = replace(block,r'(<div class="kicker">.*?<span>).*?(</span>)',lambda m:m[1]+escape(project['title'])+m[2])
        block = replace(block,r'(<(h1|div) class="lead-heading"[^>]*>).*?(</\2>)',lambda m:m[1]+escape(headline)+m[3])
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

def render_initial_recommendations(html, item, library, edition):
    cards = item.get('recommendations')
    if not edition.get('auto') or not cards:
        return html
    manual = edition.get('mags') if edition.get('mags_override') is True else None
    reserved = {item['id'], *(card['id'] for card in cards[:3])}
    if isinstance(manual,list) and len(manual)==3 and len(set(manual))==3 and all(key in library['reg'] and key not in reserved for key in manual):
        cards = cards[:3] + [dict(id=key, title=library['reg'][key]['title'], url=library['reg'][key]['url']) for key in manual]
    if len(cards) != 6 or len({card['id'] for card in cards}) != 6:
        raise ValueError('Expected six unique recommendation projects')
    def attr(tag, name, value):
        tag = re.sub(r' '+name+r'="[^"]*"', '', tag)
        return tag[:-1]+' '+name+'="'+escape(str(value),quote=True)+'">'
    layouts = iter((False, True))
    def update(match):
        mobile = next(layouts)
        block = match[0]
        def swap_text(text, tag, value):
            text, n = re.subn(r'(<'+tag+r'(?=[\s>])[^>]*>).*?(</'+tag+r'>)', lambda m:m[1]+escape(value)+m[2], text,count=1,flags=re.S)
            if n != 1: raise ValueError('Recommendation text element changed: '+tag)
            return text
        def replace(text, pattern, fn):
            text, n = re.subn(pattern,fn,text,count=1,flags=re.S)
            if n != 1: raise ValueError('Recommendation markup changed: '+pattern)
            return text
        def card(m, data, main):
            text = m[0]
            if main:
                text=replace(text,r'<article class="long-pick"[^>]*>',lambda m:attr(m[0],'aria-label',data['title']))
                text=replace(text,r'<a\b[^>]*class="long-main"[^>]*>',lambda m:attr(m[0],'href',data['url']))
            else:
                text=replace(text,r'<a class="compact-pick"[^>]*>',lambda m:attr(attr(m[0],'href',data['url']),'aria-label',data['title']))
            slot = ('wide' if mobile else 'main') if main else 'compact'
            src = thumb_for(library['reg'][data['id']],data['id'],slot) or data['image']
            text=replace(text,r'<img\b[^>]*>',lambda m:attr(attr(m[0],'src',src),'alt',data['title']+' 프로젝트 대표 이미지'))
            text=replace(text,r'<div class="series-line">.*?</div>',lambda m:swap_text(swap_text(m[0],'b',data['series']),'span',data['category']))
            text=swap_text(text,'h3',data['title'])
            if main:
                text=swap_text(text,'h4',data['headline'])
                text=swap_text(text,'p',data['description'])
                text=replace(text,r'(<div class="proj-link">).*?(<svg)',lambda m:m[1]+'프로젝트 열기\n'+m[2])
            else:text=swap_text(text,'p',data['headline'])
            if text.count('<svg')!=text.count('</svg>') or not re.search(r'<p(?:\s[^>]*)?>[^<]*</p>',text):
                raise ValueError('Invalid recommendation markup: '+data['id'])
            return text
        block=replace(block,r'<article class="long-pick"[^>]*>.*?</article>',lambda m:card(m,cards[0],True))
        i=iter(cards[1:3])
        block,n=re.subn(r'<a class="compact-pick"[^>]*>.*?</a>',lambda m:card(m,next(i),False),block,flags=re.S)
        if n!=2:raise ValueError('Expected two compact recommendation cards')
        def magazine(m,data):
            meta=library['reg'][data['id']]
            text=replace(m[0],r'<a class="magazine"[^>]*>',lambda m:attr(m[0],'href',data['url']))
            return replace(text,r'<img\b[^>]*>',lambda m:attr(attr(m[0],'src',thumb_for(meta,data['id'],'banner') or 'thumbs/magazine/'+meta['img']+'.webp'),'alt',data['title']))
        i=iter(cards[3:])
        block,n=re.subn(r'<a class="magazine"[^>]*>.*?</a>',lambda m:magazine(m,next(i)),block,flags=re.S)
        if n!=3:raise ValueError('Expected three magazine recommendations')
        return block
    html,n=re.subn(r'<section class="inner projects"[^>]*>.*?</section>',update,html,flags=re.S)
    if n!=2:raise ValueError('Expected desktop and mobile recommendation sections')
    return html

def latest_video_entries(day, feed):
    """The same public newest-first strip used by feeds.js, not the feature shortlist."""
    valid=[]
    for v in feed.get('items',[]):
        if (v.get('status')!='published' or age(day,v.get('publishedAt')) is None
            or age(day,v.get('publishedAt'))<0 or not re.fullmatch(r'[a-z0-9][a-z0-9_-]*',v.get('contentId',''))
            or not v.get('seriesName') or not v.get('title')
            or type(v.get('duration')) is not int or v['duration']<=0
            or not v.get('videoUrl') or not re.fullmatch(r'media/[a-zA-Z0-9_-]+\.(?:webp|png|jpg)',v.get('thumbnailUrl',''))):
            continue
        if (ROOT/'videos'/v['thumbnailUrl']).is_file():
            valid.append(v)
    return sorted(valid,key=lambda v:v['publishedAt'],reverse=True)[:4]

def video_hook(v):
    clean=lambda x:' '.join(str(x or '').split())
    if clean(v.get('hubCoverText')):return clean(v['hubCoverText'])[:36]
    number=re.search(r'[\d,.]+\s*(?:억\s*달러|조\s*원|억\s*원|만\s*명|대|㎞|%|위)',v['title'])
    if number:return number[0]
    if v.get('seriesId')=='ranked' and clean(v.get('subtitle')):return clean(v['subtitle'])[:28]
    hooks={'atlas-006-nor':'석유 수익','atlas-005-nld':'농산물 수출','atlas-003-isl':'알루미늄'}
    return hooks.get(v['contentId']) or clean(v.get('country')) or clean(v.get('subtitle'))[:24] or clean(v['seriesName'])

def render_initial_videos(html, day, feed):
    """Keep both no-JS/failure fallbacks current without touching the video layout."""
    entries=latest_video_entries(day,feed)
    if len(entries)<4:return html
    def attr(tag,name,value):
        tag=re.sub(r' '+name+r'="[^"]*"','',tag)
        return tag[:-1]+' '+name+'="'+escape(str(value),quote=True)+'">'
    def replace(text,pattern,fn):
        text,n=re.subn(pattern,fn,text,count=1,flags=re.S)
        if n!=1:raise ValueError('Video markup changed: '+pattern)
        return text
    def render(m,v):
        text=m[0]
        text=replace(text,r'<a class="video"[^>]*>',lambda m:attr(attr(m[0],'href','https://videos.databrew.co.kr/#'+v['contentId']),'aria-label',v['title']))
        text=replace(text,r'<div class="poster editorial-poster"[^>]*>',lambda m:attr(m[0],'data-series',v['seriesId']))
        text=replace(text,r'(<div class="poster-copy"[^>]*><span>).*?(</span><b>).*?(</b>)',
                     lambda m:m[1]+escape('사회과부도' if v['seriesId']=='atlas' else v['seriesName'])+m[2]+escape(video_hook(v))+m[3])
        cover_alt = ' '.join(str(v.get('thumbnailAlt') or '').split()) or v['seriesName']+' · '+video_hook(v)
        text=replace(text,r'<img\b[^>]*>',lambda m:attr(attr(m[0],'alt',cover_alt),'src','videos/'+v['thumbnailUrl']))
        text=replace(text,r'(<div class="duration mono">).*?(</div>)',lambda m:m[1]+f"{v['duration']//60:02d}:{v['duration']%60:02d}"+m[2])
        text=replace(text,r'(<div class="cliptext"><strong>).*?(</strong><h3>).*?(</h3>)',
                     lambda m:m[1]+escape(v['seriesName'])+m[2]+escape(v['title'])+m[3])
        return text
    items=iter(entries*2)
    html,n=re.subn(r'<a class="video"[^>]*>.*?</a>',lambda m:render(m,next(items)),html,flags=re.S)
    if n!=8:raise ValueError('Expected four video cards on each layout')
    return html

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--reselect', action='store_true', help='Correct the current edition without duplicating history')
    args = parser.parse_args()
    day = (dt.datetime.now(KST)-dt.timedelta(hours=6)).date()
    item = make(day, reselect=args.reselect)
    index = ROOT / 'index.html'
    original = index.read_text(encoding='utf-8')
    library, edition = read(HUB/'library.json'), read(HUB/'edition.json')
    rendered = render_initial_watch(original, read(HUB/'metrics.json'))
    rendered = render_initial_lead(rendered, item, library, edition)
    rendered = render_initial_recommendations(rendered, item, library, edition)
    rendered = render_initial_videos(rendered, dt.datetime.now(KST).date(), read(ROOT/'videos/feed.json'))
    if rendered != original:
        index.write_text(rendered, encoding='utf-8')
    (HUB/'daily.json').write_text(json.dumps(item,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(day, item['id'], item['score'])
