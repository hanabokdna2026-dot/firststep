// 여러 기기 시험 — 실제 앱 화면을 브라우저로 열어 에뮬레이터에 붙여서 확인
//  A: 쓰던 휴대폰(은혜)  B: 은혜의 새 휴대폰  C: 이끄미(바울)  F: 따르미(루디아)  G·H·O: 로그인 안 한 사람
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('../..');
const PORT = 5173;
const BASE = `http://localhost:${PORT}`;
const SHOTS = path.resolve('shots');
fs.mkdirSync(SHOTS, { recursive: true });

// ---- 정적 서버 ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, BASE).pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(PORT, r));

// ---- 결과 기록 ----
let pass = 0, fail = 0;
function ok(cond, name, detail = '') {
  if (cond) { pass++; console.log('  ✓', name); }
  else { fail++; console.log('  ✗', name, detail ? '\n      ' + detail : ''); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, step = 300) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(step); }
  return null;
}

// ---- 에뮬레이터에서 직접 읽기 (규칙 무시하는 관리자 권한) ----
async function remote(docPath) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-firststep/databases/(default)/documents/${docPath}`,
    { headers: { Authorization: 'Bearer owner' } });
  if (r.status === 404) return null;
  return r.json();
}
function entry(docJson, key) {
  const f = docJson && docJson.fields && docJson.fields.e && docJson.fields.e.mapValue.fields;
  const ent = f && f[key] && f[key].mapValue.fields;
  if (!ent) return undefined;
  return ent.v.stringValue !== undefined ? ent.v.stringValue : null;
}

// 앱의 하루는 새벽 4시 30분에 시작함
const dayAt = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(ms - 4.5 * 3600 * 1000));
const today = dayAt(Date.now());
const yesterday = dayAt(Date.now() - 86400000);
const browser = await chromium.launch();

async function device(name, seed = {}, sw = false) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    serviceWorkers: sw ? 'allow' : 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('firststep-dev:emulator', '1');
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  const page = await ctx.newPage();
  page.on('dialog', d => d.accept());
  page.on('pageerror', e => console.log(`  [${name} 오류]`, e.message));
  page.on('console', m => { if (m.type() === 'error') console.log(`  [${name} 콘솔]`, m.text()); });
  page.ctx = ctx;
  return page;
}
const shot = (page, file) => page.screenshot({ path: path.join(SHOTS, file), fullPage: true });
const ls = (page, key) => page.evaluate(k => localStorage.getItem(k), key);
const uidOf = (page) => page.evaluate(async () => (await import('/app/cloud.js')).getState().user?.uid);

const seedA = {
  'firststep:onboardingDone': 'true', 'firststep:userName': '은혜', 'firststep:currentLesson': '4', 'firststep:currentDay': '2',
  'firststep:weekPace': 'one', 'firststep:defaultPace': 'one', 'firststep:lastAdvanceDate': today, 'firststep:lastPaceCheckLesson': '10',
  [`firststep:session:${today}:morning`]: 'done', 'firststep:dayDone:4:2:morning': 'done',
  'firststep:prayer:4:1:morning': '주님, 오늘 제 한 걸음에 주의 말씀이 빛이 되어 주세요.',
  'firststep:keep:4:1': '105', 'firststep:answer:4:1:morning': '마음이 무겁다', 'firststep-calendar-steps': '1',
  'firststep:prayer:4:1:evening': '오늘 하루 함께해 주셔서 감사합니다.',
  'firststep:lords:5:1': '하늘에 계신 우리 아버지',
  'firststep:textSize': '4',
};

const hash = (page) => page.evaluate(() => location.hash);
const atHash = (page, h, ms) => until(async () => (await hash(page)).startsWith(h), ms);
const open = async (page, h) => { await page.goto(BASE + '/index.html' + h); await page.waitForSelector('#app > *'); };
const text = async (page, sel) => ((await page.textContent(sel)) || '').replace(/\s+/g, ' ');
async function signUpForm(page, name, email, pw) {
  await page.waitForSelector('#acct-name');
  await page.fill('#acct-name', name);
  await page.fill('#acct-email', email);
  await page.fill('#acct-pw', pw);
}
async function consentAndSubmit(page) {
  await page.click('.chk:has(#c-privacy)');
  await page.click('.chk:has(#c-sensitive)');
  await page.click('#acct-submit');
}
const setIn = (page, fn, ...args) => page.evaluate(async ([f, a]) => { const S = (await import('/app/storage.js')).default; S[f](...a); }, [fn, args]);

try {
  // ------------------------------------------------------------
  console.log('1. 가입 — 동의 없이는 안 되고, 하면 이 휴대폰의 글이 올라감');
  const A = await device('A', seedA);
  await open(A, '#account');
  await A.click('#acct-swap');
  await signUpForm(A, '은혜', 'grace@test.kr', 'pray1234');
  ok(!(await A.isChecked('#c-privacy')) && !(await A.isChecked('#c-sensitive')), '동의 칸은 비어 있는 채로 시작');
  await A.click('#acct-submit');
  ok((await text(A, '#acct-error')).includes('동의'), '동의 없이 가입 막힘');
  await consentAndSubmit(A);
  ok(await A.waitForSelector('.acct-email', { timeout: 20000 }).then(() => true, () => false), '가입 후 계정 화면');
  const aUid = await uidOf(A);
  const rec4 = await until(async () => { const d = await remote(`users/${aUid}/data/rec-4`); return entry(d, 'prayer:4:1:morning') ? d : null; });
  ok(rec4 && entry(rec4, 'prayer:4:1:morning').startsWith('주님, 오늘'), '적어 둔 기도가 계정으로 올라감');
  ok(entry(rec4, 'keep:4:1') === '105' && entry(rec4, 'answer:4:1:morning') === '마음이 무겁다', '담은 말씀과 질문에 적은 글도 올라감');
  ok(entry(await remote(`users/${aUid}/data/rec-5`), 'lords:5:1') === '하늘에 계신 우리 아버지', '주기도로 적은 기도도 올라감');
  const prog = await remote(`users/${aUid}/data/progress`);
  ok(entry(prog, 'currentLesson') === '4' && entry(prog, 'userName') === '은혜', '진도와 이름이 올라감');
  ok(entry(prog, 'textSize') === undefined, '글자 크기는 휴대폰마다 따로');
  ok(!!((await remote(`users/${aUid}`)) || {}).fields?.consent, '동의한 시각이 적힘');
  await until(async () => (await text(A, '#acct-sync')).includes('저장되어'));
  await shot(A, '02_account.png');

  // ------------------------------------------------------------
  console.log('2. 새 휴대폰에서 로그인하면 그대로 이어짐');
  const B = await device('B');
  await open(B, '');
  await B.waitForSelector('#btn-login-start');
  await shot(B, '01_start.png');
  await B.click('#btn-login-start');
  await B.waitForSelector('#acct-name');
  await B.click('#acct-swap');
  await B.fill('#acct-email', 'grace@test.kr');
  await B.fill('#acct-pw', 'wrongpass');
  await B.click('#acct-submit');
  await until(async () => (await text(B, '#acct-error')).length > 0);
  ok((await text(B, '#acct-error')).includes('맞지 않'), '틀린 비밀번호 안내', await text(B, '#acct-error'));
  await B.fill('#acct-pw', 'pray1234');
  await B.click('#acct-submit');
  ok(await atHash(B, '#home'), '로그인하자 오늘 화면으로');
  await B.waitForSelector('.home');
  ok((await text(B, '.home-place')).includes('4과 둘째 날'), '새 휴대폰에 진도가 이어짐', await text(B, '.home-place'));
  await shot(B, '03_new_device_home.png');
  await open(B, '#record');
  await B.waitForSelector('.note');
  const recs = await text(B, 'main');
  ok(recs.includes('주님, 오늘 제 한 걸음에') && recs.includes('내 발의 등불') && recs.includes('마음이 무겁다'), '새 휴대폰 기록에 말씀과 글과 기도가 다 보임');
  await shot(B, '04_record.png');

  // ------------------------------------------------------------
  console.log('3. 한 휴대폰에서 적으면 다른 휴대폰에도 보임');
  await setIn(B, 'setPrayer', 4, 2, 'morning', 'B에서 적은 기도');
  ok(!!await until(async () => entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:2:morning') === 'B에서 적은 기도'), 'B에서 적은 기도가 서버로');
  await A.reload();
  ok(!!await until(async () => (await ls(A, 'firststep:prayer:4:2:morning')) === 'B에서 적은 기도'), 'A를 다시 여니 내려옴');
  console.log('4. 같은 칸을 고치면 나중 것이 남고, 지우면 지워짐');
  await setIn(A, 'setPrayer', 4, 3, 'evening', 'A가 먼저');
  await until(async () => entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:3:evening') === 'A가 먼저');
  await setIn(B, 'setPrayer', 4, 3, 'evening', 'B가 나중에');
  await until(async () => entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:3:evening') === 'B가 나중에');
  await A.reload();
  ok(!!await until(async () => (await ls(A, 'firststep:prayer:4:3:evening')) === 'B가 나중에'), 'A에도 나중 것이 남음');
  await setIn(A, 'setPrayer', 4, 3, 'evening', '');
  await until(async () => entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:3:evening') === null, 15000);
  await B.reload();
  ok(!!await until(async () => (await ls(B, 'firststep:prayer:4:3:evening')) === null), '지운 기도는 다른 휴대폰에서도 지워짐');
  console.log('5. 인터넷 없이 적은 글은 연결되면 올라감');
  await A.ctx.setOffline(true);
  await setIn(A, 'setPrayer', 4, 3, 'midday', '오프라인에서 적음');
  await sleep(3500);
  ok(entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:3:midday') === undefined, '끊긴 동안은 서버에 없음');
  await A.ctx.setOffline(false);
  await A.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(!!await until(async () => entry(await remote(`users/${aUid}/data/rec-4`), 'prayer:4:3:midday') === '오프라인에서 적음'), '연결되자 올라감');

  // ------------------------------------------------------------
  console.log('6. 이끄미로 처음 시작 — 가입, 함께하기, 만날 시간, 오늘');
  const C = await device('C');
  await open(C, '');
  await C.click('#btn-login-start');
  await signUpForm(C, '바울', 'leader@test.kr', 'lead1234');
  await consentAndSubmit(C);
  ok(await atHash(C, '#role', 20000), '가입하면 함께하기 화면으로');
  await C.waitForSelector('.opt');
  ok(!(await C.isVisible('#btn-next')), '고르기 전에는 다음 단추가 없음');
  await C.click('[data-role="leader"]');
  await C.fill('#make-name', '화요 소그룹');
  await shot(C, '05_role_leader.png');
  await C.click('#make-go');
  await C.waitForSelector('.code', { timeout: 15000 });
  const code = (await text(C, '.code')).trim();
  ok(/^[A-Z0-9]{6}$/.test(code), '초대 코드 여섯 자리: ' + code);
  await C.click('#btn-next');
  ok(await atHash(C, '#times'), '다음은 만날 시간');
  await C.waitForSelector('#btn-start');
  await C.fill('#input-midday', '12:10');
  ok((await text(C, '#show-midday')).includes('오후 12:10'), '시간을 바꾸면 글자도 바뀜');
  await C.click('#btn-start');
  ok(await atHash(C, '#home'), '오늘 화면까지 도착');

  console.log('7. 따르미로 처음 시작 — 초대 코드와 동의');
  const F = await device('F');
  await open(F, '');
  await F.click('#btn-login-start');
  await signUpForm(F, '루디아', 'lydia@test.kr', 'follow12');
  await consentAndSubmit(F);
  await atHash(F, '#role', 20000);
  await F.click('[data-role="member"]');
  await F.fill('#join-code', 'zzzzzz');
  await F.click('#join-go');
  await until(async () => (await text(F, '#join-err')).length > 0);
  ok((await text(F, '#join-err')).includes('없습니다'), '없는 코드 안내');
  await F.fill('#join-code', code.toLowerCase());
  await F.click('#join-go');
  await F.waitForSelector('.sheet-list');
  await F.waitForTimeout(300);
  await shot(F, '06_join_consent.png');
  await F.click('#sheet-ok');
  ok((await text(F, '#sheet-err')).includes('동의'), '동의 없이 못 들어감');
  await F.click('.chk:has(#c-share)');
  await F.click('#sheet-ok');
  ok(!!await until(async () => (await text(F, '#role-panel')).includes('화요 소그룹')), '따르미로 들어감');
  await F.click('#btn-next');
  await F.waitForSelector('#btn-start');
  await F.click('#btn-start');
  ok(await atHash(F, '#home'), '오늘 화면까지 도착');

  // 은혜(A)는 모임 탭에서 들어감
  await open(A, '#group');
  await A.waitForSelector('[data-new="join"]', { timeout: 15000 });
  await A.click('[data-new="join"]');
  await A.fill('#join-code', code);
  await A.click('#join-go');
  await A.waitForSelector('.sheet-list');
  await A.click('.chk:has(#c-share)');
  await A.click('#sheet-ok');
  ok(!!await until(async () => /^#group\/.{10,}/.test(await hash(A))), '이미 쓰던 사람도 모임 탭에서 들어감');

  // ------------------------------------------------------------
  console.log('8. 아침 말씀 — 읽기, 담기, 적기, 머물기, 기도, 마침');
  await open(F, '#read/morning/1/1');
  await F.waitForSelector('.v');
  await F.click('.v');
  ok((await F.getAttribute('.v', 'aria-pressed')) === 'true', '말씀을 누르면 담김');
  await F.click('#btn-next');
  await F.waitForSelector('#look');
  await F.fill('#look', '회개라는 낱말에서 멈췄다');
  await F.click('#btn-next');
  await F.waitForSelector('.still');
  ok((await text(F, '.still-time')).includes('1:00'), '1과는 1분');
  await F.click('#plus');
  ok((await text(F, '.still-time')).includes('1:30'), '30초 늘리기');
  await F.click('#minus');
  await F.click('#main');
  ok(!!await until(async () => /^0:5\d/.test((await text(F, '.still-time')).trim()), 8000), '종이 울리고 시간이 감');
  await shot(F, '07_still.png');
  await F.click('#main');
  await F.waitForSelector('#pray');
  await F.fill('#pray', '루디아의 비밀 기도');
  await F.goBack();
  await F.waitForSelector('.still');
  await F.goForward();
  await F.waitForSelector('#pray');
  ok((await F.inputValue('#pray')) === '루디아의 비밀 기도', '뒤로 갔다 와도 적은 글이 남음');
  await F.click('#btn-next');
  await F.waitForSelector('.fin');
  ok((await text(F, '.fin')).includes('아침 말씀을 마쳤어요'), '마침 화면');
  await shot(F, '08_done.png');
  await F.click('#btn-home');
  await F.waitForSelector('.home');
  await F.click('.home-times [data-t="midday"]');
  ok((await text(F, '.home-sub')).includes('아침에 담아 두신'), '낮에 담은 말씀이 나옴');
  await open(F, '#read/midday/1/1');
  await F.waitForSelector('.verses');
  ok((await F.$$eval('.v-n', a => a.map(x => x.textContent).join())) === '14,15,16,17,18,19,20', '1과 낮 본문에 절 번호가 있음');
  ok((await text(F, '.v.is-kept .v-n')) === '15', '아침에 담은 절이 그 안에서 노랗게 보임');
  // 번역 단추 — 몇 번을 오가도 바뀌고, 담은 절과 읽던 자리가 그대로 (예전에 한 번 바꾸면 돌아오지 않던 문제)
  const seen = [];
  await F.evaluate(() => window.scrollTo(0, 420));
  const topVerse = () => F.evaluate(() => { const l = document.querySelector('.flow-top').getBoundingClientRect().bottom; return [...document.querySelectorAll('.verses .v')].find(v => v.getBoundingClientRect().bottom > l + 4).querySelector('.v-n').textContent; });
  const at = await topVerse();
  for (const tr of ['gaeyeok', 'saebeon', 'gaeyeok', 'saebeon']) {
    await F.click(`.tr [data-tr="${tr}"]`);
    const word = tr === 'gaeyeok' ? '전파하여' : '선포하셨다';
    seen.push(!!await until(async () => (await text(F, '.verses')).includes(word), 4000) && (await topVerse()) === at && (await text(F, '.v.is-kept .v-n')) === '15');
  }
  ok(seen.every(Boolean), '번역을 여러 번 오가도 바로 바뀌고 읽던 자리가 그대로', seen.join());
  const fUid = await uidOf(F);
  ok(!!await until(async () => entry(await remote(`users/${fUid}/data/rec-1`), 'keep:1:1') === '15'), '담은 말씀이 계정에 저장됨');

  console.log('9. 이끄미가 따르미들의 진행을 봄 (적은 글은 못 봄)');
  await open(C, '#group');
  await C.waitForSelector('.mem', { timeout: 15000 });
  ok(!!await until(async () => { await C.reload(); await C.waitForSelector('.mem'); const t = await text(C, 'main.gr-body'); return t.includes('루디아') && t.includes('은혜'); }, 20000, 1500), '두 사람이 보임');
  const board = await text(C, 'main.gr-body');
  ok(board.includes('4과 둘째 날') && board.includes('1과 첫째 날'), '저마다 어디쯤인지 보임', board.slice(0, 200));
  ok(!!await until(async () => { await C.reload(); await C.waitForSelector('.mem'); return C.$(`.mem:has-text("루디아") [data-day="${today}"][data-done="m"]`); }, 15000, 1500), '루디아가 오늘 아침을 한 것이 보임');
  ok(!(await C.content()).includes('비밀 기도'), '기도는 보이지 않음');
  const peek = await C.evaluate(async (uid) => {
    const { db, F } = await (await import('/app/firebase-core.js')).getDbKit();
    try { await F.getDoc(F.doc(db, 'users', uid, 'data', 'rec-1')); return 'read'; } catch (e) { return e.code; }
  }, fUid);
  ok(peek === 'permission-denied', '이끄미가 기도를 직접 읽으려 하면 막힘', peek);

  // ------------------------------------------------------------
  console.log('10. 이끄미의 글과 따르미의 답장');
  await C.click('#write');
  await C.waitForSelector('#letter');
  await C.fill('#letter', '이번 주에는 1과를 읽습니다.\n화요일에 만나요.');
  await shot(C, '09_write.png');
  await C.click('#send');
  await C.waitForSelector('#read-replies', { timeout: 15000 });
  ok((await text(C, '.gr-letter')).includes('화요일에 만나요'), '보낸 글이 모임 화면에 보임');
  const gid = (await hash(C)).split('/')[1];
  const jobs = await fetch('http://127.0.0.1:8080/v1/projects/demo-firststep/databases/(default)/documents/pushJobs', { headers: { Authorization: 'Bearer owner' } }).then(r => r.json());
  ok((jobs.documents || []).length === 1, '휴대폰 알림 부탁이 남음');

  await open(F, '#home');
  await F.evaluate(() => { const m = JSON.parse(localStorage.getItem('firststep-sync')); m.newsCheckedAt = 0; localStorage.setItem('firststep-sync', JSON.stringify(m)); });
  await F.reload();
  ok(await F.waitForSelector('.tabs .dot', { timeout: 15000 }).then(() => true, () => false), '따르미의 모임 탭에 노란 점');
  await F.click('[data-tab="group"]');
  await F.waitForSelector('#reply', { timeout: 15000 });
  ok((await text(F, '.gr-letter')).includes('1과를 읽습니다'), '따르미가 글을 읽음');
  ok(!!await until(async () => !(await F.$('.tabs .dot')), 4000), '읽으면 노란 점이 사라짐');
  await F.fill('#reply', '저도 그날 갈게요. 요즘 조금 힘듭니다.');
  await F.click('#send-reply');
  await F.waitForSelector('.msg', { timeout: 15000 });
  await shot(F, '10_member_group.png');

  await open(A, '#group');
  await A.waitForSelector('#reply', { timeout: 15000 });
  ok(!(await A.content()).includes('조금 힘듭니다'), '다른 따르미(은혜)에게는 루디아의 답장이 보이지 않음');

  await C.evaluate(() => { const m = JSON.parse(localStorage.getItem('firststep-sync')); m.newsCheckedAt = 0; localStorage.setItem('firststep-sync', JSON.stringify(m)); });
  await open(C, '#home');
  await C.reload();
  ok(await C.waitForSelector('.tabs .dot', { timeout: 15000 }).then(() => true, () => false), '답장이 오면 이끄미에게도 노란 점');
  await C.click('[data-tab="group"]');
  await C.waitForSelector('#read-replies');
  ok((await text(C, '#read-replies')).includes('답장 1개'), '답장 수가 보임', await text(C, '#read-replies'));
  await C.click('#read-replies');
  await C.waitForSelector('.thread');
  ok((await text(C, '.thread')).includes('조금 힘듭니다'), '이끄미가 답장을 읽음');
  await C.click('.open-answer');
  await C.fill('.reply-row textarea', '제가 저녁에 전화할게요.');
  await C.click('.reply-row .btn');
  ok(!!await until(async () => (await C.$$('.msg.is-leader')).length === 1), '이끄미가 그 사람에게만 대답함');
  await shot(C, '11_leader_letter.png');
  await F.reload();
  ok(!!await until(async () => (await F.content()).includes('제가 저녁에 전화할게요')), '루디아에게 대답이 보임');
  await A.reload();
  await A.waitForSelector('#reply');
  ok(!(await A.content()).includes('전화할게요'), '은혜에게는 대답도 보이지 않음');
  await F.click('.msg-del');
  await F.click('#ask-ok');
  ok(!!await until(async () => !(await F.content()).includes('조금 힘듭니다')), '자기 답장을 지울 수 있음');

  // ------------------------------------------------------------
  console.log('11. 날짜에 맞춰 하루에 한 칸씩');
  const step = async (seed) => { const p = await device('날짜', { 'firststep:onboardingDone': 'true', 'firststep-calendar-steps': '1', ...seed }); await open(p, '#home'); await p.waitForSelector('.home-place'); const t = await text(p, '.home-place'); await p.close(); return t; };
  ok((await step({ 'firststep:currentLesson': '1', 'firststep:currentDay': '1', 'firststep:lastAdvanceDate': yesterday, 'firststep:dayDone:1:1:evening': 'done' })).includes('1과 둘째 날'), '어제 다 마쳤으면 오늘은 바로 다음 날 (건너뛰지 않음)');
  ok((await step({ 'firststep:currentLesson': '4', 'firststep:currentDay': '1', 'firststep:weekPace': 'two', 'firststep:lastAdvanceDate': yesterday })).includes('4과 셋째 날'), '한 주에 두 과: 4과도 첫째 날 다음은 셋째 날');
  ok((await step({ 'firststep:currentLesson': '5', 'firststep:currentDay': '1', 'firststep:weekPace': 'two', 'firststep:lastAdvanceDate': yesterday })).includes('5과 둘째 날'), '5과는 빠르게 걸어도 여섯 날을 다 함');
  ok((await step({ 'firststep:currentLesson': '8', 'firststep:currentDay': '3', 'firststep:weekPace': 'three', 'firststep:lastAdvanceDate': yesterday })).includes('9과 첫째 날'), '한 주에 세 과: 두 날 뒤 다음 과');
  const G = await device('G', { 'firststep:onboardingDone': 'true', 'firststep:currentLesson': '1', 'firststep:currentDay': '3', 'firststep:lastAdvanceDate': today, 'firststep:dayDone:1:2:evening': 'done', [`firststep:session:${today}:evening`]: 'done' });
  await open(G, '#home');
  await G.waitForSelector('.home-place');
  ok((await text(G, '.home-place')).includes('1과 둘째 날'), '예전 앱에서 이미 넘어가 있던 사람은 한 칸 되돌림');
  ok(!!await until(async () => (await G.$('.sheet')) && (await text(G, '.sheet')).includes('새로워졌습니다'), 5000), '쓰던 분들께 새로워졌다고 한 번 알림');
  await G.click('.sheet [data-close]');
  await G.reload();
  await G.waitForSelector('.home-place');
  await sleep(600);
  ok(!(await G.$('.sheet')), '다음부터는 알리지 않음');

  console.log('12. 저녁 요한복음 — 읽은 데를 기억함');
  await G.evaluate(() => { localStorage.setItem('firststep:currentLesson', '4'); localStorage.setItem('firststep:currentDay', '1'); });
  await open(G, '#read/evening/4/1');
  await G.waitForSelector('#john .v');
  ok((await text(G, '.verses-ref')).includes('1장 1절에서 8절'), '처음은 1장 1절부터 여덟 절');
  await G.click('[data-size-min="5"]');
  ok(!!await until(async () => (await text(G, '.verses-ref')).includes('16절')), '5분을 고르면 열여섯 절');
  await G.click('#btn-next');
  await G.waitForSelector('#look');
  await open(G, '#read/evening/4/1');
  await G.waitForSelector('#read-more');
  ok((await text(G, '.verses-ref')).includes('1절에서 16절'), '그날 다시 열면 읽은 데가 그대로');
  await open(G, '#read/evening/4/2');
  await G.waitForSelector('#john .v');
  ok((await text(G, '.verses-ref')).includes('17절에서'), '다음 날은 그다음 절부터', await text(G, '.verses-ref'));

  console.log('13. 사용법 — 어디서나 열리고, 닫으면 쓰던 화면 그대로');
  await open(G, '#read/morning/4/1/look');
  await G.fill('#look', '적다가 사용법을 열었다');
  await G.click('[data-help]');
  await G.waitForSelector('.helpv.is-over');
  ok((await G.$$('.tile')).length >= 12, '그림으로 고르는 차례');
  await G.click('[data-topic="group"]');
  ok((await text(G, '.helpv')).includes('나만 봅니다'), '누가 무엇을 보는지 그림으로');
  await G.goBack();
  ok(!!await until(async () => !(await G.$('.helpv'))), '뒤로 가기로 닫힘');
  ok((await G.inputValue('#look')) === '적다가 사용법을 열었다', '적던 글이 그대로 있음');

  console.log('14. 책으로 받기 — 적은 글이 빠짐없이');
  const book = await B.evaluate(async () => (await import('/app/export-book.js')).buildBook());
  ok(['내 발의 등불', '마음이 무겁다', '주님, 오늘 제 한 걸음에', '오늘 하루 함께해', '하늘에 계신 우리 아버지', 'B에서 적은 기도', '오프라인에서 적음'].every(t => book.includes(t)) || !!await until(async () => {
    await B.reload(); await sleep(1500);
    const x = await B.evaluate(async () => (await import('/app/export-book.js')).buildBook());
    return ['내 발의 등불', '마음이 무겁다', '주님, 오늘 제 한 걸음에', '오늘 하루 함께해', '하늘에 계신 우리 아버지', 'B에서 적은 기도', '오프라인에서 적음'].every(t => x.includes(t));
  }, 12000), '담은 말씀, 답, 기도, 주기도가 모두 들어감');

  console.log('15. 인터넷 없이 열기');
  const O = await device('O', { 'firststep:onboardingDone': 'true', 'firststep:lastAdvanceDate': today }, true);
  await open(O, '#home');
  await O.evaluate(async () => { await navigator.serviceWorker.ready; });
  ok(!!await until(async () => O.evaluate(async () => { const k = (await caches.keys()).find(x => /^firststep-v/.test(x)); return k && (await (await caches.open(k)).keys()).length > 40; }), 30000), '앱과 말씀을 미리 받아 둠');
  await O.reload();
  await O.waitForSelector('.home');
  await O.ctx.setOffline(true);
  await O.reload().catch(() => {});
  ok(await O.waitForSelector('.home', { timeout: 15000 }).then(() => true, () => false), '인터넷 없이도 앱이 열림');
  await O.evaluate(() => { location.hash = '#read/evening/9/4'; });
  ok(await O.waitForSelector('#john .v', { timeout: 10000 }).then(() => true, () => false), '열어 본 적 없는 날도 읽을 수 있음');
  await O.ctx.setOffline(false);

  // ------------------------------------------------------------
  console.log('16. 내보내기, 로그아웃, 계정 삭제');
  await F.waitForSelector('#reply');
  await F.fill('#reply', '지워질 답장');
  await F.click('#send-reply');
  await until(async () => (await F.content()).includes('지워질 답장'));
  await open(F, '#account');
  await F.waitForSelector('#acct-delete', { timeout: 15000 });
  await F.click('#acct-delete');
  await F.fill('#del-pw', 'follow12');
  await F.click('#sheet-ok');
  ok(!!await until(async () => !!(await F.$('#acct-form')), 20000), '계정을 지우면 로그인 화면으로');
  ok(await remote(`users/${fUid}`) === null && await remote(`users/${fUid}/data/rec-1`) === null, '계정의 글이 모두 지워짐');
  ok(await remote(`groups/${gid}/members/${fUid}`) === null, '모임에서도 빠짐');
  const posts = await fetch(`http://127.0.0.1:8080/v1/projects/demo-firststep/databases/(default)/documents/groups/${gid}/posts`, { headers: { Authorization: 'Bearer owner' } }).then(r => r.json());
  const pid = posts.documents[0].name.split('/').pop();
  const reps = await fetch(`http://127.0.0.1:8080/v1/projects/demo-firststep/databases/(default)/documents/groups/${gid}/posts/${pid}/replies`, { headers: { Authorization: 'Bearer owner' } }).then(r => r.json());
  ok(!JSON.stringify(reps).includes('지워질 답장'), '쓴 답장도 지워짐');
  ok((await ls(F, 'firststep:prayer:1:1:morning')) === '루디아의 비밀 기도', '휴대폰의 글은 그대로 남음');

  await open(C, '#group');
  await C.waitForSelector('.mem');
  await C.click('summary:has-text("모임 관리")');
  await C.click('.grp-remove');
  await C.click('#ask-ok');
  ok(!!await until(async () => await remote(`groups/${gid}/members/${aUid}`) === null), '이끄미가 내보냄');
  await open(A, '#group');
  await A.reload();
  ok(await A.waitForSelector('[data-new="join"]', { timeout: 15000 }).then(() => true, () => false), '내보낸 사람은 다시 처음 화면');

  await open(B, '#account');
  await B.waitForSelector('#acct-logout', { timeout: 15000 });
  await B.click('#acct-logout');
  await B.click('#ask-ok');
  ok(!!await until(async () => !!(await B.$('#acct-form'))), '로그아웃');
  ok((await ls(B, 'firststep:prayer:4:1:morning')) !== null && (await ls(B, 'firststep-sync')) === null, '로그아웃해도 휴대폰의 글은 남음');

  console.log('17. 로그인 없이 시작');
  const H = await device('H');
  await open(H, '');
  await H.click('#btn-start');
  ok(await atHash(H, '#times'), '바로 만날 시간으로');
  await H.click('#btn-start');
  ok(await atHash(H, '#home'), '오늘 화면까지 두 번에');
  await H.waitForSelector('#first-help');
  await H.click('#first-help');
  ok(await H.waitForSelector('.helpv.is-over').then(() => true, () => false), '첫날에는 사용법으로 가는 길이 보임');
} catch (e) {
  fail++;
  console.log('  ✗ 시험 중단:', e && e.stack || e);
}

await browser.close();
server.close();
console.log(`\n여러 기기 시험: 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
