// Read the project’s counter only when its directory card comes into view.
(() => {
  const counters = document.querySelectorAll('[data-project-visits]')
  if (!counters.length || !window.IntersectionObserver) return
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const card = entry.target
      observer.unobserve(card)
      show(card.querySelector('[data-project-visits]'))
    }
  })
  async function show(el) {
    try {
      const response = await fetch(el.dataset.projectVisits, {
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(7000)
      })
      if (!response.ok) return
      const {today, total} = await response.json()
      if (!Number.isSafeInteger(today) || !Number.isSafeInteger(total) || today < 0 || total < today) return
      el.querySelector('[data-today]').textContent = today.toLocaleString('ko-KR')
      el.querySelector('[data-total]').textContent = total.toLocaleString('ko-KR')
      el.hidden = false
    } catch { /* The project link remains usable while its counts are unavailable. */ }
  }
  for (const el of counters) observer.observe(el.closest('.card'))
})()
