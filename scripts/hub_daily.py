"""Select a checked lead once per KST newsroom day. Do not edit manual overrides."""
from pathlib import Path
import datetime as dt
import json

ROOT = Path(__file__).resolve().parents[1]
HUB = ROOT / 'hub2'
KST = dt.timezone(dt.timedelta(hours=9))

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def score(day, project, metrics, stories, seen):
    def age(date):
        try:
            return (day - dt.date.fromisoformat(str(date)[:10])).days
        except ValueError:
            return None
    first = age(project.get('first_seen'))
    observed = age(metrics.get('as_of'))
    relevant = [age(a.get("date")) for a in stories if project["id"] in str(a.get("id",""))]
    return {
        'launch': 20 if first is not None and 0 <= first < 3 else 0,
        'timeliness': 30 if any(t is not None and 0 <= t < 3 for t in relevant) else 0,
        'update': 25 if observed is not None and 0 <= observed < 2 and metrics.get("status")=="ok" else 0,
        'rotation': 5 if not seen else 0,
        'event': 0, 'interest': 0
    }

def make(day):
    lib = read(HUB / "library.json")
    metrics = read(HUB / 'metrics.json')
    projects = {p['id']: p for p in read(ROOT / 'now/activity.json')['projects']}
    stories = read(ROOT / "articles.json")
    previous = read(HUB / 'daily.json') if (HUB / 'daily.json').exists() else {}
    if previous.get('date') == day.isoformat():
        return previous
    history = previous.get("history",[])
    if 'date' in previous:
        history = (history + [{k:previous[k] for k in ['date','id','headline','score','source_url']}])[-30:]
    recent = [h['id'] for h in history[-3:]]
    options = []
    for i,feature in enumerate(lib['features']):
        pid = feature[0]
        meta = lib['reg'][pid]
        project = projects.get(meta['img'])
        if not project or project.get('paused'):
            continue
        reasons = score(day, project, metrics.get(pid,{}), stories, pid in recent)
        options.append(dict(pick=i,id=pid,score=sum(reasons.values()),scores=reasons,source_url=meta['url']))
    if not options:
        raise ValueError("No eligible feature. Keep previous edition.")
    # Put away yesterday's lead. Resolve ties by the longest absence.
    pool = [v for v in options if v['id'] not in recent[-1:]] or options
    gap = lambda p: next((n for n,h in enumerate(reversed(history)) if h["id"]==p["id"]),31)
    best = max(pool,key=lambda item:(item["score"],gap(item)))
    f = lib['features'][best["pick"]]
    return dict(best,date=day.isoformat(),headline=f[1],deck=f[2],history=history,candidates=options)

if __name__ == "__main__":
    day = (dt.datetime.now(KST)-dt.timedelta(hours=6)).date()
    item = make(day)
    (HUB/'daily.json').write_text(json.dumps(item,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(day, item['id'], item['score'])
