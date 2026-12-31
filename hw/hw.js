/* 페르마 숙제: 선행교재 객관식 답안 입력 (시험 대비 링크의 '숙제' 탭)
   - 학생 명단이 없어도 반·이름을 직접 적고 낼 수 있어요.
   - 채점은 서버(구글 시트의 숙제정답)에서 해요. 정답은 이 화면에 들어 있지 않아요. */
(function () {
  const LSME = 'fermat.hw.me', LSRES = 'fermat.hw.res', LSPICK = 'fermat.hw.pick', LSQ = 'fermat.hw.queue';
  const CIRC = '①②③④⑤⑥';
  let DATA = null, dataErr = false, view = { chap: null, mode: 'pick' }, mineLoaded = '';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const ld = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') || d } catch (e) { return d } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
  const dev = (() => { try { let d = localStorage.getItem('dabogi.dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('dabogi.dev', d) } return d } catch (e) { return 'x' } })();
  const meKey = m => m && m.name ? (m.cls || '') + '|' + m.name : '';
  /* 고르던 답과 보던 화면을 기기에 저장해요 (앱을 나갔다 와도 그대로) */
  const LSDRAFT = 'fermat.hw.draft', LSVIEW = 'fermat.hw.view';
  function loadDraft() { const k = meKey(me()); if (view._dk !== k) { view._dk = k; view.draft = (ld(LSDRAFT, {})[k]) || {} } return view.draft }
  function saveDraft() { const k = meKey(me()); if (!k) return; const all = ld(LSDRAFT, {}); const d = view.draft || {}; if (Object.keys(d).length) all[k] = d; else delete all[k]; sv(LSDRAFT, all) }
  function saveView() { const k = meKey(me()); if (!k || !view.chap) return; const all = ld(LSVIEW, {}); all[k] = { chap: view.chap, mode: view.mode, only: !!view.only, y: view.mode === 'sheet' ? Math.round(scrollY) : 0 }; sv(LSVIEW, all) }
  addEventListener('pagehide', saveView); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveView() });
  /* 지수(x², x⁴ …)를 글꼴과 상관없이 같은 높이로 보이게 */
  const SUPM = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−', 'ⁿ': 'n' };
  const fmt = t => esc(t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+/g, m => '<sup>' + [...m].map(c => SUPM[c]).join('') + '</sup>');
  function me() { const m = ld(LSME, null); if (m && m.name) return m; if (m && 'name' in m) return null; const h = window.HW_HUB_ME && window.HW_HUB_ME(); return h && h.name ? { cls: h.cls || '', name: h.name } : null }
  function results() { const all = ld(LSRES, {}); return all[meKey(me())] || {} }
  function saveResults(r) { const all = ld(LSRES, {}); all[meKey(me())] = r; sv(LSRES, all) }
  function css() {
    if (document.getElementById('hwcss')) return;
    const s = document.createElement('style'); s.id = 'hwcss';
    s.textContent = `
.hw-secs{display:flex;flex-direction:column;gap:8px}
.hw-sec{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--sheet);cursor:pointer;text-align:left;font:inherit;color:inherit;width:100%}
.hw-sec[aria-pressed=true]{border-color:var(--blue);background:var(--blue-soft)}
.hw-sec .ck{width:22px;height:22px;border-radius:7px;border:2px solid var(--line);flex:none;display:grid;place-items:center;font-size:14px;color:#fff}
.hw-sec[aria-pressed=true] .ck{background:var(--blue);border-color:var(--blue)}
.hw-sec{font-size:17px}.hw-sec .tt{flex:1;min-width:0}.hw-sec .tt b{display:block}.hw-sec .st{font-size:15px;color:var(--muted)}
.hw-page{margin-top:8px;font-size:16px;color:var(--muted);font-weight:700}
.hw-q{border-top:1px solid var(--line);padding:12px 0;display:flex;flex-direction:column;gap:8px}
.hw-q .lab{font-weight:700;font-size:18px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.hw-q .res{font-size:15px;padding:2px 8px;border-radius:99px}
.hw-q .res.ok{background:var(--green-soft,#e2f2e8);color:var(--green,#257a4c)}
.hw-q .res.no{background:var(--red-soft,#fbe9e6);color:var(--red,#c23b2c)}
.hw-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}
.hw-opt{display:flex;gap:8px;align-items:flex-start;text-align:left;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--sheet);font:inherit;font-size:19px;color:inherit;cursor:pointer;line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}
.hw-opt b{flex:none;color:var(--muted)}
.hw-opt[aria-pressed=true]{border-color:var(--blue);background:var(--blue-soft);font-weight:700}
.hw-opt[aria-pressed=true] b{color:var(--blue)}
.hw-opt:disabled{cursor:default;opacity:.85}
.hw-opt.wrongpick{border-color:var(--red,#c23b2c);background:var(--red-soft,#fbe9e6)}
.hw-bar{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:16px;background:var(--sheet);box-shadow:0 -2px 14px rgba(25,31,40,.12);z-index:5}
.hw-sum{display:flex;gap:10px;flex-wrap:wrap}.hw-sum span{padding:6px 12px;border-radius:99px;background:var(--grid);font-weight:700}
.hw-wl{display:flex;flex-direction:column;gap:6px;font-size:18px}.hw-wl b{color:var(--red,#c23b2c);margin-right:6px}
.hw-rs{border-top:1px solid var(--line);padding:10px 0}.hw-rs summary{cursor:pointer;font-weight:700;font-size:17px;line-height:1.5}.hw-rs summary small{font-size:15px;font-weight:400;color:var(--muted);margin-left:4px}
.hw-chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
.hw-chip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:6px 12px;border-radius:12px;border:1.5px solid transparent;font:inherit;font-size:16px;font-weight:700;cursor:pointer}
.hw-chip.ok{background:var(--green-soft,#e2f2e8);color:var(--green,#257a4c)}
.hw-chip.no{background:var(--red-soft,#fbe9e6);color:var(--red,#c23b2c);border-color:currentColor}
.hw-big .hw-chip{font-size:19px}
.hw-q.hit{outline:3px solid var(--blue);outline-offset:4px;border-radius:12px}
.hw-name{display:flex;gap:8px;flex-wrap:wrap}.hw-name .field{flex:1 1 120px}
.hw-root{font-size:16px}.hw-root .hint{font-size:15px}.hw-root h2{font-size:20px}.hw-root .label{font-size:14px}
.hw-opt sup{font-size:.68em;line-height:0;vertical-align:.55em;font-weight:inherit}
#hwcls,#hwname,#hwbk,#hwch{font-size:17px}
.hw-bar{font-size:16px}.hw-bar .btn{font-size:17px;white-space:nowrap;flex:none}
.hw-tab .hint,.hw-tab h2{font-size:inherit}
.hw-big .hw-opt{font-size:23px}.hw-big .hw-q .lab{font-size:21px}.hw-big .hw-page{font-size:18px}.hw-big .hw-sec{font-size:19px}
.hw-fs{border:1.5px solid var(--line);background:var(--sheet);border-radius:99px;padding:4px 12px;font:inherit;font-weight:700;cursor:pointer;color:inherit}
`;
    document.head.appendChild(s);
  }
  async function load(rerender) {
    if (DATA || dataErr) return;
    try { DATA = await (await fetch('hw/books.json?v=' + (window.HW_V || Date.now()))).json() } catch (e) { dataErr = true }
    rerender();
  }
  async function loadMine(rerender) {
    const m = me(), ep = window.HW_EP; if (!ep || !m) return; const k = meKey(m); if (mineLoaded === k) return; mineLoaded = k;
    try {
      const j = await (await fetch(ep + '?action=hwmine&cls=' + encodeURIComponent(m.cls || '') + '&name=' + encodeURIComponent(m.name))).json();
      if (meKey(me()) !== k) return;
      if (!j || !j.ok) throw 0;
      const r = results(); let changed = false;
      j.r.forEach(([id, pick, ok, t]) => { const o = r[id]; if (!o) { r[id] = { p: pick, ok: !!ok, first: !!ok, t }; changed = true } else if (t > (o.t || 0) && o.p !== pick) { o.p = pick; o.ok = !!ok; o.t = t; changed = true } });
      if (changed || view._fail) { view._fail = 0; saveResults(r); rerender() }
    } catch (e) { if (meKey(me()) === k && !view._fail) { view._fail = 1; setTimeout(() => { mineLoaded = ''; loadMine(rerender) }, 4000) } }
  }
  const chStat = c => { const r = results(), d = c.items.filter(i => r[i.id]), w = d.filter(i => !r[i.id].ok).length; return d.length ? ` (낸 답 ${d.length}${w ? `, 틀림 ${w}` : ', 모두 맞음'})` : '' };
  /* 이미 채점한 문항: 다시 들어와도 맞음·틀림을 바로 볼 수 있어요 */
  function resultPanel(ch, open) {
    const r = results(), done = ch.items.filter(i => r[i.id]); if (!done.length) return null;
    const wrong = done.filter(i => !r[i.id].ok).length, only = !!view.rOnly && wrong > 0;
    const p = el(`<section class="panel" id="hwres"><div class="row" style="justify-content:space-between"><h2 style="margin:0">내 채점 결과</h2>${wrong ? `<button type="button" class="btn ghost small" id="hwronly">${only ? '전체 보기' : '틀린 것만 보기'}</button>` : ''}</div><div class="hw-sum" style="margin:10px 0"><span>낸 답 ${done.length}개</span><span style="color:var(--green,#257a4c)">○ 맞음 ${done.length - wrong}개</span><span style="color:var(--red,#c23b2c)">✕ 틀림 ${wrong}개</span></div><p class="hint" style="margin:0 0 8px">문제를 누르면 내가 고른 답을 볼 수 있어요. 틀린 문제는 거기서 '다시 풀기'로 고칠 수 있어요.</p></section>`);
    ch.secs.forEach(sc => {
      const all = done.filter(i => i.s === sc.n), its = only ? all.filter(i => !r[i.id].ok) : all; if (!its.length) return;
      const w = all.filter(i => !r[i.id].ok).length, key = ch.id + '.' + sc.n, op = view.rOpen || (view.rOpen = {});
      const d = el(`<details class="hw-rs" ${op[key] === false ? '' : 'open'}><summary>${esc(sc.title)}<small>맞음 ${all.length - w} · 틀림 ${w}</small></summary></details>`);
      d.ontoggle = () => { op[key] = d.open };
      const by = {}; its.forEach(i => (by[i.p] = by[i.p] || []).push(i));
      Object.keys(by).sort((a, b) => a - b).forEach(pg => {
        d.appendChild(el(`<div class="hw-page">${pg}쪽</div>`));
        const box = el('<div class="hw-chips"></div>');
        by[pg].forEach(i => { const o = r[i.id], b = el(`<button type="button" class="hw-chip ${o.ok ? 'ok' : 'no'}" data-id="${esc(i.id)}" aria-label="${esc(i.l)} ${o.ok ? '맞음' : '틀림'}"><span aria-hidden="true">${o.ok ? '○' : '✕'}</span>${esc(i.l)}${o.ok && !o.first ? ' <small>고침</small>' : ''}</button>`); b.onclick = () => open(i); box.appendChild(b) });
        d.appendChild(box);
      });
      p.appendChild(d);
    });
    return p;
  }
  function secStat(ch, n) { const r = results(); const its = ch.items.filter(i => i.s === n); const done = its.filter(i => r[i.id]).length; const wrong = its.filter(i => r[i.id] && !r[i.id].ok).length; return { n: its.length, done, wrong } }

  window.renderHW = function (app, rerender) {
    css();
    const app0 = app; app = document.createElement('div'); app.className = 'hw-root' + (ld('fermat.hw.big', false) ? ' hw-big' : ''); app0.appendChild(app);
    const m = me();
    const R = (window.HW_ROSTER || []).filter(r => r && r.cls && r.name), cur0 = ld(LSME, null) || m || {};
    let np;
    if (R.length) {
      /* 반·이름은 선생님 명단에서 골라요 */
      if (cur0.name && !R.some(r => r.cls === cur0.cls && r.name === cur0.name)) { sv(LSME, { cls: '', name: '' }); app0.removeChild(app); return window.renderHW(app0, rerender) }
      const classes = [...new Set(R.map(r => r.cls))], c0 = classes.includes(cur0.cls) ? cur0.cls : '';
      const names = c => R.filter(r => r.cls === c).map(r => r.name);
      np = el(`<section class="panel"><span class="label">숙제 낼 학생</span><div class="hw-name"><div class="field"><label class="label" for="hwcls">반</label><select id="hwcls"><option value="">반을 골라요</option>${classes.map(c => `<option ${c === c0 ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div class="field" style="flex:2 1 160px"><label class="label" for="hwname">이름</label><select id="hwname" ${c0 ? '' : 'disabled'}>${c0 ? '<option value="">이름을 골라요</option>' + names(c0).map(n => `<option ${n === cur0.name ? 'selected' : ''}>${esc(n)}</option>`).join('') : '<option value="">먼저 반을 골라요</option>'}</select></div></div><p class="hint" style="margin:6px 0 0">목록에 내 이름이 없으면 선생님께 말해 주세요.</p></section>`);
      const cs = np.querySelector('#hwcls'), ns = np.querySelector('#hwname');
      const go = () => { const k0 = meKey(me()); sv(LSME, { cls: cs.value, name: ns.value }); if (meKey(me()) !== k0) { mineLoaded = ''; view.draft = null } rerender() };
      cs.onchange = () => { ns.value = ''; go() };
      ns.onchange = go;
    } else {
      np = el(`<section class="panel"><span class="label">숙제 낼 학생</span><div class="hw-name"><div class="field"><label class="label" for="hwcls">반</label><input type="text" id="hwcls" placeholder="예: 9데카르트1" value="${esc(cur0.cls || '')}" autocomplete="off"></div><div class="field" style="flex:2 1 160px"><label class="label" for="hwname">이름</label><input type="text" id="hwname" placeholder="예: 김민준" value="${esc(cur0.name || '')}" autocomplete="off"></div></div><p class="hint" style="margin:6px 0 0">반과 이름을 정확히 적어야 선생님 기록에 내 이름으로 들어가요.</p></section>`);
      /* 적는 동안에는 저장만 하고, 칸을 벗어났을 때 이름이 바뀌었으면 화면을 다시 그려요 */
      let before = meKey(m);
      const upd = () => { const c = np.querySelector('#hwcls').value.trim(), n = np.querySelector('#hwname').value.trim(); sv(LSME, { cls: c, name: n }) };
      const done = () => { upd(); const k = meKey(me()); if (k !== before) { before = k; mineLoaded = ''; view.draft = null; rerender() } };
      ['#hwcls', '#hwname'].forEach(s => { const i = np.querySelector(s); i.oninput = upd; i.onchange = done; i.onkeydown = e => { if (e.key === 'Enter') { i.blur() } } });
    }
    app.appendChild(np);
    if (!DATA) { app.appendChild(el(`<div class="panel"><p class="hint" style="margin:0">${dataErr ? '숙제 교재를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.' : '숙제 교재를 불러오는 중…'}</p></div>`)); load(rerender); return }
    if (!m) { app.appendChild(el(`<p class="hint tabhint">반과 이름을 고르면 숙제 답안을 낼 수 있어요.</p>`)); return }
    setTimeout(() => loadMine(rerender), 0);
    const ONLY = (DATA.only || {})[(m.cls || '').replace(/\s+/g, '')], BOOKS = ONLY ? DATA.books.filter(b => ONLY.includes(b.id)) : DATA.books;
    const chaps = []; BOOKS.forEach(b => b.chapters.forEach(c => chaps.push({ b, c })));
    if (view._vk !== meKey(m)) { view._vk = meKey(m); const v = ld(LSVIEW, {})[view._vk]; if (v && chaps.find(x => x.c.id === v.chap)) { view.chap = v.chap; view.mode = v.mode || 'pick'; view.only = !!v.only; view._y = v.y || 0 } }
    if (!view.chap || !chaps.find(x => x.c.id === view.chap)) view.chap = chaps[0].c.id;
    setTimeout(saveView, 0);
    const cur = chaps.find(x => x.c.id === view.chap), ch = cur.c;
    if (chaps.length > 1) {
      const books = BOOKS, bk = cur.b;
      const sel = el(`<section class="panel"><div class="hw-name">${books.length > 1 ? `<div class="field" style="flex:1 1 100%"><label class="label" for="hwbk">교재</label><select id="hwbk">${books.map(b => `<option value="${b.id}" ${b.id === bk.id ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}</select></div>` : ''}<div class="field" style="flex:1 1 100%"><label class="label" for="hwch">단원</label><select id="hwch">${bk.chapters.map(c => `<option value="${c.id}" ${c.id === view.chap ? 'selected' : ''}>${esc(c.title)}${chStat(c)}</option>`).join('')}</select></div></div></section>`);
      const bs = sel.querySelector('#hwbk');
      if (bs) bs.onchange = e => { const b = books.find(x => x.id === e.target.value); const last = ld('fermat.hw.chap', {})[b.id]; view = { _vk: view._vk, chap: (b.chapters.find(c => c.id === last) || b.chapters[0]).id, mode: 'pick' }; rerender() };
      sel.querySelector('#hwch').onchange = e => { const m = ld('fermat.hw.chap', {}); m[bk.id] = e.target.value; sv('fermat.hw.chap', m); view = { _vk: view._vk, chap: e.target.value, mode: 'pick' }; rerender() };
      app.appendChild(sel);
    }
    const pickAll = ld(LSPICK, {}); const pick = new Set(pickAll[ch.id] || []);
    const savePick = () => { pickAll[ch.id] = [...pick]; sv(LSPICK, pickAll) };
    if (view.mode === 'pick') {
      const p = el(`<section class="panel"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(cur.b.title)}</h2></div><p class="hint" style="margin:4px 0 10px">${esc(ch.title)} · 이번에 푼 부분을 골라요 (여러 개 골라도 돼요).</p><div class="hw-secs"></div></section>`);
      const box = p.querySelector('.hw-secs');
      ch.secs.forEach(s => {
        const st = secStat(ch, s.n);
        const b = el(`<button type="button" class="hw-sec" aria-pressed="${pick.has(s.n)}"><span class="ck">✓</span><span class="tt"><b>${esc(s.title)}</b><span class="st">${s.pages[0]}~${s.pages[1]}쪽 · ${st.n}문항${st.done ? ` · 낸 답 ${st.done}개${st.wrong ? `, 틀림 ${st.wrong}개` : ''}` : ''}</span></span></button>`);
        b.onclick = () => { pick.has(s.n) ? pick.delete(s.n) : pick.add(s.n); savePick(); b.setAttribute('aria-pressed', pick.has(s.n)); go.disabled = !pick.size };
        box.appendChild(b);
      });
      app.appendChild(p);
      const rp = resultPanel(ch, i => { pick.add(i.s); savePick(); view.mode = 'sheet'; view.only = false; view.goto = i.id; rerender() });
      if (rp) { const ro = rp.querySelector('#hwronly'); if (ro) ro.onclick = () => { const y = scrollY; view.rOnly = !view.rOnly; rerender(); scrollTo(0, y) }; app.appendChild(rp) }
      const bar = el(`<div class="hw-bar"><span class="hint">교재에 푼 답을 보고 같은 보기를 골라요.</span><button class="btn" id="hwgo">답안 입력하기</button></div>`);
      const go = bar.querySelector('#hwgo'); go.disabled = !pick.size;
      go.onclick = () => { view.mode = 'sheet'; view.only = false; rerender(); scrollTo(0, 0) };
      app.appendChild(bar);
      return;
    }
    // 답안지
    const r = results();
    const draft = loadDraft();
    const all = ch.items.filter(i => pick.has(i.s));
    const wrongs = all.filter(i => r[i.id] && !r[i.id].ok);
    if (view.only && !wrongs.length) view.only = false;
    const its = view.only ? wrongs : all;
    const top = el(`<section class="panel"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">답안 입력</h2><div class="hint">${esc(ch.title)} · ${all.length}문항${wrongs.length ? ` · 틀린 문제 ${wrongs.length}개` : ''}</div></div><div class="row" style="gap:6px"><button class="hw-fs" id="hwfs" aria-pressed="${!!ld('fermat.hw.big', false)}">${ld('fermat.hw.big', false) ? '글씨 보통' : '글씨 크게'}</button>${wrongs.length ? `<button class="btn ${view.only ? '' : 'ghost'} small" id="hwonly">${view.only ? '전체 문항 보기' : '틀린 문제만 보기'}</button>` : ''}<button class="btn ghost small" id="hwback">← 범위·채점 결과</button></div></div><p class="hint" style="margin:8px 0 0">교재에 직접 푼 답과 같은 보기를 눌러요. 모르는 문제는 찍지 말고 ⑥ 모름을 눌러요(틀린 문제로 숙제에 들어가요). 다 고르지 않아도 고른 문항만 낼 수 있어요. 낸 답은 선생님께 기록돼요. 고르던 답은 이 기기에 저장돼서 앱을 나갔다 와도 남아 있어요.</p></section>`);
    top.querySelector('#hwfs').onclick = () => { const y = scrollY; sv('fermat.hw.big', !ld('fermat.hw.big', false)); rerender(); scrollTo(0, y) };
    top.querySelector('#hwback').onclick = () => { view = { _vk: view._vk, chap: view.chap, mode: 'pick' }; rerender(); scrollTo(0, 0) };
    const ob_ = top.querySelector('#hwonly'); if (ob_) ob_.onclick = () => { view.only = !view.only; rerender(); scrollTo(0, 0) };
    app.appendChild(top);
    if (view.only) {
      const byPage = {}; wrongs.forEach(i => (byPage[i.p] = byPage[i.p] || []).push(i));
      app.appendChild(el(`<section class="panel"><h2 style="margin:0 0 4px">틀린 문제 ${wrongs.length}개</h2><p class="hint" style="margin:0 0 8px">교재에 이 문제들만 표시(채점)하세요. ⑥ 모름을 고른 문제도 들어 있어요.</p><div class="hw-wl">${Object.keys(byPage).sort((a, b) => a - b).map(p => `<div><b>${p}쪽</b> ${byPage[p].map(i => esc(i.l)).join(', ')}</div>`).join('')}</div></section>`));
    }
    const sheet = el(`<section class="panel"></section>`);
    let lastPage = 0, lastSec = -1;
    its.forEach(it => {
      if (it.s !== lastSec) { lastSec = it.s; const s = ch.secs.find(x => x.n === it.s); sheet.appendChild(el(`<h3 style="margin:14px 0 2px">${esc(s.title)}</h3>`)); lastPage = 0 }
      if (it.p !== lastPage) { lastPage = it.p; sheet.appendChild(el(`<div class="hw-page">${it.p}쪽</div>`)) }
      const res = r[it.id], locked = res && !draft['re:' + it.id];
      const q = el(`<div class="hw-q" data-id="${esc(it.id)}"><div class="lab"><span>${esc(it.l)}</span>${res ? `<span class="res ${res.ok ? 'ok' : 'no'}">${res.ok ? '맞음' : '틀림'}</span>${!res.ok && locked ? '<button class="btn ghost small hwre">다시 풀기</button>' : ''}` : ''}</div><div class="hw-opts"></div></div>`);
      const ob = q.querySelector('.hw-opts');
      (it.book ? [...it.o, '⑥ 모름'] : [...it.o, '모름']).forEach((t, j) => {
        const sel = draft[it.id] ? draft[it.id] === j + 1 : (locked && res.p === j + 1);
        const b = el(`<button type="button" class="hw-opt${locked && res && !res.ok && res.p === j + 1 ? ' wrongpick' : ''}" aria-pressed="${!!sel}" ${locked ? 'disabled' : ''}>${it.book ? '' : `<b>${CIRC[j]}</b>`}<span>${fmt(t)}</span></button>`);
        b.onclick = () => { draft[it.id] = draft[it.id] === j + 1 ? 0 : j + 1; if (!draft[it.id]) delete draft[it.id]; saveDraft(); ob.querySelectorAll('.hw-opt').forEach((x, k) => x.setAttribute('aria-pressed', draft[it.id] === k + 1)); count() };
        ob.appendChild(b);
      });
      const re = q.querySelector('.hwre'); if (re) re.onclick = () => { draft['re:' + it.id] = 1; saveDraft(); rerender() };
      sheet.appendChild(q);
    });
    app.appendChild(sheet);
    if (view.goto) { const g = view.goto; view.goto = ''; view._y = 0; const q = [...sheet.querySelectorAll('.hw-q')].find(x => x.dataset.id === g); if (q) { q.classList.add('hit'); setTimeout(() => { q.scrollIntoView({ block: 'center' }); setTimeout(() => q.classList.remove('hit'), 2500) }, 60) } }
    if (view._y) { const y = view._y; view._y = 0; setTimeout(() => scrollTo(0, y), 60) }
    const bar = el(`<div class="hw-bar"><span id="hwcnt"></span><button class="btn" id="hwsend">답안 내기</button></div>`);
    app.appendChild(bar);
    const picked = () => its.filter(i => draft[i.id]);
    function count() { const n = picked().length; bar.querySelector('#hwcnt').innerHTML = `고른 답 <b>${n}</b>개`; bar.querySelector('#hwsend').disabled = !n }
    count();
    bar.querySelector('#hwsend').onclick = async () => {
      const ep = window.HW_EP; const list = picked().map(i => [i.id, draft[i.id]]);
      if (!ep) { alert('지금은 답안을 받을 수 없어요. 선생님께 말해 주세요.'); return }
      const btn = bar.querySelector('#hwsend'); btn.disabled = true; btn.textContent = '보내는 중…';
      const m2 = me(); const sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const res = await send(ep, { c: m2.cls || '', n: m2.name, b: cur.b.id, s: sid, v: dev, a: list });
      if (!res) { btn.disabled = false; btn.textContent = '답안 내기'; alert('보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); return }
      const rr = results(), now = Date.now(); let ok = 0;
      res.forEach(([id, o]) => { const prev = rr[id]; rr[id] = { p: draft[id], ok: !!o, first: prev ? prev.first : !!o, t: now }; if (o) ok++; delete draft[id]; delete draft['re:' + id] });
      saveDraft();
      saveResults(rr);
      view.last = { n: res.length, ok }; view.only = res.length > ok;
      rerender(); scrollTo(0, 0);
    };
    if (view.last) { const L = view.last; view.last = null; app.insertBefore(el(`<section class="panel"><h2 style="margin:0 0 6px">답안을 냈어요</h2><div class="hw-sum"><span>낸 답 ${L.n}개</span><span style="color:var(--green,#257a4c)">맞음 ${L.ok}개</span><span style="color:var(--red,#c23b2c)">틀림 ${L.n - L.ok}개</span></div><p class="hint" style="margin:8px 0 0">${L.n - L.ok ? '아래에 틀린 문제만 모아 두었어요. 교재에 채점한 뒤 다시 풀어 보고 \'다시 풀기\'로 고칠 수 있어요. ' : ''}처음에 틀린 기록은 선생님께 그대로 남아요.</p></section>`), top.nextSibling) }
  };
  async function send(ep, d) {
    for (let k = 0; k < 2; k++) {
      try { const j = await (await fetch(ep + '?action=hwsave&d=' + encodeURIComponent(JSON.stringify(d)))).json(); if (j && j.ok) return j.r } catch (e) { }
    }
    return null;
  }
})();
