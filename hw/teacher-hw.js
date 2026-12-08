/* 선생님 페이지 '숙제' 탭: 학생이 낸 객관식 답안 → 틀린 문제 + 같은 유형 문제로 숙제 PDF
   - 한 번 숙제 PDF에 넣은 문제(틀린 문제·유사문제)는 '숙제출력' 시트에 기록돼서, 다음 숙제에는 다시 나오지 않아요.
   - 유사문제 정답은 구글 시트(유사문제정답)에만 있고, 선생님 비밀번호로만 받아요. */
(function () {
  const T = () => window.HWT;
  let HW = null, BOOKS = null, SIMS = null, err = '', sub = 'st', selS = null, cnt = 2, clsF = '', revType = '';
  const CIRC = '①②③④⑤';
  const pk = n => n === 6 ? '모름' : (CIRC[n - 1] || n);
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v } catch (e) { return d } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) { } } };
  cnt = +ls.get('fermat.hwt.cnt', '2') || 0;
  function css() {
    if (document.getElementById('hwtcss')) return;
    const s = document.createElement('style'); s.id = 'hwtcss';
    s.textContent = `
.hwt-st{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.hwt-st button{text-align:left;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--sheet);font:inherit;color:inherit;cursor:pointer}
.hwt-st button[aria-pressed=true]{border-color:var(--blue);background:var(--blue-soft)}
.hwt-st b{display:block}.hwt-st span{font-size:13px;color:var(--muted)}
.hwt-w{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}
.hwt-w input{width:auto;margin-top:4px}
.hwt-w .bd{flex:1;min-width:0}.hwt-w img{max-width:100%;max-height:220px;display:block;margin-top:6px;border:1px solid var(--line);border-radius:8px;background:#fff}
.hwt-tag{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;background:var(--grid);margin-left:6px}
.hwt-rv{border-top:1px solid var(--line);padding:12px 0;display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}
.hwt-rv img{max-width:100%;background:#fff;border:1px solid var(--line);border-radius:8px}
.hwt-rv ol{margin:0;padding-left:0;list-style:none;display:flex;flex-direction:column;gap:3px}
.hwt-rv li{padding:3px 8px;border-radius:8px}.hwt-rv li.ok{background:var(--green-soft);color:var(--green);font-weight:700}
@media (max-width:640px){.hwt-rv{grid-template-columns:1fr}}
.hwt-sub{display:flex;gap:6px;flex-wrap:wrap}
`;
    document.head.appendChild(s);
  }
  async function loadAll() {
    const t = T();
    try {
      const [d, b, s] = await Promise.all([
        fetch(t.EP + '?action=hwdata&key=' + encodeURIComponent(t.pw)).then(r => r.json()),
        fetch('hw/books.json?v=' + Date.now()).then(r => r.json()),
        fetch('hw/sims.json?v=' + Date.now()).then(r => r.json())]);
      if (!d.ok) { err = d.error === 'bad_key' ? '비밀번호가 맞지 않아요.' : '숙제 기록을 불러오지 못했어요. Apps Script를 새 코드로 바꿨는지 확인해 주세요.'; return }
      HW = d; BOOKS = b; SIMS = s; HW.sim = HW.sim || {};
    } catch (x) { err = '숙제 기록을 불러오지 못했어요. 인터넷 연결이나 Apps Script 배포를 확인해 주세요.' }
  }
  const items = () => { const m = {}; BOOKS.books.forEach(b => b.chapters.forEach(c => c.items.forEach(i => { m[i.id] = { ...i, chap: c, bk: b } }))); return m };
  function students() {
    const by = {};
    HW.rows.forEach(([t, c, n, b, id, pick, ok]) => {
      const k = c + '|' + n, s = by[k] || (by[k] = { c: String(c), n: String(n), first: {}, last: {}, t: 0 });
      s.t = Math.max(s.t, t);
      if (!(id in s.first)) s.first[id] = { ok: !!ok, pick, t };
      s.last[id] = { ok: !!ok, pick, t };
    });
    const pr = {};
    HW.prints.forEach(([t, c, n, b, its, sims]) => { const k = c + '|' + n, p = pr[k] || (pr[k] = { items: new Set(), sims: new Set(), list: [] }); its.split(',').filter(Boolean).forEach(x => p.items.add(x)); sims.split(',').filter(Boolean).forEach(x => p.sims.add(x)); p.list.push(t) });
    Object.entries(by).forEach(([k, s]) => { s.pr = pr[k] || { items: new Set(), sims: new Set(), list: [] } });
    return by;
  }
  function seedRand(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000 } }
  function pickSims(student, wrongIds, n, IM) {
    const used = new Set(student.pr.sims), out = {};
    const r = seedRand(student.c + student.n);
    const pool = {}; SIMS.sims.forEach(s => (pool[s.t] = pool[s.t] || []).push(s));
    Object.values(pool).forEach(a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } });
    wrongIds.forEach(id => { const t = IM[id].type; out[id] = []; for (const s of pool[t] || []) { if (out[id].length >= n) break; if (used.has(s.k)) continue; used.add(s.k); out[id].push(s) } });
    return out;
  }

  window.renderTeacherHW = async function (box) {
    css(); const t = T(), h = t.h, esc = t.esc;
    if (!HW && !err) { box.appendChild(h('<section class="panel"><p class="hint" style="margin:0">숙제 기록을 불러오는 중…</p></section>')); await loadAll(); return t.rerender() }
    if (err) { box.appendChild(h(`<section class="panel"><p style="margin:0">${esc(err)}</p><p class="hint">Apps Script에 숙제 코드를 붙여 넣고 새 버전으로 배포해야 숙제 기록이 보여요.</p><button class="btn ghost" id="hwre">다시 불러오기</button></section>`)); box.querySelector('#hwre').onclick = () => { err = ''; HW = null; t.rerender() }; return }
    const IM = items();
    const sb = h(`<section class="panel"><div class="hwt-sub"><button class="btn ${sub === 'st' ? '' : 'ghost'} small" data-s="st">학생별 숙제</button><button class="btn ${sub === 'top' ? '' : 'ghost'} small" data-s="top">많이 틀린 문제·모르는 문제</button><button class="btn ${sub === 'rv' ? '' : 'ghost'} small" data-s="rv">정답·유사문제 검수</button><button class="btn ghost small" id="hwref">새로 불러오기</button></div>${Object.keys(HW.sim).length ? '' : '<p class="hint" style="margin:8px 0 0;color:var(--red)">유사문제 정답을 시트에서 받지 못했어요. (문제지는 만들 수 있지만 빠른정답에 유사문제 정답이 빠져요)</p>'}</section>`);
    sb.onclick = e => { const b = e.target.closest('[data-s]'); if (b) { sub = b.dataset.s; t.rerender() } };
    sb.querySelector('#hwref').onclick = () => { HW = null; t.rerender() };
    box.appendChild(sb);
    if (sub === 'rv') return review(box, IM);
    if (sub === 'top') return topWrong(box, IM);
    const S = students(), list = Object.values(S).sort((a, b) => b.t - a.t);
    if (!list.length) { box.appendChild(h('<section class="panel"><p class="hint" style="margin:0">아직 숙제 답안을 낸 학생이 없어요. 학생은 시험 대비 링크의 숙제 탭에서 반·이름을 적고 답을 내요.</p></section>')); return }
    const classes = [...new Set(list.map(s => s.c))];
    if (!classes.includes(clsF)) clsF = '';
    const cp = h(`<section class="panel"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="label" style="margin:0">반</span><select id="hwcf" style="width:auto"><option value="">전체 (${list.length}명)</option>${classes.map(c => `<option ${c === clsF ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div class="hwt-st" style="margin-top:10px"></div></section>`);
    cp.querySelector('#hwcf').onchange = e => { clsF = e.target.value; t.rerender() };
    const sg = cp.querySelector('.hwt-st');
    list.filter(s => !clsF || s.c === clsF).forEach(s => {
      const ids = Object.keys(s.first), wrong = ids.filter(i => !s.first[i].ok), fresh = wrong.filter(i => !s.pr.items.has(i));
      const b = h(`<button aria-pressed="${selS === s.c + '|' + s.n}"><b>${esc(s.n)} <small class="hint">${esc(s.c)}</small></b><span>낸 답 ${ids.length}개 · 처음에 틀림 ${wrong.length}개${fresh.length ? ` · <b style="color:var(--red)">새 숙제 ${fresh.length}개</b>` : ''}</span><span>마지막 ${t.md(s.t)} ${t.hm(s.t)}</span></button>`);
      b.onclick = () => { selS = s.c + '|' + s.n; t.rerender() };
      sg.appendChild(b);
    });
    box.appendChild(cp);
    const s = S[selS]; if (!s) return;
    const ids = Object.keys(s.first).filter(i => IM[i]).sort((a, b) => IM[a].p - IM[b].p || a.localeCompare(b));
    const wrong = ids.filter(i => !s.first[i].ok), fresh = wrong.filter(i => !s.pr.items.has(i)), old = wrong.filter(i => s.pr.items.has(i));
    const dp = h(`<section class="panel"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">${esc(s.n)} <small class="hint">${esc(s.c)}</small></h2><span class="hint">숙제 PDF ${s.pr.list.length}번 만듦${s.pr.list.length ? ` · 마지막 ${t.md(Math.max(...s.pr.list))}` : ''}</span></div>
      <p class="hint" style="margin:6px 0 0">처음 낸 답이 틀린 문제예요. 아직 숙제로 내지 않은 문제만 골라져 있어요. 숙제 PDF를 만들면 넣은 문제는 다음 숙제에서 빠져요.</p>
      <div class="row" style="gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><label class="label" for="hwcnt" style="margin:0">틀린 문제 하나당 같은 유형</label><select id="hwcnt" style="width:auto">${[0, 1, 2, 3, 4, 5].map(k => `<option value="${k}" ${k === cnt ? 'selected' : ''}>${k}개</option>`).join('')}</select></div>
      <div class="hwt-list"></div><div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" id="hwpdf">숙제 PDF 만들기</button><button class="btn ghost" id="hwpdfa">빠른정답만 PDF</button><span class="hint" id="hwinfo"></span></div></section>`);
    dp.querySelector('#hwcnt').onchange = e => { cnt = +e.target.value; ls.set('fermat.hwt.cnt', String(cnt)); upd() };
    const L = dp.querySelector('.hwt-list');
    const chk = new Set(fresh);
    const row = (id, on, printed) => {
      const it = IM[id], f = s.first[id], l = s.last[id];
      const r = h(`<label class="hwt-w"><input type="checkbox" ${on ? 'checked' : ''}><div class="bd"><b>${it.p}쪽 ${esc(it.l)}</b><span class="hwt-tag">${esc(BOOKS.types[it.type] || it.type)}</span>${printed ? '<span class="hwt-tag">이미 숙제로 냄</span>' : ''}<div class="hint">처음 고른 답 ${pk(f.pick)}${l.t !== f.t ? ` → 다시 풀어서 ${l.ok ? '맞힘' : '또 틀림'}` : ''}</div><img loading="lazy" src="hw/img/${id.replace(/^([a-z]+\d+)\./, '$1/')}.png" alt=""></div></label>`);
      r.querySelector('input').onchange = e => { e.target.checked ? chk.add(id) : chk.delete(id); upd() };
      return r;
    };
    if (!fresh.length) L.appendChild(h('<p class="hint">새로 숙제로 낼 틀린 문제가 없어요.</p>'));
    fresh.forEach(id => L.appendChild(row(id, true, false)));
    if (old.length) { const d = h(`<details style="margin-top:8px"><summary class="hint">예전에 숙제로 낸 틀린 문제 ${old.length}개 (다시 넣으려면 체크)</summary></details>`); old.forEach(id => d.appendChild(row(id, false, true))); L.appendChild(d) }
    const right = ids.length - wrong.length;
    L.appendChild(h(`<p class="hint" style="margin:10px 0 0">맞힌 문제 ${right}개 · 처음에 틀린 문제 ${wrong.length}개 / 낸 답 ${ids.length}개</p>`));
    function upd() {
      const sel = [...chk]; const P = pickSims(s, sel, cnt, IM);
      const n = sel.reduce((a, id) => a + P[id].length, 0), short = sel.filter(id => P[id].length < cnt);
      dp.querySelector('#hwinfo').innerHTML = `틀린 문제 ${sel.length}개 + 같은 유형 ${n}개${short.length ? ` · <span style="color:var(--red)">같은 유형 문제가 모자란 유형이 있어요(${[...new Set(short.map(i => BOOKS.types[IM[i].type]))].join(', ')})</span>` : ''}`;
      dp.querySelector('#hwpdf').disabled = dp.querySelector('#hwpdfa').disabled = !sel.length;
    }
    upd();
    dp.querySelector('#hwpdf').onclick = e => makePdf(s, [...chk], IM, e.currentTarget, false);
    dp.querySelector('#hwpdfa').onclick = e => makePdf(s, [...chk], IM, e.currentTarget, true);
    box.appendChild(dp);
  };

  /* ---------- 숙제 PDF (오답노트 PDF와 같은 시험지 모양) ---------- */
  async function makePdf(s, sel, IM, btn, onlyAns) {
    const t = T(); const old = btn.textContent; btn.disabled = true;
    try {
      const P = pickSims(s, sel, cnt, IM);
      const list = [];
      sel.forEach(id => { const it = IM[id]; list.push({ k: id, src: `hw/img/${id.replace(/^([a-z]+\d+)\./, '$1/')}.png`, pill: `${it.p}쪽 ${it.l}`, sub: it.chap.title, orig: true, ans: `${CIRC[HW.ans[id] - 1] || ''} ${it.o[HW.ans[id] - 1] || ''}`.trim() });
        P[id].forEach((sm, j) => list.push({ k: sm.k, src: 'hw/' + sm.img, pill: `같은 유형 ${j + 1}`, sub: BOOKS.types[sm.t], ansTxt: HW.sim[sm.k] || '' })) });
      const PW = 1240, PH = 1754, M = 62, CW = PW - 2 * M, BLUE = '#00abff', INK = '#1b1b1b', GRAY = '#7c7c7c', LINE = '#e3e3e3', SKY = '#9fdcfb', ORG = '#ff8a00';
      const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
      const pad2 = k => String(k).padStart(2, '0'); const d = new Date(), dateTxt = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
      const PAGES = []; let pageN = 0, cv, x, y, top; const BOTTOM = PH - 112;
      const rrect = (X, Y, W, H, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath() };
      const newPage = (first, title) => {
        if (cv) PAGES.push(t.canvasJpeg(cv));
        cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); pageN++;
        x.fillStyle = BLUE; x.fillRect(0, 0, PW, 44); x.fillStyle = GRAY; x.font = `bold 26px ${FONT}`; x.textAlign = 'left'; x.fillText(pad2(pageN), M, PH - 44); x.fillStyle = SKY; x.fillRect(M + 52, PH - 53, CW - 52, 2.5);
        if (first) {
          x.fillStyle = BLUE; x.beginPath(); x.moveTo(0, 134); x.lineTo(270, 134); x.arcTo(310, 134, 310, 174, 40); x.lineTo(310, 250); x.arcTo(310, 290, 270, 290, 40); x.lineTo(0, 290); x.closePath(); x.fill();
          x.fillStyle = '#fff'; x.textAlign = 'right'; x.font = `bold 40px ${FONT}`; x.fillText('숙제', 284, 200); x.font = `bold 23px ${FONT}`; x.fillText(`${list.length}문제 | 페르마 수학학원`, 284, 248);
          x.textAlign = 'left'; x.fillStyle = INK; x.font = `bold 48px ${FONT}`; x.fillText(title, 338, 206);
          x.fillStyle = GRAY; x.font = `bold 26px ${FONT}`; x.fillText(`${[...new Set(sel.map(id => IM[id].bk.title))].join(', ')} · ${dateTxt}`, 338, 252);
          x.fillStyle = '#555'; x.font = `bold 21px ${FONT}`; x.fillText('이름', 338, 334); x.fillStyle = INK; x.font = `22px ${FONT}`; x.fillText(`${s.c} ${s.n}`, 390, 333); x.fillStyle = '#777'; x.fillRect(384, 344, 180, 1.5);
          y = top = 400;
        } else { x.textAlign = 'left'; x.font = `bold 28px ${FONT}`; x.fillStyle = BLUE; x.fillText('숙제', M + 6, 96); const w = x.measureText('숙제 ').width; x.fillStyle = INK; x.fillText(`${s.n} · ${dateTxt}`, M + 6 + w, 96); x.fillStyle = SKY; x.fillRect(M, 116, CW, 2.5); y = top = 158 }
      };
      const GAP = 56, COLW = (CW - GAP) / 2, NUMW = 78, SOLVE = 150; let col = 0; const colX = () => M + col * (COLW + GAP);
      const divider = () => { x.fillStyle = LINE; x.fillRect(M + COLW + GAP / 2, top - 6, 2, BOTTOM - top + 6) };
      if (!onlyAns) {
        newPage(true, `${s.n} 숙제`);
        for (let i = 0; i < list.length; i++) {
          const it = list[i]; btn.textContent = `만드는 중… ${i + 1}/${list.length}`;
          const im = await t.loadImg(it.src);
          const sc = Math.min((COLW - NUMW) / im.width, 0.75), iw = im.width * sc, ih = im.height * sc, blockH = 44 + ih + SOLVE;
          if (y + blockH > BOTTOM && y > top) { if (col === 0) { col = 1; y = top } else { divider(); newPage(false); col = 0 } }
          const cx = colX();
          x.font = `bold 19px ${FONT}`; const pw = x.measureText(it.pill).width + 20;
          x.fillStyle = it.orig ? BLUE : ORG; rrect(cx, y, pw, 30, 6); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(it.pill, cx + 10, y + 22);
          x.fillStyle = GRAY; x.font = `18px ${FONT}`; let lab = `| ${it.sub || ''}`; while (x.measureText(lab).width > COLW - pw - 14 && lab.length > 4) lab = lab.slice(0, -2) + '…'; x.fillText(lab, cx + pw + 10, y + 22);
          y += 44; x.fillStyle = it.orig ? BLUE : ORG; x.font = `bold 46px ${FONT}`; x.fillText(pad2(i + 1), cx, y + 40);
          x.drawImage(im, cx + NUMW, y, iw, ih); y += ih + SOLVE;
        }
        divider();
      }
      // 빠른정답
      newPage(onlyAns, `${s.n} 숙제 빠른정답`);
      x.textAlign = 'center'; x.fillStyle = INK; x.font = `bold 32px ${FONT}`; x.fillText('빠른정답', PW / 2, y + 30); x.fillStyle = '#cfcfcf'; x.fillRect(PW / 2 - 110, y - 12, 220, 1.5); x.fillRect(PW / 2 - 110, y + 52, 220, 1.5); x.textAlign = 'left';
      y += 92; const COLS = 2, cw = CW / COLS; x.fillStyle = '#333'; x.fillRect(M, y, CW, 2.5);
      const wrap = (tx, w) => { x.font = `24px ${FONT}`; const out = []; let line = ''; for (const ch of String(tx).split(/(\s+)/)) { const tl = line + ch; if (x.measureText(tl).width > w && line.trim()) { out.push(line.trim()); line = ch.trimStart() } else line = tl } if (line.trim()) out.push(line.trim()); return out.length ? out : [''] };
      for (let i = 0; i < list.length; i += COLS) {
        const cells = [];
        for (let k = 0; k < COLS && i + k < list.length; k++) {
          const it = list[i + k];
          if (it.ansImg) { const im = await t.loadImg(it.ansImg); const sc = Math.min((cw - 130) / im.width, 0.5); cells.push({ it, im, w: im.width * sc, h: im.height * sc }) }
          else cells.push({ it, lines: wrap(it.orig ? it.ans : (it.ansTxt || '정답 열쇠 없음'), cw - 130) });
        }
        const hRow = Math.max(...cells.map(c => c.im ? c.h + 28 : c.lines.length * 32 + 30), 74);
        if (y + hRow > BOTTOM) { x.fillStyle = '#333'; x.fillRect(M, y, CW, 2.5); newPage(false); y += 10; x.fillStyle = '#333'; x.fillRect(M, y, CW, 2.5) }
        cells.forEach((c, k) => {
          const cx = M + k * cw;
          x.fillStyle = c.it.orig ? BLUE : ORG; x.font = `bold 25px ${FONT}`; x.fillText(pad2(i + k + 1), cx + 14, y + 40);
          x.fillStyle = GRAY; x.font = `15px ${FONT}`; x.fillText(c.it.pill.slice(0, 12), cx + 14, y + 62);
          if (c.im) x.drawImage(c.im, cx + 112, y + 14, c.w, c.h);
          else { x.fillStyle = INK; x.font = `24px ${FONT}`; c.lines.forEach((l, j) => x.fillText(l, cx + 112, y + 40 + j * 32)) }
          if (k) { x.fillStyle = '#d0d0d0'; x.fillRect(cx, y, 1.5, hRow) }
        });
        y += hRow; x.fillStyle = '#d0d0d0'; x.fillRect(M, y, CW, 1.5);
      }
      x.fillStyle = '#333'; x.fillRect(M, y, CW, 2.5);
      PAGES.push(t.canvasJpeg(cv));
      t.saveBlob(t.jpegPdf(PAGES), `${s.c}_${s.n}_숙제${onlyAns ? '_빠른정답' : ''}_${d.getMonth() + 1}월${d.getDate()}일.pdf`);
      if (!onlyAns) {
        const rec = { c: s.c, n: s.n, b: [...new Set(sel.map(id => IM[id].bk.id))].join(','), items: sel, sims: list.filter(i => !i.orig).map(i => i.k), k: cnt };
        try { const j = await (await fetch(t.EP + '?action=hwprint&key=' + encodeURIComponent(t.pw) + '&d=' + encodeURIComponent(JSON.stringify(rec)))).json(); if (j && j.ok) { HW.prints.push([Date.now(), s.c, s.n, rec.b, sel.join(','), rec.sims.join(','), cnt]); t.toast('숙제 PDF를 받았어요. 넣은 문제는 다음 숙제에서 빠져요.') } else t.toast('PDF는 받았지만 출력 기록을 저장하지 못했어요.') } catch (e) { t.toast('PDF는 받았지만 출력 기록을 저장하지 못했어요.') }
        setTimeout(() => t.rerender(), 600);
      }
      btn.textContent = '받았어요'; setTimeout(() => { btn.textContent = old; btn.disabled = false }, 2500);
    } catch (e) { console.error(e); t.toast('PDF를 만들지 못했어요. 다시 눌러 주세요.'); btn.textContent = old; btn.disabled = false }
  }

  /* ---------- 많이 틀린 문제 · 모르는 문제 (학생마다 처음 낸 답 기준) ---------- */
  let topCls = '', topSort = 'all', topSec = '';
  function topWrong(box, IM) {
    const t = T(), h = t.h, esc = t.esc;
    const S = Object.values(students());
    const classes = [...new Set(S.map(s => s.c))];
    if (topCls && !classes.includes(topCls)) topCls = '';
    const agg = {};
    S.filter(s => !topCls || s.c === topCls).forEach(s => Object.entries(s.first).forEach(([id, f]) => {
      if (!IM[id]) return;
      const A = agg[id] || (agg[id] = { id, n: 0, wrong: [], unk: [], picks: {} });
      A.n++;
      if (f.pick === 6) A.unk.push(s.n);
      else if (!f.ok) { A.wrong.push(s.n); A.picks[f.pick] = (A.picks[f.pick] || 0) + 1 }
    }));
    let list = Object.values(agg).filter(a => a.wrong.length + a.unk.length > 0 && (!topSec || IM[a.id].chap.id + ':' + IM[a.id].s === topSec));
    const key = a => topSort === 'wrong' ? a.wrong.length : topSort === 'unk' ? a.unk.length : a.wrong.length + a.unk.length;
    list = list.filter(a => key(a) > 0).sort((a, b) => key(b) - key(a) || (key(b) / b.n) - (key(a) / a.n) || IM[a.id].p - IM[b.id].p);
    const secs = []; BOOKS.books.forEach(bk => bk.chapters.forEach(ch => ch.secs.forEach(x => secs.push({ n: ch.id + ':' + x.n, title: (BOOKS.books.length > 1 ? bk.title.replace('공통수학1 ', '') + ' · ' : '') + ch.title.replace(/^\d+\.\s*/, '') + ' · ' + x.title }))));
    const p = h(`<section class="panel"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
      <label class="label" style="margin:0">반</label><select id="tpc" style="width:auto"><option value="">전체</option>${classes.map(c => `<option ${c === topCls ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <label class="label" style="margin:0">소단원</label><select id="tps" style="width:auto"><option value="">전체</option>${secs.map(x => `<option value="${x.n}" ${String(x.n) === topSec ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>
      <label class="label" style="margin:0">순서</label><select id="tpo" style="width:auto"><option value="all" ${topSort === 'all' ? 'selected' : ''}>틀림+모름 많은 순</option><option value="wrong" ${topSort === 'wrong' ? 'selected' : ''}>틀린 학생 많은 순</option><option value="unk" ${topSort === 'unk' ? 'selected' : ''}>모름 많은 순</option></select></div>
      <p class="hint" style="margin:8px 0 0">학생마다 처음 낸 답으로 세요. '틀림'은 다른 보기를 고른 학생, '모름'은 ⑥ 모름을 고른 학생이에요. 많이 고른 오답 보기를 보면 어떤 실수를 했는지 알 수 있어요.</p><div class="tpl"></div></section>`);
    p.querySelector('#tpc').onchange = e => { topCls = e.target.value; t.rerender() };
    p.querySelector('#tps').onchange = e => { topSec = e.target.value; t.rerender() };
    p.querySelector('#tpo').onchange = e => { topSort = e.target.value; t.rerender() };
    const L = p.querySelector('.tpl');
    if (!list.length) L.appendChild(h('<p class="hint">아직 틀리거나 모른다고 한 문제가 없어요.</p>'));
    list.slice(0, 60).forEach((a, i) => {
      const it = IM[a.id], ans = HW.ans[a.id];
      const picks = Object.entries(a.picks).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<li>${it.book ? '' : CIRC[k - 1] + ' '}${esc(it.o[k - 1] || '')} <b>${v}명</b></li>`).join('');
      L.appendChild(h(`<div class="hwt-rv"><div><b>${i + 1}. ${it.p}쪽 ${esc(it.l)}</b><span class="hwt-tag">${esc(BOOKS.types[it.type])}</span>
        <div style="margin:4px 0"><b style="color:var(--red)">틀림 ${a.wrong.length}명</b> · <b style="color:#b7791f">모름 ${a.unk.length}명</b> <span class="hint">/ 푼 학생 ${a.n}명</span></div>
        <img loading="lazy" src="hw/img/${a.id.replace(/^([a-z]+\d+)\./, '$1/')}.png" alt="" style="display:block;margin-top:6px"></div>
        <div><span class="label">정답</span><p style="margin:2px 0 8px;font-weight:700;color:var(--green)">${it.book ? '' : (CIRC[ans - 1] || '') + ' '}${esc(it.o[ans - 1] || '')}</p>
        ${picks ? `<span class="label">많이 고른 오답</span><ol>${picks}</ol>` : ''}
        ${a.wrong.length ? `<p class="hint" style="margin:8px 0 0">틀림: ${a.wrong.map(esc).join(', ')}</p>` : ''}${a.unk.length ? `<p class="hint" style="margin:4px 0 0">모름: ${a.unk.map(esc).join(', ')}</p>` : ''}</div></div>`));
    });
    if (list.length > 60) L.appendChild(h(`<p class="hint">위에서 60문제까지만 보여 줘요 (전체 ${list.length}문제).</p>`));
    box.appendChild(p);
  }

  /* ---------- 검수: 교재 문항(그림·보기·정답)과 유사문제(그림·정답) ---------- */
  function review(box, IM) {
    const t = T(), h = t.h, esc = t.esc;
    const tps = Object.keys(BOOKS.types);
    if (!revType) revType = 'book';
    const p = h(`<section class="panel"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label class="label" style="margin:0" for="hwrv">볼 것</label><select id="hwrv" style="width:auto"><option value="book" ${revType === 'book' ? 'selected' : ''}>교재 문항 정답과 보기 (${Object.keys(IM).length}문항)</option>${tps.map(k => `<option value="${k}" ${revType === k ? 'selected' : ''}>유사문제 · ${esc(BOOKS.types[k])} (${SIMS.sims.filter(s => s.t === k).length}개)</option>`).join('')}</select></div><p class="hint" style="margin:8px 0 0">${revType === 'book' ? '초록색이 서버에 저장된 정답이에요. 보기 5개 중 정답 1개, 나머지는 학생이 흔히 하는 실수로 나오는 답이에요.' : '유사문제와 정답이에요. 원래 문제집 정답을 직접 풀어서 확인했고, 원래 정답이 비었거나 틀렸던 것(쎈 79·86번, 라이트쎈 66번, RPM 25번)과 풀이 참조로만 되어 있던 것은 직접 풀어서 넣었어요.'}</p><div class="rvl"></div></section>`);
    p.querySelector('#hwrv').onchange = e => { revType = e.target.value; t.rerender() };
    const L = p.querySelector('.rvl');
    if (revType === 'book') {
      Object.values(IM).forEach(it => {
        const a = HW.ans[it.id];
        L.appendChild(h(`<div class="hwt-rv"><div><b>${it.p}쪽 ${esc(it.l)}</b><span class="hwt-tag">${esc(BOOKS.types[it.type])}</span><img loading="lazy" src="hw/img/${it.id.replace(/^([a-z]+\d+)\./, '$1/')}.png" alt="" style="display:block;margin-top:6px"></div><ol>${it.o.map((o, j) => `<li class="${a === j + 1 ? 'ok' : ''}">${it.book ? '' : CIRC[j] + ' '}${esc(o)}${a === j + 1 ? ' ✓' : ''}</li>`).join('')}${a ? '' : '<li style="color:var(--red)">정답이 시트에 없어요</li>'}</ol></div>`));
      });
    } else {
      SIMS.sims.filter(s => s.t === revType).forEach(s => {
        const A = HW.sim[s.k];
        L.appendChild(h(`<div class="hwt-rv"><div><b>${esc(s.src)}</b><img loading="lazy" src="hw/${s.img}" alt="" style="display:block;margin-top:6px"></div><div><span class="label">정답</span>${A ? `<p style="margin:4px 0;font-size:17px;font-weight:700">${esc(A)}</p>` : '<p class="hint" style="color:var(--red)">정답이 시트에 없어요</p>'}</div></div>`));
      });
    }
    box.appendChild(p);
  }
})();
