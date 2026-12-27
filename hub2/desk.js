// Loaded only from the authenticated article list. The editor never sees a token.
const watch = ['스포츠', '경제·기업', '정치·사회', '생활'];
const delays = [8, 12, 16, 0];
const orderSizes = {topics: 6, stories: 4, videos: 4};

async function read(path) {
  const res = await fetch('../' + path + '?edition=' + Math.floor(Date.now()/60000), {cache: 'no-store', mode: 'same-origin'});
  if (!res.ok) throw Error('자료를 불러오지 못했습니다.');
  return res.json();
}

function check(condition, message) {
  if (!condition) throw Error(message);
}

function plain(text, max, label) {
  check(typeof text === 'string' && text.trim() && text.length <= max &&
    !/[<>\u0000-\u0009\u000b-\u001f\u007f]/.test(text),
    label + '을 확인하세요. 꺾쇠괄호 없이 ' + max + '자 이내로 입력하세요.');
  return text.trim();
}

function feature(data, library) {
  const id = data.feature_id || data.featured?.id || library.features[data.pick]?.[0];
  check(typeof id === 'string' && Object.hasOwn(library.reg, id), '대표 프로젝트를 선택하세요.');
  const index = library.features.findIndex(f => f[0] === id);
  const result = {pick: Math.max(0, index), headline: plain(data.headline, 60, '제목'), deck: plain(data.deck, 160, '설명')};
  if (data.feature_id || data.featured?.id) result.feature_id = id;
  return result;
}

// Construct a fresh, allowlisted record for both preview and publication.
function edition(data, library) {
  check(typeof data.auto === 'boolean', '자동 편집 설정을 확인하세요.');
  const result = {auto: data.auto, ...feature(data, library)};
  for (const [key, count] of Object.entries(orderSizes)) {
    const ids = data[key];
    check(Array.isArray(ids) && ids.length === count && new Set(ids).size === count &&
      ids.every(i => Number.isInteger(i) && i >= 0 && i < count), '편집 순서를 확인하세요.');
    result[key] = ids.slice();
  }
  check(Array.isArray(data.mags) && data.mags.length === 3 && new Set(data.mags).size === 3 &&
    data.mags.every(id => typeof id === 'string' && Object.hasOwn(library.reg, id)),
    '서로 다른 추천 프로젝트 세 개를 선택하세요.');
  check(Number.isInteger(data.first) && watch[data.first] && delays.includes(data.speed), 'WATCH 설정을 확인하세요.');
  return {...result, mags: data.mags.slice(), ...(data.mags_override === true ? {mags_override:true} : {}), first: data.first, speed: data.speed};
}

const template = `<style>
  #editionDesk{color:var(--ink);background:var(--cell);padding:0;border:1px solid var(--rule);border-radius:12px;width:min(710px,96vw);max-height:94dvh}
  #editionDesk::backdrop{background:rgba(6,36,51,.65)}
  #editionDesk header,#editionDesk .actions,#editionDesk .move{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #editionDesk header,#editionDesk .bottom{padding:14px 18px;background:var(--cell)}
  #editionDesk header{border-bottom:1px solid var(--rule)}
  #editionDesk h2{margin:0;flex:1;font-size:20px}
  #editionDesk nav{display:flex;gap:6px;padding:12px 14px 0;flex-wrap:wrap}
  #editionDesk nav button{font-size:14px;padding:8px 10px}
  #editionDesk nav [aria-pressed=true]{color:#F2C4A0;background:#062433}
  #editionDesk section{padding:6px 18px 16px}
  #editionDesk textarea{min-height:0;resize:vertical;font:inherit;line-height:1.5}
  #editionDesk .bottom{border-top:1px solid var(--rule);position:sticky;bottom:0}
  #editionDesk .actions button:first-child{margin-right:auto}
  #editionDesk .move{padding:8px 0;border-bottom:1px solid var(--rule)}
  #editionDesk .move span{color:var(--muted);font-family:var(--mono)}
  #editionDesk .move b{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:500}
  #editionDesk .move button{min-width:42px}
  #editionDesk .mag{display:grid;grid-template-columns:minmax(0,1fr) 32%;align-items:center;gap:12px;margin:12px 0}
  #editionDesk img{width:100%;aspect-ratio:20/9;object-fit:cover;border-radius:4px}
  #editionDesk .feedback{margin:0 0 10px;font-size:13px}
  #editionDesk .feedback[data-tone=bad]{color:var(--bad)}
  #editionDesk .feedback[data-tone=ok]{color:var(--ok)}
  @media(max-width:480px){#editionDesk button{padding:8px;font-size:13px}#editionDesk nav button{padding:7px;font-size:13px}#editionDesk .actions{gap:5px}#editionDesk .bottom{padding:12px}}
</style>
<header><h2 id="editionTitle">지면 편집</h2><button data-close>닫기</button></header>
<nav aria-label="지면 편집 영역">
  <button>오늘의 특집</button><button>노출 순서</button><button>추천 프로젝트</button><button>WATCH</button>
</nav>
<section>
  <label><input type="checkbox" name="auto"> 매일 자동 선정한 특집 사용</label>
  <p class="hint" data-mode></p>
  <label>대표 프로젝트<select name="pick"></select></label>
  <label>제목 · 60자 이내<textarea name="headline" maxlength="60" rows="2"></textarea></label>
  <label>설명 · 160자 이내<textarea name="deck" maxlength="160" rows="3"></textarea></label>
</section>
<section hidden>
  <label>순서를 바꿀 영역<select name="group">
   <option value="topics">주제</option><option value="stories">STORIES</option><option value="videos">VIDEOS</option>
  </select></label>
  <p class="hint">기사와 영상은 최신 4편의 순서를 바꿉니다. 새 글이나 영상이 나오면 같은 순서가 새 목록에 적용됩니다.</p>
  <div data-order></div>
</section>
<section hidden>
  <p class="hint">추천 프로젝트 아래쪽 세 칸을 고르세요. 변경하면 자동 특집과 별도로 저장됩니다. 중복되는 날은 자동 추천을 표시합니다.</p>
  <div data-mag></div>
</section>
<section hidden>
  <label>처음 보일 주제<select name="first"></select></label>
  <label>주제 넘김 간격<select name="speed"></select></label>
  <p class="hint">독자가 동작 줄이기를 설정한 경우 자동 넘김이 멈춥니다.</p>
</section>
<div class="bottom">
  <p class="feedback" role="status" aria-live="polite"></p>
  <div class="actions"><button data-undo>변경 취소</button><button data-preview>미리보기 ↗</button><button data-apply class="primary">운영 지면에 적용</button></div>
</div>`;

export async function openDesk(saved, publish, signedIn) {
  const [lib, articles, videos, daily, activity] = await Promise.all([
    read('hub2/library.json'), read('articles.json').catch(() => []),
    read('videos/feed.json').catch(() => null), read('hub2/daily.json').catch(() => null),
    read('now/activity.json').catch(() => null)
  ]);
  if (!signedIn() || document.getElementById('editionDesk')) return;
  const original = edition(saved, lib);
  let automatic;
  try { automatic = feature({...daily, headline: daily.headline.slice(0,60), deck: daily.deck.slice(0,160)}, lib); } catch { automatic = feature(original, lib); }
  if (original.auto) {
    Object.assign(original, automatic);
    if (!original.mags_override && daily?.mags?.length === 3) original.mags = daily.mags.slice();
  }
  function latest(rows, date) {
    return [...new Map(rows.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x[date]) && x.title)
      .sort((a,b) => b[date].localeCompare(a[date]))
      .map(x => [x.url || x.contentId, x.title])).values()].slice(0, 4);
  }
  const titles = {
    topics: lib.topics.map(t => t[0]),
    stories: latest(articles.filter(a => a && (!a.status || a.status === 'published') &&
      (/^articles\/[\w-]+\/$/.test(a.url) || /^https:\/\//i.test(a.url))), 'date'),
    videos: latest((videos?.items || []).filter(v => v?.status === 'published' &&
      v.seriesName && v.contentId && v.duration > 0 && v.videoUrl && v.thumbnailUrl), 'publishedAt')
  };
  const dialog = document.createElement('dialog');
  dialog.id = 'editionDesk';
  dialog.setAttribute('aria-labelledby', 'editionTitle');
  dialog.innerHTML = template;
  const find = selector => dialog.querySelector(selector);
  const field = name => find('[name="' + name + '"]');
  const feedback = (message, tone = '') => {
    find('.feedback').dataset.tone = tone;
    find('.feedback').textContent = message;
  };
  const tabs = [...dialog.querySelectorAll('nav button')];
  function activate(i) {
    tabs.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    dialog.querySelectorAll('section').forEach((s,j) => s.hidden = i !== j);
    dialog.scrollTop = 0;
  }
  tabs.forEach((tab,i) => tab.onclick = () => activate(i));
  let work, pending = false, dirty = false;
  const auto = field('auto'), pick = field('pick');
  const preview = find('[data-preview]'), apply = find('[data-apply]');
  const option = (label, value) => new Option(label, String(value));
  Object.entries(lib.reg).forEach(([id,p]) => pick.add(option(p.title, id)));
  watch.forEach((label,i) => field('first').add(option(label, i)));
  delays.forEach(n => field('speed').add(option(n ? n + '초마다' : '직접 넘기기', n)));

  function describe() {
    find('[data-mode]').textContent = auto.checked
      ? '프로젝트나 문구를 바꾸면 수동 편집으로 전환됩니다.'
      : '이 특집은 자동 선정을 다시 켤 때까지 유지됩니다.';
  }
  function setFeature(f) {
    pick.value = f.feature_id || lib.features[f.pick][0];
    field('headline').value = f.headline;
    field('deck').value = f.deck;
    describe();
  }
  function changed() {
    dirty = true;
    feedback('적용하기 전에는 운영 지면이 바뀌지 않습니다.');
  }
  auto.onchange = () => {
    if (auto.checked) setFeature(automatic);
    describe();
    changed();
  };
  pick.onchange = () => {
    const id = pick.value;
    const item = lib.reg[id];
    const f = lib.features.find(row => row[0] === id);
    const active = activity?.projects?.find(p => p.id === item.img);
    const candidate = daily?.candidates?.find(p => p.id === id);
    auto.checked = false;
    setFeature({feature_id:id, headline:(candidate?.headline || f?.[1] || item.title).slice(0,60),
      deck:(candidate?.deck || f?.[2] || active?.description || item.title).slice(0,160)});
    changed();
  };
  for (const name of ['headline','deck']) field(name).oninput = () => {
    auto.checked = false;
    describe();
    changed();
  };
  field('first').onchange = field('speed').onchange = changed;

  const slots = original.mags.map((_,i) => {
    const row = document.createElement('div');
    row.className = 'mag';
    const select = document.createElement('select'), label = document.createElement('label');
    const image = document.createElement('img');
    select.name = 'mag' + i;
    for (const [id,item] of Object.entries(lib.reg)) {
      if (/^[a-z0-9-]+$/.test(item.img)) select.add(option(item.title, id));
    }
    label.append('추천 ' + (i+1), select);
    row.append(label, image);
    find('[data-mag]').append(row);
    function draw() {
      const p = lib.reg[select.value];
      image.src = '../' + (p.covers?.banner || 'thumbs/magazine/' + p.img + '.webp');
      image.alt = p.title;
    }
    select.onchange = () => { draw(); changed(); };
    return {select, draw};
  });
  function reorder() {
    const key = field('group').value, list = work[key];
    const box = find('[data-order]');
    box.replaceChildren();
    list.forEach((id,index) => {
      const row = document.createElement('div');
      row.className = 'move';
      const num = document.createElement('span'), name = document.createElement('b');
      num.textContent = String(index + 1).padStart(2,'0');
      name.textContent = titles[key][id] || '최신 목록 ' + (id + 1) + '번째';
      row.append(num, name);
      for (const dir of [-1,1]) {
        const target = index + dir, button = document.createElement('button');
        button.textContent = dir === -1 ? '↑' : '↓';
        button.setAttribute('aria-label', name.textContent + (dir === -1 ? ' 위로 이동' : ' 아래로 이동'));
        button.disabled = target < 0 || target >= list.length;
        button.onclick = () => {
          [list[index],list[target]] = [list[target],list[index]];
          reorder();
          changed();
          box.children[target].querySelector('button:enabled').focus();
        };
        row.append(button);
      }
      box.append(row);
    });
  }
  field('group').onchange = reorder;
  function reset() {
    work = edition(original, lib);
    auto.checked = work.auto;
    setFeature(work);
    slots.forEach(({select,draw},i) => { select.value = work.mags[i]; draw(); });
    for (const k of ['speed','first']) field(k).value = work[k];
    reorder();
    dirty = false;
    feedback('미리보기는 이 브라우저에서만 열립니다.');
  }
  function draft() {
    try {
      const mags = slots.map(s => s.select.value);
      const override = work.mags_override === true || mags.some((id,i) => id !== original.mags[i]);
      if (auto.checked && override) {
        const reserved = new Set([daily?.featured?.id, ...(daily?.recommendations || []).slice(0,3).map(p=>p.id)]);
        check(mags.every(id=>!reserved.has(id)), '추천 프로젝트는 오늘의 특집 또는 위쪽 세 칸과 중복될 수 없습니다.');
      }
      return edition({...work, auto: auto.checked, feature_id: pick.value,
        headline: field('headline').value, deck: field('deck').value, mags_override: override,
        first: Number(field('first').value), speed: Number(field('speed').value), mags}, lib);
    } catch (error) {
      activate(error.message.includes('추천') ? 2 : 0);
      feedback(error.message, 'bad');
    }
  }
  preview.onclick = () => {
    const data = draft();
    if (!data || pending) return;
    const tab = window.open('about:blank','_blank');
    if (!tab) return feedback('미리보기 팝업을 허용해 주세요.', 'bad');
    try {
      tab.opener = null;
      tab.sessionStorage.setItem('databrew-hub-preview', JSON.stringify(data));
      tab.location.replace(new URL('../?preview=desk', location.href).href);
      feedback('새 탭에 미리보기를 열었습니다. 운영 지면에는 아직 적용되지 않았습니다.');
    } catch {
      tab.close();
      feedback('브라우저의 세션 저장소 설정을 확인하세요.', 'bad');
    }
  };
  apply.onclick = async () => {
    const data = draft();
    if (!data || pending || !signedIn()) return;
    if (JSON.stringify(data) === JSON.stringify(original)) return feedback('변경된 내용이 없습니다.');
    if (!window.confirm('편집한 지면을 databrew.co.kr에 공개할까요?\n' +
      (data.auto ? '특집을 매일 자동 선정합니다.' : '수동으로 고른 특집을 계속 표시합니다.'))) return;
    pending = true;
    dialog.querySelectorAll('button,select,textarea,input').forEach(el => {
      if (!el.disabled) { el.disabled = true; el.dataset.busy = 'yes'; }
    });
    feedback('운영 지면을 저장하고 있습니다.');
    try {
      await publish(data);
      dirty = false;
      dialog.close();
      const note = document.createElement('p');
      note.className = 'msg ok';
      note.textContent = '지면을 저장했습니다. 사이트 배포가 끝나면 변경 사항이 표시됩니다.';
      document.getElementById('listMsg').replaceChildren(note);
    } catch (error) {
      feedback([409,422].includes(error.status)
        ? '다른 편집본이 먼저 저장됐습니다. 창을 닫고 최신 지면을 다시 열어 주세요.'
        : [401,403].includes(error.status) ? 'GitHub 인증 또는 저장 권한이 만료됐습니다. 관리자 연결을 다시 확인하세요.' : '지면을 저장하지 못했습니다. 연결과 쓰기 권한을 확인하세요.', 'bad');
    } finally {
      pending = false;
      dialog.querySelectorAll('[data-busy]').forEach(el => { el.disabled = false; delete el.dataset.busy; });
    }
  };
  find('[data-undo]').onclick = () => {
    if (!dirty || window.confirm('이번에 바꾼 내용을 취소하고 저장된 지면을 불러올까요?')) reset();
  };
  const close = () => {
    if (!pending && (!dirty || window.confirm('저장하지 않은 변경 사항을 버리고 닫을까요?'))) dialog.close();
  };
  dialog.oncancel = event => { event.preventDefault(); close(); };
  find('[data-close]').onclick = close;
  dialog.onclose = () => dialog.remove();
  reset();
  activate(0);
  document.body.append(dialog);
  dialog.showModal();
}
