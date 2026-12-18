/* Enhance the two responsive layouts from the same public feeds. The built-in edition
   remains readable when a source is down. Only the hub counter registers a visit. */
(() => {
  'use strict';
  const base = document.currentScript?.src
    ? new URL('../', document.currentScript.src) : new URL('.', document.baseURI);
  const people = 'https://people.databrew.co.kr/';
  const api = 'https://countapi.mileshilliard.com/api/v1/';
  const requests = new Map();
  const mounted = new WeakSet();
  const all = (parent, selector) => Array.from(parent.querySelectorAll(selector));
  const list = items => Array.isArray(items) ? items : [];
  const clean = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  const validCount = n => Number.isSafeInteger(n) && n >= 0;
  const format = n => n.toLocaleString('en-US');
  const kst = timestamp => new Date(timestamp + 9 * 3600000).toISOString();
  const today = kst(Date.now()).slice(0, 10);

  function validDate(date) {
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date <= today && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
  }

  // Public feeds are data. Never inject HTML or executable URL schemes.
  function safeURL(value, from = base) {
    if (!clean(value)) return null;
    try {
      const url = new URL(value, from);
      if (url.username || url.password) return null;
      if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === base.origin)) return url;
    } catch { /* malformed entry */ }
    return null;
  }

  function imageURL(value, from = base) {
    const url = safeURL(value, from);
    return url && (url.origin === base.origin || /(^|\.)databrew\.co\.kr$/.test(url.hostname)) ? url.href : '';
  }

  async function load(url, cache = 'no-cache') {
    if (typeof fetch !== 'function') return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, {
        cache, credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
      });
      return response.ok ? await response.json() : null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  function once(path, cache) {
    const url = new URL(path, base).href;
    if (!requests.has(url)) requests.set(url, load(url, cache));
    return requests.get(url);
  }

  let visit;
  function hubViews() {
    if (visit) return visit;
    let hit = /^(raspos\.github\.io|(www\.)?databrew\.co\.kr)$/.test(location.hostname);
    if (new URLSearchParams(location.search).get('preview') === 'desk') hit = false;
    const key = 'databrew_hub_counted';
    // Reuse the production session flag, including on a trip through the directory.
    try { if (sessionStorage.getItem(key)) hit = false; } catch { hit = false; }
    visit = once(api + (hit ? 'hit/' : 'get/') + 'raspos_databrew_hub_total_v1', 'no-store')
      .then(data => {
        if (!validCount(data?.value)) return;
        if (hit) try { sessionStorage.setItem(key, '1'); } catch { /* storage blocked */ }
        all(document, '[data-hub-views]').forEach(el => {
          el.textContent = format(data.value);
          el.hidden = false;
        });
        return data.value;
      });
    return visit;
  }

  function reveal(el, value) {
    const field = el?.querySelector('b');
    if (field && validCount(value)) {
      field.textContent = format(value);
      el.hidden = false;
    }
  }

  // The MLB endpoint is read-only. Only the archive itself counts a visitor.
  let archiveRequest, refreshed = 0;
  const archiveCounters = new Set();
  async function refreshArchive() {
    if (document.hidden || !archiveCounters.size) return;
    if (!archiveRequest || Date.now() - refreshed > 60000) {
      refreshed = Date.now();
      archiveRequest = load('https://mlb.databrew.co.kr/api/visits', 'no-store');
    }
    const data = await archiveRequest;
    const ok = validCount(data?.today) && validCount(data?.total) && data.total >= data.today;
    for (const box of archiveCounters) {
      const [day, total] = all(box, 'b');
      if (ok && day && total) {
        day.textContent = format(data.today);
        total.textContent = format(data.total);
        box.hidden = false;
      } else box.hidden = true;
    }
  }
  document.addEventListener('visibilitychange', refreshArchive);
  window.addEventListener('pageshow', refreshArchive);
  window.addEventListener('online', refreshArchive);

  function counts(root, edition) {
    all(root, '.counter, .archive-count, .story-pv').forEach(el => {
      el.hidden = true;
      all(el, 'b').forEach(b => { b.textContent = ''; });
    });
    const counters = all(root, '.counter');
    if (counters.length) hubViews().then(n => counters.forEach(el => reveal(el, n)));
    const archive = root.querySelector('.archive-count');
    if (archive && (edition.pick ?? 0) === 0 &&
        root.querySelector('.feature .cta')?.hostname === 'mlb.databrew.co.kr') {
      archiveCounters.add(archive);
      refreshArchive();
    }
  }

  function storyViews(card) {
    const counter = card.querySelector('.story-pv');
    const id = /^\/(?:databrew\/)?articles\/([\w-]+)\/?$/.exec(card.pathname)?.[1];
    if (!counter || !id || (card.origin !== base.origin && card.hostname !== 'databrew.co.kr')) return;
    const key = id.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    once(api + 'get/databrew_pv_articles_' + key, 'no-store').then(data => { if (validCount(data?.value) && data.value >= 100) reveal(counter, data.value); });
  }

  function articles(feed) {
    return list(feed).filter(a => a && (!a.status || a.status === 'published') &&
      validDate(a.date) && clean(a.title) && safeURL(a.url) &&
      (/^articles\/[\w-]+\/$/.test(a.url) || /^https:\/\//i.test(a.url)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function ordered(items, order, size) {
    const first = Array.from(new Map(items.map(item => [item.url || item.contentId, item])).values()).slice(0, size);
    const indices = new Set([...list(order), ...first.keys()]);
    return Array.from(indices).filter(i => Number.isInteger(i) && i >= 0 && i < first.length).map(i => first[i]);
  }

  function fillStories(root, feed, order) {
    const cards = all(root, '.storylist .story');
    const items = ordered(articles(feed), order, cards.length);
    // Keep the edition’s curated thumbnails where their article has not changed.
    const art = new Map(cards.map(card => [card.pathname, card.querySelector('.storyimg')]));
    if (items.length) cards.forEach((card, i) => {
      const item = items[i];
      card.hidden = !item;
      if (!item) return;
      const url = safeURL(item.url);
      card.href = url.href;
      card.setAttribute('aria-label', item.title);
      card.querySelector('h3').textContent = item.title;
      card.querySelector('.metadata strong').textContent = clean(item.tag) || clean(item.outlet) || 'STORIES';
      const date = card.querySelector('time');
      date.dateTime = item.date;
      date.textContent = item.date.slice(5).replace('-', '.');
      const original = card.querySelector('.storyimg');
      const saved = art.get(url.pathname);
      if (saved) {
        if (saved !== original) original?.replaceWith(saved.cloneNode(true));
      } else {
        const src = imageURL(item.representative?.path) || imageURL(item.image);
        if (!src) { original?.remove(); return; }
        const image = new Image();
        image.className = 'storyimg';
        image.loading = 'lazy';
        image.alt = clean(item.representative?.alt);
        image.onerror = () => image.remove();
        image.src = src;
        original?.replaceWith(image);
      }
    });
    cards.filter(c => !c.hidden).forEach(storyViews);
  }

  // Ordered editorial choices, then a distinct series, then the most recent remaining video.
  function pickVideos(entries, order, explicit) {
    const orderedItems = ordered(entries, order, Math.max(4, entries.length));
    const preferred = list(explicit).map(id => entries.find(v => v.contentId === id)).filter(Boolean);
    const pool = Array.from(new Map([...preferred, ...orderedItems].map(v => [v.contentId, v])).values());
    if (!pool.length) return [];
    const first = pool[0], other = pool.find(v => v.seriesId !== first.seriesId);
    return [first, ...(other ? [other] : []), ...pool.filter(v => v !== first && v !== other)].slice(0,3);
  }
  function coverHook(v) {
    // Use only words or numbers from the verified feed. The title is shown separately.
    if (clean(v.hubCoverText)) return clean(v.hubCoverText).slice(0,36);
    const n = clean(v.title).match(/[\d,.]+\s*(?:억\s*달러|조\s*원|억\s*원|만\s*명|대|㎞|%|위)/);
    if(n) return n[0];
    if(v.seriesId==='ranked' && clean(v.subtitle)) return clean(v.subtitle).slice(0,28);
    const hooks={'atlas-006-nor':'석유 수익','atlas-005-nld':'농산물 수출','atlas-003-isl':'알루미늄'};
    return hooks[v.contentId] || clean(v.country) || clean(v.subtitle).slice(0,24) || clean(v.seriesName);
  }
  function fillVideos(root, feed, order, explicit) {
    const cards = all(root, '.tiles .video');
    const folder = new URL('videos/', base);
    const entries = list(feed?.items).filter(v => v?.status === 'published' &&
      validDate(v.publishedAt) && /^[a-z0-9][a-z0-9_-]*$/.test(clean(v.contentId)) &&
      clean(v.seriesName) && clean(v.title) && Number.isInteger(v.duration) && v.duration > 0 &&
      safeURL(v.videoUrl, folder) && imageURL(v.thumbnailUrl, folder))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const items = pickVideos(entries, order, explicit);
    if (!items.length) return;
    const pad = n => String(n).padStart(2, '0');
    cards.forEach((card, i) => {
      const v = items[i];
      card.hidden = !v;
      if (!v) return;
      card.href = 'https://videos.databrew.co.kr/#' + encodeURIComponent(v.contentId);
      card.setAttribute('aria-label', v.title);
      card.querySelector('h3').textContent = v.title;
      card.querySelector('.cliptext strong').textContent = v.seriesName;
      card.querySelector('.duration').textContent = pad(Math.floor(v.duration / 60)) + ':' + pad(v.duration % 60);
      const poster = card.querySelector('.poster'), image = poster.querySelector('img');
      poster.dataset.series = clean(v.seriesId);
      poster.querySelector('.poster-copy span').textContent = v.seriesId === 'atlas' ? '사회과부도' : v.seriesName;
      poster.querySelector('.poster-copy b').textContent = coverHook(v);
      image.alt = ''; image.loading = 'lazy'; image.hidden = false;
      image.onerror = () => { image.hidden = true; };
      image.style.objectPosition = '';
      image.src = imageURL(v.thumbnailUrl, folder);
    });
  }

  function portrait(root) {
    const image = root.querySelector('.person-original');
    const article = root.querySelector('.people-sheet');
    const full = root.querySelector('.fullpic');
    if (!image || !article || !full) return;
    const preview = document.getElementById('preview5');
    if (preview?.showModal) full.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const photo = preview.querySelector('img');
      photo.src = image.src;
      photo.alt = image.alt;
      preview.querySelector('h3').textContent = full.title;
      const [source, original] = all(preview, '.src5 a');
      if (source) source.href = article.href;
      if (original) original.href = full.href;
      if (!preview.open) preview.showModal();
    };
    once(people + 'api/people.json').then(feed => {
      const item = feed?.items?.[0];
      if (!validDate(item?.date) || !clean(item.name) || !clean(item.title) ||
          (item.status && item.status !== 'published')) return;
      const url = safeURL(item.url, people), original = safeURL(item.image, people);
      if (url?.origin !== new URL(people).origin || original?.origin !== url.origin) return;
      const update = () => {
        article.href = url.href;
        article.setAttribute('aria-label', '숫자로 보는 ' + item.name + ' · ' + item.title);
        full.href = original.href;
        full.title = item.name + ' 원본 인포그래픽';
        image.alt = article.getAttribute('aria-label');
      };
      if (full.href === original.href) { update(); return; }
      // Swap the links and picture together only after the new original has loaded.
      const next = new Image();
      next.onload = () => { image.src = next.src; update(); };
      next.src = original.href;
    });
  }

  function newsItems(activity, stories, threads) {
    const posts = [];
    function post(filter, id, value, timestamp) {
      const day = clean(timestamp).slice(0, 10);
      const text = clean(value);
      if (!clean(id) || !text || !validDate(day)) return;
      const exact = timestamp.length > 10;
      const time = Date.parse(exact ? timestamp : day + 'T12:00:00+09:00');
      if (!Number.isFinite(time) || (exact && time > Date.now())) return;
      const stamp = exact ? kst(time) : day;
      const label = exact && stamp.startsWith(today) ? stamp.slice(11, 16) : stamp.slice(5, 10).replace('-', '.');
      const url = new URL('now/', base);
      url.searchParams.set('filter', filter);
      url.searchParams.set('item', id);
      posts.push({ id, text, time, label, timestamp, url: url.href });
    }
    for (const p of list(activity?.projects)) {
      if (p?.first_seen && clean(p.name) && !p.paused) post('projects', p.id, p.name + ' 공개', p.first_seen);
    }
    for (const w of list(activity?.watch)) {
      if (w?.day && !['bok', 'lee', 'fx'].includes(w.service)) post('watch', w.id, w.title, w.day);
    }
    for (const a of articles(stories)) post('stories', a.id, a.title, a.date);
    for (const p of list(threads?.posts)) if (p?.timestamp) post('threads', p.id, p.text, p.timestamp);
    return posts.sort((a, b) => b.time - a.time)
      .filter((p, i, rows) => rows.findIndex(row => row.id === p.id) === i).slice(0, 8);
  }

  function ticker(root, items) {
    const area = root.querySelector('.now');
    if (!area) return;
    const slots = all(area, '.flash-item');
    const controls = area.querySelector('.arrows');
    if (!slots.length || !items.length) { if (controls) controls.hidden = true; return; }
    let start = 0;
    function render(delta) {
      start = (start + delta + items.length) % items.length;
      slots.forEach((slot, i) => {
        slot.hidden = i >= items.length;
        if (slot.hidden) return;
        const data = items[(start + i) % items.length];
        const link = slot.querySelector('a');
        const time = slot.querySelector('time');
        time.textContent = data.label;
        time.dateTime = data.timestamp;
        link.href = data.url;
        link.title = link.textContent = data.text;
        link.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0';
        slot.style.minWidth = '0';
        slot.style.flex = '1 1 0';
      });
    }
    render(0);
    if (items.length <= slots.length) { if (controls) controls.hidden = true; return; }
    if (controls) {
      all(controls, 'svg').forEach((icon, i, icons) => {
        const dir = i === 0 && icons.length > 1 ? -1 : 1;
        let button = icon.closest('button');
        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          button.style.cssText = 'display:flex;align-items:center;border:0;background:none;padding:0;min-height:36px;cursor:pointer';
          icon.replaceWith(button);
          button.append(icon);
        }
        button.setAttribute('aria-label', dir < 0 ? '이전 소식' : '다음 소식');
        button.onclick = () => render(dir);
      });
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      if (!area.isConnected) { clearInterval(timer); return; }
      if (!document.hidden && !reduced?.matches && area.offsetWidth && !area.matches(':hover') &&
          !area.contains(document.activeElement)) render(1);
    }, 4900);
  }

  function sharing(root) {
    all(root, '[data-subscribe]').forEach(el => { el.href = new URL('rss.xml', base).href; });
    all(root, '[data-share]').forEach(el => {
      const url = 'https://databrew.co.kr/';
      const fallback = 'mailto:?subject=databrew&body=' + encodeURIComponent(url);
      if (el.matches('a')) el.href = fallback;
      el.onclick = async event => {
        event.preventDefault();
        try {
          if (navigator.share) return await navigator.share({ title: 'databrew', url });
          await navigator.clipboard.writeText(url);
          const original = el.getAttribute('aria-label') || '공유하기';
          el.setAttribute('aria-label', '링크 복사 완료');
          setTimeout(() => el.setAttribute('aria-label', original), 1800);
        } catch (error) { if (error.name !== 'AbortError') location.href = fallback; }
      };
    });
  }

  window.dbFeeds = (root, edition = {}) => {
    if (!root || mounted.has(root)) return;
    mounted.add(root);
    counts(root, edition);
    portrait(root);
    sharing(root);
    const stories = once('articles.json');
    stories.then(feed => fillStories(root, feed, edition.stories));
    once('videos/feed.json').then(feed => fillVideos(root, feed, edition.videos, edition.video_ids));
    Promise.all([once('now/activity.json'), stories, once('now/threads.json')])
      .then(results => ticker(root, newsItems(...results)));
  };
})();
