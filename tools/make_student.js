// Usage: node make_student.js <state.json> <examId|--list> <out.html> [grade]
// Builds a student-only page for one exam from the teacher artifact's embedded state.
const fs = require('fs');
const [stateFile, examId, out, gradeArg] = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
if (examId === '--list') {
  state.exams.forEach(e => console.log(e.id, '|', e.title, '|', e.hashes.length + '문항', '| 사진 ' + e.images.length, e.lock ? '| AI분석' : '', e.grade ? '| 학년 ' + e.grade : ''));
  process.exit(0);
}
const ex = Object.assign({}, state.exams.find(e => e.id === examId));
if (!ex.id) { console.error('exam not found'); process.exit(1); }
if (gradeArg) ex.grade = Number(gradeArg);
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(__dirname + '/config.json', 'utf8')); } catch (e) {}
let roster = []; try { roster = JSON.parse(fs.readFileSync(__dirname + '/roster.json', 'utf8')); } catch (e) {}
let tpl = fs.readFileSync(__dirname + '/template.html', 'utf8');
const json = JSON.stringify({ exams: [ex], studentOnly: true, endpoint: cfg.endpoint || '', roster, hubLink: './' }).replace(/</g, '\\u003c');
tpl = tpl.replace('<title>블라인드 테스트</title>', `<title>${ex.title.replace(/[<&]/g, '')} · 블라인드 테스트</title>`);
tpl = tpl.replace('__STATE__', () => json);
const page = '<!doctype html><html lang="ko"><head><meta charset="utf-8">'+require('fs').readFileSync(require('path').join(__dirname,'rename2027.html'),'utf8')+'<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#13283b"><link rel="apple-touch-icon" href="assets/icons/s-180.png?v=2"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="페르마 시험대비"><script src="assets/install.js" defer></script><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>' + tpl + '</body></html>';
fs.writeFileSync(out, page);
console.log('wrote', out, (page.length / 1048576).toFixed(2) + 'MB');
