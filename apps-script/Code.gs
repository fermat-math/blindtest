/**
 * 다시보기 채점실 — 학습 기록 저장용 Google Apps Script
 *
 * 이 스프레드시트에 시트 3개를 씁니다 (처음 실행할 때 자동으로 만들어져요).
 *   명단 : A열 반, B열 이름 (2행부터). 학생은 여기 있는 이름으로만 들어올 수 있어요.
 *   기록 : 학생 화면이 보낸 기록이 한 줄씩 쌓여요. 직접 고치지 마세요.
 *   설정 : B1 칸에 선생님 페이지 비밀번호를 적어요.
 */

var SHEET_LOG = '기록', SHEET_ROSTER = '명단', SHEET_SET = '설정';
var LOG_HEADER = ['받은 시각', '종류', '반', '이름', '시험 ID', '시험 이름', '회차', '틀린 문항', '틀린 개수', '문항 수',
  '기기 시각', '푼 시간(초)', '세션', '기기', '추가 정보'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var log = ss.getSheetByName(SHEET_LOG) || ss.insertSheet(SHEET_LOG);
  if (log.getLastRow() === 0) { log.appendRow(LOG_HEADER); log.setFrozenRows(1); }
  var ro = ss.getSheetByName(SHEET_ROSTER) || ss.insertSheet(SHEET_ROSTER);
  if (ro.getLastRow() === 0) { ro.appendRow(['반', '이름']); ro.appendRow(['2-1', '홍길동(예시, 지우고 쓰세요)']); ro.setFrozenRows(1); }
  var st = ss.getSheetByName(SHEET_SET) || ss.insertSheet(SHEET_SET);
  if (st.getLastRow() === 0) { st.getRange('A1:B1').setValues([['선생님 페이지 비밀번호', '여기에 비밀번호를 적으세요']]); }
}

function clean_(s) { return String(s == null ? '' : s).replace(/\s+/g, '').normalize('NFKC'); }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function roster_() {
  var ro = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ROSTER);
  if (!ro || ro.getLastRow() < 2) return [];
  return ro.getRange(2, 1, ro.getLastRow() - 1, 2).getValues()
    .filter(function (r) { return String(r[1]).trim(); })
    .map(function (r) { return { cls: String(r[0]).trim(), name: String(r[1]).trim() }; });
}
function findStudent_(cls, name) {
  var c = clean_(cls), n = clean_(name);
  var list = roster_();
  for (var i = 0; i < list.length; i++) {
    if (clean_(list[i].name) === n && (!c || clean_(list[i].cls) === c)) return list[i];
  }
  return null;
}

function appendLog_(d) {
  var who = findStudent_(d.cls, d.name);
  if (!who) return { ok: false, error: 'not_in_roster' };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOG);
    if (!sh) { setup(); sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOG); }
    var cut = function (v, n) { return String(v == null ? '' : v).slice(0, n || 200); };
    sh.appendRow([new Date(), cut(d.ev, 20), who.cls, who.name, cut(d.examId, 40), cut(d.examTitle, 120),
      Number(d.attempt) || '', cut(d.wrong, 200), d.wrongCount === undefined ? '' : Number(d.wrongCount), Number(d.total) || '',
      d.at ? new Date(Number(d.at)) : '', Number(d.activeSec) || 0, cut(d.session, 40), cut(d.device, 40), cut(d.extra, 2000)]);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    var st = studyRoute_(p); if (st) return st;   // 순공 타이머
    var hw = hwRoute_(p); if (hw) return hw;      // 숙제
    if (p.action === 'check') {
      var who = findStudent_(p.cls, p.name);
      return json_(who ? { ok: true, cls: who.cls, name: who.name } : { ok: false, error: roster_().length ? 'not_in_roster' : 'empty_roster' });
    }
    if (p.action === 'mine') {   // 학생 한 명이 통과한 시험 목록 (다른 기기에서도 '통과' 도장이 보이게)
      var me = findStudent_(p.cls, p.name);
      if (!me) return json_({ ok: false, error: 'not_in_roster' });
      var lg = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOG);
      var all = lg && lg.getLastRow() > 1 ? lg.getRange(2, 1, lg.getLastRow() - 1, LOG_HEADER.length).getValues() : [];
      var passed = {};
      all.forEach(function (r) {
        if (r[1] === 'done' && String(r[2]) === me.cls && String(r[3]) === me.name)
          passed[r[4]] = { at: r[10] ? +r[10] : +r[0], attempt: r[6], extra: r[14] };
      });
      return json_({ ok: true, passed: passed });
    }
    if (p.action === 'log') {
      var batch = JSON.parse(p.d || '[]');
      if (!Array.isArray(batch)) batch = [batch];
      var res = batch.slice(0, 20).map(appendLog_);
      return json_({ ok: res.every(function (r) { return r.ok; }), results: res });
    }
    if (p.action === 'data') {
      var set = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SET);
      var pw = set ? String(set.getRange('B1').getValue()) : '';
      if (!pw || pw === '여기에 비밀번호를 적으세요' || String(p.key) !== pw) return json_({ ok: false, error: 'bad_key' });
      var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOG);
      var rows = sh && sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, LOG_HEADER.length).getValues() : [];
      rows = rows.map(function (r) {
        return { recv: +r[0], ev: r[1], cls: r[2], name: r[3], examId: r[4], examTitle: r[5], attempt: r[6], wrong: r[7],
          wrongCount: r[8], total: r[9], at: r[10] ? +r[10] : +r[0], activeSec: r[11], session: r[12], device: r[13], extra: r[14] };
      });
      return json_({ ok: true, roster: roster_(), rows: rows });
    }
    return json_({ ok: true, service: 'dabogi' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/* navigator.sendBeacon(학생이 화면을 닫을 때)용 */
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var batch = Array.isArray(d) ? d : [d];
    batch.slice(0, 20).forEach(appendLog_);
    return json_({ ok: true });
  } catch (err) { return json_({ ok: false, error: String(err) }); }
}

/* ===================== 페르마 순공 타이머 ===================== */
var SHEET_STUDY = '순공';
var STUDY_HEADER = ['받은 시각', '반', '이름', '기록 ID', '시작 시각', '공부 시간(초)', '방법', '과목', '이탈 횟수'];
var STUDY_SUBJ = ['수학', '영어', '국어', '과학', '사회', '기타'];

function studySheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_STUDY);
  if (!sh) { sh = ss.insertSheet(SHEET_STUDY); sh.appendRow(STUDY_HEADER); sh.setFrozenRows(1); }
  return sh;
}

function studyRoute_(p) {
  if (p.action === 'study') return json_(studySave_(p));
  if (p.action === 'studyrank') return json_(studyRank_());
  return null;
}

/* d = "id.시작분.초.c|b.과목번호.이탈_id.…" (데이터를 아끼려고 아주 짧게 받아요) */
function studySave_(p) {
  var who = findStudent_(p.cls, p.name);
  if (!who) return { ok: false, error: 'not_in_roster' };
  var items = String(p.d || '').split('_').filter(String).slice(0, 30).map(function (s) {
    var a = s.split('.');
    return { id: String(a[0]).slice(0, 20), start: Number(a[1]) * 60000, sec: Math.min(Number(a[2]) || 0, 12 * 3600),
      mode: a[3] === 'c' ? '카메라' : '버튼', subj: STUDY_SUBJ[Number(a[4])] || '기타', leaves: Number(a[5]) || 0 };
  }).filter(function (x) { return x.id && x.sec > 0 && x.start > 0; });
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = studySheet_();
    var n = sh.getLastRow() - 1;
    var have = {};
    if (n > 0) sh.getRange(2, 4, n, 1).getValues().forEach(function (r) { have[r[0]] = 1; });
    var rows = items.filter(function (x) { return !have[x.id]; }).map(function (x) {
      return [new Date(), who.cls, who.name, x.id, new Date(x.start), x.sec, x.mode, x.subj, x.leaves];
    });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, STUDY_HEADER.length).setValues(rows);
    SpreadsheetApp.flush(); // 다음 요청이 방금 쓴 줄을 보고 중복을 거르도록 바로 저장
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('studyrank');
  return { ok: true };
}

/* 이번 달 기록으로 오늘/이번 주/이번 달 순위표를 만들어요. 1분 동안 캐시해서 빠르게 응답해요. */
function studyRank_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('studyrank');
  if (hit) return JSON.parse(hit);
  var tz = Session.getScriptTimeZone();
  var now = new Date();
  var dayKey = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  var monKey = Utilities.formatDate(now, tz, 'yyyy-MM');
  var wd = (Number(Utilities.formatDate(now, tz, 'u')) + 6) % 7; // 월요일=0
  var weekStart = new Date(Utilities.formatDate(now, tz, 'yyyy/MM/dd') + ' 00:00:00');
  weekStart.setDate(weekStart.getDate() - wd);
  var sh = studySheet_(), n = sh.getLastRow() - 1, by = {};
  roster_().forEach(function (r) { by[r.cls + '|' + r.name] = { c: r.cls, n: r.name, day: [0, 0], week: [0, 0], month: [0, 0] }; });
  var seen = {};
  if (n > 0) sh.getRange(2, 2, n, 6).getValues().forEach(function (r) {
    var k = r[0] + '|' + r[1], o = by[k]; if (!o) return;
    if (seen[r[2]]) return; seen[r[2]] = 1; // 같은 기록 ID가 두 번 들어간 줄은 한 번만 셈
    var t = new Date(r[3]), sec = Number(r[4]) || 0, i = r[5] === '카메라' ? 0 : 1;
    if (Utilities.formatDate(t, tz, 'yyyy-MM') === monKey) o.month[i] += sec;
    if (t >= weekStart) o.week[i] += sec;
    if (Utilities.formatDate(t, tz, 'yyyy-MM-dd') === dayKey) o.day[i] += sec;
  });
  var list = Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.week[0] + o.week[1] + o.month[0] + o.month[1] > 0; });
  var res = { ok: true, list: list };
  try { cache.put('studyrank', JSON.stringify(res), 60); } catch (e) {}
  return res;
}

/* ===================== 숙제 (선행교재 객관식 답안) =====================
 * 숙제정답 : A열 문항 ID, B열 정답 번호(1~5), C열 유형  ← 선생님/클로드가 채워 둠. 학생 화면에는 안 보여요.
 * 숙제     : 학생이 낸 답이 한 줄에 한 문항씩 쌓여요.
 * 숙제출력 : 선생님이 숙제 PDF를 만들 때 넣은 문항이 쌓여요(다음 숙제에서 빼려고).
 * 유사문제정답 : A열 유사문제 키, B열 정답(글자) ← 선생님 페이지(비밀번호)에서만 받아요.
 * 학생 명단에 없어도 기록돼요(명단은 나중에 올려도 반+이름이 같으면 이어져요). */
var SHEET_HW = '숙제', SHEET_HWKEY = '숙제정답', SHEET_HWPRINT = '숙제출력', SHEET_HWSIM = '유사문제정답';
var HW_HEADER = ['받은 시각', '반', '이름', '교재', '문항 ID', '고른 번호', '정답', '제출 ID', '기기'];
var HWP_HEADER = ['받은 시각', '반', '이름', '교재', '틀린 문항', '유사문제', '같은 유형 개수'];

function hwSheet_(name, header) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(header); sh.setFrozenRows(1); }
  return sh;
}
function hwKeyMap_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('hwkey');
  if (hit) return JSON.parse(hit);
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_HWKEY), m = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0]) m[String(r[0])] = Number(r[1]); });
  try { cache.put('hwkey', JSON.stringify(m), 600); } catch (e) {}
  return m;
}
function teacherOk_(key) {
  var set = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SET);
  var pw = set ? String(set.getRange('B1').getValue()) : '';
  return pw && pw !== '여기에 비밀번호를 적으세요' && String(key) === pw;
}
function hwRoute_(p) {
  if (p.action === 'hwsave') return json_(hwSave_(p));
  if (p.action === 'hwmine') return json_(hwMine_(p));
  if (p.action === 'hwdata') {
    if (!teacherOk_(p.key)) return json_({ ok: false, error: 'bad_key' });
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var a = hwSheet_(SHEET_HW, HW_HEADER), b = hwSheet_(SHEET_HWPRINT, HWP_HEADER);
    var rows = a.getLastRow() > 1 ? a.getRange(2, 1, a.getLastRow() - 1, HW_HEADER.length).getValues() : [];
    var prints = b.getLastRow() > 1 ? b.getRange(2, 1, b.getLastRow() - 1, HWP_HEADER.length).getValues() : [];
    var ssh = ss.getSheetByName(SHEET_HWSIM), sim = {};
    if (ssh && ssh.getLastRow() > 1) ssh.getRange(2, 1, ssh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0]) sim[String(r[0])] = String(r[1]); });
    return json_({ ok: true, sim: sim, ans: hwKeyMap_(),
      rows: rows.map(function (r) { return [+r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7]]; }),
      prints: prints.map(function (r) { return [+r[0], r[1], r[2], r[3], String(r[4]), String(r[5]), r[6]]; }) });
  }
  if (p.action === 'hwprint') {
    if (!teacherOk_(p.key)) return json_({ ok: false, error: 'bad_key' });
    var d = JSON.parse(p.d || '{}');
    var sh = hwSheet_(SHEET_HWPRINT, HWP_HEADER);
    sh.appendRow([new Date(), String(d.c || '').slice(0, 20), String(d.n || '').slice(0, 30), String(d.b || '').slice(0, 30),
      (d.items || []).join(',').slice(0, 5000), (d.sims || []).join(',').slice(0, 5000), Number(d.k) || 0]);
    return json_({ ok: true });
  }
  return null;
}
/* d = {c:반, n:이름, b:교재, s:제출 ID, v:기기, a:[[문항 ID, 고른 번호], …]} → 채점해서 돌려줘요. 6번은 '모름'(틀림으로 기록) */
function hwSave_(p) {
  var d = JSON.parse(p.d || '{}');
  var name = String(d.n || '').trim().slice(0, 30), cls = String(d.c || '').trim().slice(0, 20);
  if (!name) return { ok: false, error: 'no_name' };
  var who = findStudent_(cls, name); if (who) { cls = who.cls; name = who.name; }
  var key = hwKeyMap_(), res = [], rows = [], now = new Date();
  (d.a || []).slice(0, 200).forEach(function (x) {
    var id = String(x[0]).slice(0, 40), pick = Number(x[1]);
    if (!(id in key) || !(pick >= 1 && pick <= 6)) return;
    var ok = key[id] === pick ? 1 : 0;
    res.push([id, ok]);
    rows.push([now, cls, name, String(d.b || '').slice(0, 30), id, pick, ok, String(d.s || '').slice(0, 30), String(d.v || '').slice(0, 20)]);
  });
  if (rows.length) {
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var sh = hwSheet_(SHEET_HW, HW_HEADER);
      // 같은 제출 ID가 이미 들어갔으면(다시 보내기) 또 쓰지 않아요
      var n = sh.getLastRow() - 1, dup = false;
      if (n > 0 && d.s) { var last = sh.getRange(Math.max(2, sh.getLastRow() - 300), 8, Math.min(n, 301), 1).getValues();
        dup = last.some(function (r) { return String(r[0]) === String(d.s); }); }
      if (!dup) sh.getRange(sh.getLastRow() + 1, 1, rows.length, HW_HEADER.length).setValues(rows);
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
  }
  return { ok: true, cls: cls, name: name, r: res };
}
/* 학생 한 명이 지금까지 낸 답의 채점 결과(다른 기기에서 열어도 보이게) */
function hwMine_(p) {
  var name = String(p.name || '').trim(), cls = String(p.cls || '').trim();
  var who = findStudent_(cls, name); if (who) { cls = who.cls; name = who.name; }
  var sh = hwSheet_(SHEET_HW, HW_HEADER), n = sh.getLastRow() - 1, out = [];
  if (n > 0) sh.getRange(2, 1, n, 7).getValues().forEach(function (r) {
    if (clean_(r[2]) === clean_(name) && clean_(r[1]) === clean_(cls)) out.push([String(r[4]), Number(r[5]), Number(r[6]), +r[0]]);
  });
  return { ok: true, r: out };
}
