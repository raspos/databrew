// The hub only reads the archive's own browser-day totals. Only mlb.databrew.co.kr registers a visit.
(() => {
  const counters = document.querySelectorAll('[data-mlb-visits]');
  if (!counters.length || typeof fetch !== 'function') return;
  const format = new Intl.NumberFormat(document.documentElement.lang || 'ko');
  let updated = 0;
  let pending = false;
  async function refresh() {
    if (pending || document.hidden || Date.now() - updated < 60000) return;
    pending = true;
    try {
      const response = await fetch('https://mlb.databrew.co.kr/api/visits', {
        method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error('visits');
      const {today, total} = await response.json();
      if (!Number.isSafeInteger(today) || !Number.isSafeInteger(total) || today < 0 || total < today) {
        throw new Error('counts');
      }
      counters.forEach(el => {
        el.querySelector('[data-today]').textContent = format.format(today);
        el.querySelector('[data-total]').textContent = format.format(total);
        el.hidden = false;
      });
      updated = Date.now();
    } catch {
      counters.forEach(el => { el.hidden = true; });
    } finally {
      pending = false;
    }
  }
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', refresh);
  refresh();
})();
