"""Verify the automatic lead and both layouts without touching the published files."""
import datetime as dt
import importlib.util
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('hub_daily', ROOT / 'scripts/hub_daily.py')
daily = importlib.util.module_from_spec(spec)
spec.loader.exec_module(daily)


class HubDailyTests(unittest.TestCase):
    def test_initial_masthead_matches_verified_observations(self):
        page = (ROOT/'index.html').read_text(encoding='utf-8')
        metrics = daily.read(daily.HUB/'metrics.json')
        self.assertEqual(page, daily.render_initial_watch(page, metrics))
        for i,key in enumerate(('bok','lee','fx')):
            card = metrics[key]
            blocks = re.findall(r'<a class="metric met'+str(i)+r'"[^>]*>.*?</a>', page,re.S)
            self.assertEqual(len(blocks),1 if key=='fx' else 2)
            for block in blocks:
                self.assertIn(daily.escape(card['value'])+'<b>'+daily.escape(card['unit'])+'</b>', block)
                self.assertIn(daily.escape(card['as_of'][5:].replace('-','.'))+' 기준', block)
        self.assertIn('<div class="fx-detail"><b>'+daily.escape(metrics['fx']['value']),page)
        css=(ROOT/'hub2/home.css').read_text(encoding='utf-8')
        self.assertRegex(css,r'(?s)\.artboard \.projects \.pick-art,.*?object-fit:contain')

    def test_automatic_lead_is_stable_and_rotates(self):
        current = daily.read(daily.HUB / 'daily.json')
        day = dt.date.fromisoformat(current['date'])
        self.assertEqual(daily.make(day), current)
        next_day = day + dt.timedelta(days=1)
        result = daily.make(next_day)
        self.assertEqual(result, daily.make(next_day))
        # Retain the last normal edition if fresh evidence is insufficient.
        if result['date'] != current['date']:
            self.assertEqual(result['history'][-1]['id'], current['id'])
            self.assertGreaterEqual(len(result['candidates']), 3)
            self.assertGreaterEqual(result['score'], 15)
        self.assertEqual(sum(result['scores'].values()), result['score'])

    def test_repeated_routine_lead_rotates_without_overriding_major_event(self):
        lead = dict(id='lee', score=55, scores=dict(event=0, launch=0))
        alternative = dict(id='atlas', score=40, scores=dict(event=0, launch=0))
        self.assertEqual(daily.choose_lead([lead, alternative], ['lee','lee'])['id'], 'atlas')
        self.assertEqual(daily.choose_lead([lead, alternative], ['atlas','lee'])['id'], 'atlas')
        self.assertEqual(daily.choose_lead([lead, dict(alternative, score=39)], ['lee','lee'])['id'], 'atlas')
        self.assertEqual(daily.choose_lead([lead, dict(alternative, score=14)], ['lee'])['id'], 'lee')
        self.assertEqual(daily.choose_lead([lead, alternative], ['lee'])['id'], 'atlas')
        self.assertEqual(daily.choose_lead([dict(lead, scores=dict(event=15, launch=0)), alternative], ['lee','lee'])['id'], 'lee')

    def test_first_render_matches_daily_and_preserves_other_markup(self):
        html = (ROOT/'index.html').read_text(encoding='utf-8')
        item = daily.read(daily.HUB/'daily.json')
        library = daily.read(daily.HUB/'library.json')
        edition = daily.read(daily.HUB/'edition.json')
        rendered = daily.render_initial_lead(html, item, library, edition)
        if edition.get('auto'):
            self.assertEqual(html, rendered)
            features = re.findall(r'<section class="feature"[^>]*>.*?</section>', rendered, re.S)
            self.assertEqual(len(features),2)
            self.assertEqual(len(re.findall(r'<h1\b',rendered)),1)
            self.assertIn('<h1 class="lead-heading">',features[0])
            self.assertIn('<div class="lead-heading" role="heading" aria-level="1">',features[1])
            for feature in features:
                self.assertRegex(feature, r'class="lead-heading"[^>]*>'+re.escape(daily.escape(item['headline'][:90].strip()))+r'</(?:h1|div)>')
            self.assertEqual(rendered.count('datetime="'+item['date']+'"'), 2)
        legacy = {k:v for k,v in edition.items() if k != 'feature_id'}
        self.assertEqual(daily.render_initial_lead(html,item,library,dict(legacy,auto=False)),html)
        blank = lambda s: re.sub(r'<section class="feature"[^>]*>.*?</section>|<time class="edition-date"[^>]*>.*?</time>', '', s, flags=re.S)
        self.assertEqual(blank(html),blank(rendered))

    def test_daily_recommendations_are_distinct_and_match_first_render(self):
        current = daily.read(daily.HUB/'daily.json')
        library = daily.read(daily.HUB/'library.json')
        edition = daily.read(daily.HUB/'edition.json')
        cards = current['recommendations']
        ids = [p['id'] for p in cards]
        self.assertEqual(len(set(ids)),6)
        self.assertNotIn(current['id'],ids)
        self.assertEqual(current['mags'],ids[3:])
        for card in cards:
            self.assertIn(card['id'],library['reg'])
            self.assertTrue((ROOT/card['image']).is_file(),card)
        html = (ROOT/'index.html').read_text(encoding='utf-8')
        self.assertEqual(html,daily.render_initial_recommendations(html,current,library,edition))
        self.assertEqual(html,daily.render_initial_recommendations(html,current,library,dict(edition,auto=False)))
        if edition.get('auto'):
            reserved = {current['id'], *ids[:3]}
            override = edition.get('mags') if edition.get('mags_override') else None
            visible = ids[:3] + override if isinstance(override,list) and len(override)==3 and len(set(override))==3 and all(k in library['reg'] and k not in reserved for k in override) else ids
            for section in re.findall(r'<section class="inner projects"[^>]*>.*?</section>',html,re.S):
                for key in visible:
                    self.assertIn('href="'+library['reg'][key]['url']+'"',section)

    def test_manual_project_outside_legacy_feature_list_matches_both_layouts(self):
        html = (ROOT/'index.html').read_text(encoding='utf-8')
        current = daily.read(daily.HUB/'daily.json')
        lib = daily.read(daily.HUB/'library.json')
        selected = next(k for k in lib['reg'] if k not in {f[0] for f in lib['features']})
        manual = dict(auto=False, feature_id=selected, headline='수동 편집 검증', deck='검증 설명')
        rendered = daily.render_initial_lead(html,current,lib,manual)
        for section in re.findall(r'<section class="feature"[^>]*>.*?</section>', rendered,re.S):
            self.assertIn('수동 편집 검증',section)
            self.assertIn('href="'+lib['reg'][selected]['url']+'"',section)
            self.assertRegex(section, r'class="split"[^>]* hidden>')
        self.assertEqual(rendered,daily.render_initial_lead(rendered,current,lib,manual))

    def test_video_lead_uses_registered_episode_art(self):
        library = daily.read(daily.HUB/'library.json')
        for asset in library.get('video_lead_art',{}).values():
            self.assertTrue((ROOT/asset['src']).is_file())
            self.assertTrue(asset['ai_generated'])
            self.assertTrue(asset['alt'])
        css=(ROOT/'hub2/home.css').read_text(encoding='utf-8')
        self.assertIn('aspect-ratio:1380/888',css)

    def test_compact_cards_preserve_svg_and_copy(self):
        from html.parser import HTMLParser
        class CompactParser(HTMLParser):
            def __init__(self):
                super().__init__()
                self.active=None
                self.cards=[]
                self.svg=0
            def handle_starttag(self,tag,attrs):
                attrs=dict(attrs)
                if tag=='a' and attrs.get('class')=='compact-pick':
                    self.active=[]
                    self.svg=0
                if self.active is not None:
                    self.active.append(tag)
                    if tag=='svg':self.svg+=1
                    if tag=='p' and self.svg:raise AssertionError('Paragraph inside SVG')
            def handle_endtag(self,tag):
                if self.active is None:return
                if tag=='svg':self.svg-=1
                if tag=='a':
                    if self.svg!=0:raise AssertionError('Unclosed SVG in compact card')
                    self.cards.append(self.active)
                    self.active=None
        parser=CompactParser()
        parser.feed((ROOT/'index.html').read_text(encoding='utf-8'))
        self.assertEqual(len(parser.cards),4)
        for card in parser.cards:
            for tag in ('img','h3','p','svg'):self.assertEqual(card.count(tag),1)
            self.assertEqual(card.count('path'),2)

    def test_video_fallback_follows_latest_public_feed(self):
        feed=daily.read(ROOT/'videos/feed.json')
        day=dt.datetime.now(daily.KST).date()
        html=(ROOT/'index.html').read_text(encoding='utf-8')
        latest=daily.latest_video_entries(day,feed)
        self.assertEqual(len(latest),4)
        self.assertEqual(html,daily.render_initial_videos(html,day,feed))
        links=re.findall(r'<a class="video"[^>]*href="https://videos.databrew.co.kr/#([^"]+)"',html)
        self.assertEqual(links,[v['contentId'] for v in latest]*2)

    def test_home_image_labels_and_brand_icons(self):
        for file in ('index.html', 'en/index.html'):
            html = (ROOT / file).read_text(encoding='utf-8')
            for ext in ('ico', 'svg'):
                self.assertIn(f'href="/favicon.{ext}"', html)
                self.assertTrue((ROOT / f'favicon.{ext}').is_file())
            for tag in re.findall(r'<img\b[^>]*>', html):
                # The English hidden placeholder has no src until the people feed loads.
                if ' src="' in tag:
                    self.assertRegex(tag, r' alt="[^"]+"')
        feed = daily.read(ROOT/'videos/feed.json')
        html = (ROOT/'index.html').read_text(encoding='utf-8')
        for video in feed['items']:
            video.pop('thumbnailAlt', None)
        updated = daily.render_initial_videos(html, dt.datetime.now(daily.KST).date(), feed)
        covers = re.findall(r'<img\b[^>]*src="videos/media/[^>]*>', updated)
        self.assertEqual(len(covers), 8)
        for cover in covers:
            self.assertRegex(cover, r' alt="[^"]+"')

    def test_no_boost_for_future_or_stale_observations(self):
        day = dt.date(2026, 12, 18)
        project = dict(id='example', first_seen='2026-12-19')
        for stamp, status in [('2026-12-19', 'ok'), ('2026-12-11', 'ok'), ('2026-12-18', 'stale')]:
            reasons = daily.score(day, project, dict(as_of=stamp, status=status), [], True)
            self.assertEqual(sum(reasons.values()), 0)

    def test_dedicated_lead_art(self):
        library = daily.read(daily.HUB / 'library.json')
        for key in ('lee', 'bok', 'fx'):
            asset = library['reg'][key]['lead_art']
            self.assertEqual((asset['width'],asset['height']), (1280,720))
            self.assertTrue(asset['ai_generated'])
            self.assertTrue(asset['alt'])
            raw = (ROOT / asset['src']).read_bytes()
            self.assertEqual(raw[:4], b'RIFF')
            self.assertEqual(raw[8:12], b'WEBP')

    def test_curated_art_exists(self):
        library = daily.read(daily.HUB / 'library.json')
        for project in library['reg'].values():
            self.assertTrue((ROOT / 'thumbs/magazine' / (project['img'] + '.webp')).is_file(), project)
        for key, *_ in library['features']:
            if key not in {'mlb', 'parcel', 'politube'}:
                self.assertTrue((ROOT / 'thumbs' / (library['reg'][key]['img'] + '.webp')).is_file(), key)
        html = (ROOT / 'index.html').read_text(encoding='utf-8').split('id="projects-panel"')[0]
        self.assertEqual(html.count('class="hero-art"'), 2)
        for path in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', html):
            if not path.startswith(('https:', 'data:')):
                self.assertTrue((ROOT / path).is_file(), path)


if __name__ == '__main__':
    unittest.main()
