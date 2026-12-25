/* The same feed and player serve the Korean and English hubs. */
(function () {
  'use strict';
  const section = document.getElementById('videos');
  if (!section) return;
  const base = new URL('.', document.currentScript.src);
  // Only the explicitly injected, local review copy may contain unpublished items.
  const preview = location.protocol === 'file:' && Array.isArray(window.__videosPreview)
    ? window.__videosPreview : null;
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
      if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === base.origin) ||
          (preview && url.protocol === 'file:' && !url.host)) return url.href;
    } catch { /* Ignore an invalid entry without breaking the rest of the hub. */ }
    return null;
  }

  function localize(item) {
    if (!item) return null;
    const draft = preview && item.status === 'preview';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(item.publishedAt) && Number.isFinite(Date.parse(item.publishedAt))
      && new Date(item.publishedAt).toISOString().slice(0, 10) === item.publishedAt ? item.publishedAt : '';
    if ((!draft && (item.status !== 'published' || !date)) || !item.contentId || !item.seriesId ||
        !item.seriesName || !item.title || !item.episode || !Number.isInteger(item.duration) ||
        item.duration < 1) return null;
    const get = key => (en && item.en?.[key]) || item[key] || '';
    const video = safeUrl(item.videoUrl), poster = safeUrl(item.thumbnailUrl);
    if (!video || !poster) return null;
    return {
      video, poster, captions: safeUrl(item.captionsUrl), id: item.contentId,
      allowDownload: item.allowDownload === true && new URL(video).origin === location.origin,
      related: safeUrl(item.relatedUrl), project: item.relatedProjectId,
      linkText: get('relatedLabel') || label('관련 콘텐츠 보기', 'Related content'),
      series: get('seriesName') + ' · ' + String(item.episode).padStart(3, '0'),
      title: get('title'),
      posterAlt: (en ? item.en?.thumbnailAlt : item.thumbnailAlt) || '',
      date, seriesId: item.seriesId,
      cues: preview && Array.isArray(item.cues) ? item.cues : null,
      duration: Math.floor(item.duration / 60) + ':' + pad(item.duration % 60)
    };
  }

  async function featuredVideos() {
    // register-video.cjs writes newest-first pages. Stop as soon as two series are found.
    const visited = new Set();
    let file = 'feed.json', first, fallback;
    while (file && !visited.has(file)) {
      visited.add(file);
      let page;
      if (preview) page = { items: preview };
      else {
        try {
          const response = await fetch(new URL(file, base), { cache: 'no-cache' });
          if (!response.ok) break;
          page = await response.json();
        } catch { break; } // Keep the latest pair even if an older page is unavailable.
      }
      if (!Array.isArray(page?.items)) break;
      const items = page.items.map(localize).filter(Boolean);
      if (!preview) items.sort((a, b) => b.date.localeCompare(a.date));
      for (const item of items) {
        if (!first) first = item;
        else if (item.id !== first.id) {
          if (item.seriesId !== first.seriesId) return [first, item];
          if (!fallback) fallback = item;
        }
      }
      file = /^feed-\d+\.json$/.test(page.older) ? page.older : null;
    }
    return [first, fallback].filter(Boolean);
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

  function addTranscript(stage, video, item) {
    if (!item.captions && !item.cues?.length) return;
    const panel = element('div', 'video-transcript');
    const heading = element('h4', '', label('스크립트', 'Transcript · Korean'));
    heading.id = 'video-transcript-label';
    const list = element('ol', 'video-cues');
    list.lang = 'ko';
    list.setAttribute('aria-labelledby', heading.id);
    const status = element('p', 'video-feedback', label('자막을 읽고 있습니다.', 'Loading captions…'));
    status.setAttribute('role', 'status');
    panel.append(heading, status, list);
    stage.append(panel);
    const unavailable = () => {
      status.textContent = label('스크립트를 불러올 수 없습니다.', 'Transcript unavailable.');
    };
    function validCue(c) {
      return c && Number.isFinite(c.start) && c.start >= 0 && Number.isFinite(c.end) &&
        c.end > c.start && typeof c.text === 'string' && c.text.trim();
    }
    function render(valid) {
      if (!valid.length) return unavailable();
      const buttons = valid.map(cue => {
        const row = element('li');
        const button = element('button', 'video-cue');
        const time = Math.floor(cue.start / 60) + ':' + pad(Math.floor(cue.start % 60));
        button.append(element('span', 'video-time', time), element('span', '', cue.text));
        button.setAttribute('aria-label', time + '부터 재생 · ' + cue.text);
        button.onclick = () => {
          video.currentTime = cue.start;
          video.play().catch(() => {});
        };
        row.append(button);
        list.append(row);
        return button;
      });
      status.hidden = true;
      let active = -1;
      function sync() {
        const time = video.currentTime;
        const index = valid.findIndex(cue => cue.start <= time && time < cue.end);
        if (index === active) return;
        if (active !== -1) buttons[active].removeAttribute('aria-current');
        active = index;
        if (active < 0) return;
        const button = buttons[active];
        button.setAttribute('aria-current', 'true');
        // Scroll the list alone, never the document. Respect keyboard browsing.
        if (list.contains(document.activeElement) && document.activeElement !== button) return;
        const y = button.offsetTop;
        if (y < list.scrollTop || y + button.offsetHeight > list.scrollTop + list.clientHeight)
          list.scrollTop = Math.max(0, y - (list.clientHeight - button.offsetHeight) / 2);
      }
      for (const event of ['timeupdate', 'seeking', 'seeked', 'loadedmetadata', 'ended'])
        video.addEventListener(event, sync);
      sync();
    }
    if (item.cues?.length) {
      const cues = item.cues.filter(validCue);
      render(cues);
      // A local file cannot fetch a sibling VTT in all browsers. Use the same cues for CC.
      if (window.VTTCue) {
        const cc = video.addTextTrack('captions', '한국어', 'ko');
        cc.mode = 'hidden';
        for (const cue of cues) cc.addCue(new VTTCue(cue.start, cue.end, cue.text));
      }
      return;
    }
    // The native parser handles cue identifiers, settings, markup and multi-line WebVTT.
    const track = element('track');
    track.kind = 'captions';
    track.srclang = 'ko';
    track.label = '한국어';
    track.addEventListener('load', () => render(Array.from(track.track.cues || [], cue => ({
      start: cue.startTime, end: cue.endTime, text: cue.getCueAsHTML().textContent
    })).filter(validCue)), { once: true });
    track.addEventListener('error', unavailable, { once: true });
    track.src = item.captions;
    video.append(track);
    track.track.mode = 'hidden';
  }

  // Only a user gesture reaches this function. No media element or MP4 request before it.
  function play(item) {
    const modal = dialog('video-player', item.title);
    const stage = element('div', 'video-stage');
    const video = element('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = item.poster;
    video.setAttribute('aria-label', item.title);
    stage.append(video);
    addTranscript(stage, video, item);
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
    modal.append(stage, feedback);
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

  function card(item) {
    const row = element('div', 'video-open');
    const poster = element('span', 'video-poster');
    const img = element('img');
    img.alt = item.posterAlt;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 432;
    img.height = 768;
    img.src = item.poster;
    poster.append(img, element('span', 'video-play'), element('span', 'video-duration', item.duration));
    const copy = element('div', 'video-copy');
    copy.append(element('span', 'video-name', item.series));
    const title = element('button', 'video-title', item.title);
    title.setAttribute('aria-haspopup', 'dialog');
    title.setAttribute('aria-label', label('재생', 'Play') + ' · ' + item.title + ' · ' + item.duration);
    title.onclick = () => play(item);
    copy.append(title);
    if (item.date) {
      const date = element('time', 'video-date', item.date.replace(/-/g, '.'));
      date.dateTime = item.date;
      copy.append(date);
    }
    row.append(poster, copy);
    return row;
  }

  featuredVideos().then(items => {
    if (!items.length) return;
    section.querySelector('.stories-sub').textContent = label('영상과 스크립트로 보는 데이터 이야기', 'Data stories with Korean transcripts');
    section.querySelector('.video-latest').append(...items.map(card));
    const all = section.querySelector('.video-all');
    all.removeAttribute('aria-haspopup');
    all.onclick = () => location.assign(preview ? new URL('index.html', base).href : 'https://videos.databrew.co.kr/');
    section.hidden = false;
    // The fragment may have been resolved before the asynchronous feed arrived.
    if (location.hash === '#videos') section.scrollIntoView({ block: 'center', behavior: 'instant' });
  }).catch(() => { /* The hub remains usable if the video feed is unavailable. */ });
})();
