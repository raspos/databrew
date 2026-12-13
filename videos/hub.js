/* The same feed and player serve the Korean and English hubs. */
(function () {
  'use strict';
  const section = document.getElementById('videos');
  if (!section) return;
  const base = new URL('.', document.currentScript.src);
  const en = document.documentElement.lang === 'en';
  const label = (ko, english) => en ? english : ko;
  const pad = value => String(value).padStart(2, '0');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  }

  function safeUrl(path) {
    if (!path || typeof path !== 'string') return null;
    try {
      const url = new URL(path, base);
      if (url.protocol === 'https:' || url.origin === base.origin) return url.href;
    } catch { /* Ignore an invalid entry without breaking the rest of the hub. */ }
    return null;
  }

  function localize(item) {
    if (!item || item.status !== 'published' || !item.contentId || !item.seriesId ||
        !item.seriesName || !item.title || !item.episode || !Number.isInteger(item.duration) ||
        item.duration < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(item.publishedAt)) return null;
    const get = key => (en && item.en?.[key]) || item[key] || '';
    const video = safeUrl(item.videoUrl), poster = safeUrl(item.thumbnailUrl);
    if (!video || !poster) return null;
    return {
      video, poster, captions: safeUrl(item.captionsUrl), id: item.contentId,
      allowDownload: item.allowDownload === true && new URL(video).origin === location.origin,
      related: safeUrl(item.relatedUrl), project: item.relatedProjectId,
      linkText: get('relatedLabel') || label('관련 콘텐츠 보기', 'Related content'),
      series: get('seriesName') + ' · ' + String(item.episode).padStart(3, '0'),
      country: get('country') || item.countryCode, title: get('title'), subtitle: get('subtitle'),
      date: item.publishedAt,
      duration: Math.floor(item.duration / 60) + ':' + pad(item.duration % 60)
    };
  }

  async function readPage(file, visited = new Set()) {
    visited.add(file);
    const response = await fetch(new URL(file, base), { cache: 'no-cache' });
    if (!response.ok) throw new Error('Video feed unavailable');
    const page = await response.json();
    const items = page.items.map(localize).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
    const older = /^feed-\d+\.json$/.test(page.older) && !visited.has(page.older) ? page.older : null;
    if (!items.length && older) return readPage(older, visited);
    return { items, older };
  }

  function relatedLink(item) {
    const link = element('a', 'video-related', item.linkText + ' ↗');
    link.href = item.related;
    link.target = '_blank';
    link.rel = 'noopener';
    link.addEventListener('click', event => {
      const sdk = window.__databrewAnalytics;
      if (!sdk?.track) return;
      // Account for this link once, before the pilot's generic outbound listener.
      event.stopPropagation();
      sdk.track(item.project ? 'internal_project_click' : 'feature_use', {
        feature_id: 'video_related', content_id: item.id, target_project_id: item.project
      });
    });
    return link;
  }

  function dialog(kind, title) {
    const modal = element('dialog', 'video-dialog ' + kind);
    const header = element('div', 'video-dialog-head');
    const heading = element('h3', '', title);
    heading.id = kind + '-title';
    modal.setAttribute('aria-labelledby', heading.id);
    const close = element('button', 'video-close', label('닫기', 'Close'));
    close.onclick = () => modal.close();
    header.append(heading, close);
    modal.append(header);
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const box = modal.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) modal.close();
    });
    section.append(modal);
    return modal;
  }

  // Only a user gesture reaches this function. No media element or MP4 request before it.
  function play(item) {
    const modal = dialog('video-player', item.title);
    const video = element('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = item.poster;
    video.setAttribute('aria-label', item.title);
    if (item.captions) {
      const track = element('track');
      track.kind = 'captions';
      track.srclang = 'ko';
      track.label = '한국어';
      track.src = item.captions;
      video.append(track);
    }
    video.addEventListener('playing', () => {
      window.__databrewAnalytics?.track('feature_use', { feature_id: 'video_play', content_id: item.id });
    }, { once: true });
    const feedback = element('p', 'video-feedback');
    feedback.setAttribute('role', 'status');
    feedback.hidden = true;
    video.onerror = () => {
      feedback.textContent = label('영상을 재생할 수 없습니다. 잠시 후 다시 시도해 주세요.', 'Could not play this video. Please try again later.');
      feedback.hidden = false;
    };
    modal.append(video, feedback);
    const actions = element('div', 'video-actions');
    if (item.related) {
      const link = relatedLink(item);
      link.addEventListener('click', () => video.pause());
      actions.append(link);
    }
    if (item.allowDownload) {
      const download = element('a', 'video-download', label('MP4 다운로드 ↓', 'Download MP4 ↓'));
      download.href = item.video;
      download.download = '';
      actions.append(download);
    }
    if (actions.childElementCount) modal.append(actions);
    modal.addEventListener('close', () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      modal.remove();
    }, { once: true });
    modal.showModal();
    video.src = item.video;
    // If the browser requires another tap, keep the native controls available.
    video.play().catch(() => {});
  }

  function card(item, featured) {
    const row = element('div', 'video-open');
    const poster = element('span', 'video-poster');
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 432;
    img.height = 768;
    img.src = item.poster;
    poster.append(img, element('span', 'video-play'), element('span', 'video-duration', item.duration));
    const copy = element('div', 'video-copy');
    const name = featured ? item.country : [item.series, item.country].filter(Boolean).join(' · ');
    if (name) copy.append(element('span', 'video-name', name));
    const title = element('button', 'video-title', item.title);
    title.setAttribute('aria-haspopup', 'dialog');
    title.setAttribute('aria-label', label('재생', 'Play') + ' · ' + item.title + ' · ' + item.duration);
    title.onclick = () => play(item);
    copy.append(title);
    if (featured && item.subtitle) copy.append(element('span', 'video-subtitle', item.subtitle));
    const date = element('time', 'video-date', item.date.replace(/-/g, '.'));
    date.dateTime = item.date;
    copy.append(date);
    if (featured && item.related) copy.append(relatedLink(item));
    row.append(poster, copy);
    return row;
  }

  function showArchive(first) {
    const modal = dialog('video-archive', label('전체 영상', 'All videos'));
    const list = element('ol', 'video-list');
    const more = element('button', 'video-more', label('이전 영상 더 보기', 'Load older videos'));
    const seen = new Set();
    modal.append(list, more);
    let next;
    function appendPage(page) {
      page.items.forEach(item => {
        const li = element('li');
        li.append(card(item, false));
        list.append(li);
      });
      next = page.older;
      more.hidden = !next || seen.has(next);
    }
    more.onclick = async () => {
      more.disabled = true;
      const start = list.children.length;
      try {
        const page = await readPage(next);
        seen.add(next);
        appendPage(page);
        more.textContent = label('이전 영상 더 보기', 'Load older videos');
        if (modal.open) list.children[start]?.querySelector('button').focus();
      } catch {
        more.textContent = label('이전 영상 다시 불러오기', 'Retry loading older videos');
      } finally { more.disabled = false; }
    };
    appendPage(first);
    modal.addEventListener('close', () => modal.remove(), { once: true });
    modal.showModal();
  }

  readPage('feed.json').then(page => {
    const latest = page.items[0];
    if (!latest) return;
    section.querySelector('.stories-sub').textContent = latest.series;
    section.querySelector('.video-latest').append(card(latest, true));
    section.querySelector('.video-all').onclick = () => showArchive(page);
    section.hidden = false;
    // The fragment may have been resolved before the asynchronous feed arrived.
    if (location.hash === '#videos') section.scrollIntoView({ block: 'center', behavior: 'instant' });
  }).catch(() => { /* The hub remains usable if the video feed is unavailable. */ });
})();
