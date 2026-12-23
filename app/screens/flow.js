/**
 * 아침·낮·저녁 말씀 (#read/때/과/날/단계)
 *
 * 아침:        읽기 → 들여다보기 → 머물기 → 기도 → 마침
 * 낮:          읽기 → 머물기 → 기도 → 마침
 * 저녁 1~3과:   돌아보기 → 머물기 → 기도 → 마침
 * 저녁 4~10과:  요한복음 읽기 → 돌아보기 → 머물기 → 기도 → 마침
 *
 * 단계마다 주소가 있어서 휴대폰의 뒤로 가기로 앞 단계에 갈 수 있음.
 * 적는 글은 적는 대로 저장됨.
 */

import Storage from '../storage.js';
import { el, esc, br, setTheme, topRow, bindHelp, helpButton, autoGrow, autoSave, openTypeSheet, translationToggle, toast, phase } from '../ui.js';
import { getDay, getGuide, getJohn, JOHN_LAST, morningVerses, noonVerses, keptVerse, keyVerse, placeName, getNextActiveDay } from '../content.js';
import { completeSession, undoSession, doneCount, isToday } from '../session-complete.js';
import { formatKoreanShortTime, getCurrentSessionType } from '../time.js';
import { getGroupId } from '../sync-meta.js';
import renderStill from './still.js';

const TITLES = { read: '읽기', look: '들여다보기', still: '머물기', pray: '기도' };
const stepsOf = (type, lessonId) => ({
  morning: ['read', 'look', 'still', 'pray'],
  midday: ['read', 'still', 'pray'],
  evening: lessonId >= 4 ? ['read', 'look', 'still', 'pray'] : ['look', 'still', 'pray'],
}[type]);

export default async function renderFlow({ navigateTo, replaceTo, params }) {
  const type = ['morning', 'midday', 'evening'].includes(params[0]) ? params[0] : 'morning';
  const lessonId = +params[1] || Storage.getCurrentLesson();
  const dayIndex = +params[2] || Storage.getCurrentDay();
  const steps = stepsOf(type, lessonId);
  const step = params[3] === 'done' ? 'done' : (steps.includes(params[3]) ? params[3] : steps[0]);
  const [day, guide] = await Promise.all([getDay(lessonId, dayIndex), getGuide(lessonId, dayIndex)]);
  if (!day) { replaceTo('#home'); return null; }

  const base = `#read/${type}/${lessonId}/${dayIndex}`;
  const homeHash = isToday(lessonId, dayIndex) ? '#home' : `#home/${lessonId}/${dayIndex}`;
  const c = {
    type, lessonId, dayIndex, day, guide, steps, step, navigateTo, replaceTo, base, homeHash,
    next: () => navigateTo(`${base}/${steps[steps.indexOf(step) + 1] || 'done'}`),
    close: () => navigateTo(homeHash),
    again: () => navigateTo(window.location.hash),
  };
  if (step === 'done') return renderDone(c);
  if (step === 'still') return renderStill(c);
  if (step === 'pray') return type === 'morning' && guide.lords ? renderLords(c) : renderPray(c);
  if (step === 'look') return type === 'morning' ? renderLook(c) : renderReview(c);
  if (type === 'morning') return renderMorningRead(c);
  if (type === 'midday') return renderNoonRead(c);
  return renderJohn(c);
}

// ------------------------------------------------------------
// 화면 틀
// ------------------------------------------------------------
// 번역을 바꾼 뒤 읽던 절로 돌아가기 — 두 번역은 절의 차례가 같으므로 몇 번째 절인지로 찾음
let place = null;
function markPlace(s) {
  const line = s.querySelector('.flow-top').getBoundingClientRect().bottom;
  const all = [...s.querySelectorAll('.verses .v')];
  const i = window.scrollY < 8 ? -1 : all.findIndex(v => v.getBoundingClientRect().bottom > line + 4);
  if (i < 0) return { i };
  const r = all[i].getBoundingClientRect();
  return { i, gap: r.top - line, part: r.top < line ? (line - r.top) / r.height : null };
}
function backToPlace(s, p) {
  const v = p.i < 0 ? null : s.querySelectorAll('.verses .v')[p.i];
  if (v) {
    const line = s.querySelector('.flow-top').getBoundingClientRect().height;
    const r = v.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top - line - (p.part === null ? p.gap : -p.part * r.height));
  }
  const b = s.querySelector('.tr [aria-pressed="true"]');
  if (b) b.focus({ preventScroll: true });
}

/** verse: 말씀을 읽는 화면 — 맨 위에 번역 단추가 나옴. type: '가'(글자 크기)가 나옴 */
function frame(c, { title, main, cta, note = null, verse = false, type = verse, help = '', line = false, before = '' }) {
  setTheme(c.type === 'evening' ? 'nightpaper' : 'paper');
  const i = c.steps.indexOf(c.step), n = c.steps.length;
  const left = 8 + (84 * i) / (n - 1);
  const s = el(`<div class="flow">
    <header class="flow-top">
      ${topRow({ title: title || TITLES[c.step], middle: verse ? translationToggle() : '', left: 'close', leftLabel: '오늘 화면으로', right: helpButton(help) + (type ? '<button class="ib" id="open-type" aria-label="글자 크기 바꾸기">가</button>' : '') })}
      <div class="steps" role="img" aria-label="${n}단계 가운데 ${i + 1}단계"><i style="left: calc(${left}% - 15px)"></i></div>
    </header>
    <main class="flow-main">${main}</main>
    <footer class="flow-foot ${line ? 'has-line' : ''}">${note !== null ? `<p class="flow-note" aria-live="polite">${esc(note)}</p>` : ''}${before}<button class="btn" id="btn-next">${esc(cta)}</button></footer>
  </div>`);
  s.querySelector('[data-act="close"]').addEventListener('click', c.close);
  bindHelp(s);
  const t = s.querySelector('#open-type');
  if (t) t.addEventListener('click', () => openTypeSheet({ translation: false }));
  s.querySelectorAll('.tr [data-tr]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.tr === Storage.getTranslation()) return;
    Storage.setTranslation(b.dataset.tr);
    s.querySelectorAll('.tr [data-tr]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    place = markPlace(s);
    c.again();
  }));
  s.afterMount = () => { if (place) backToPlace(s, place); place = null; };
  const u = s.querySelector('#undo-done');
  if (u) u.addEventListener('click', () => {
    undoSession(c.type, c.lessonId, c.dayIndex);
    toast('마침 표시를 풀었습니다');
    c.again();
  });
  return s;
}
const doneRow = (c) => (Storage.isDaySessionDone(c.lessonId, c.dayIndex, c.type)
  ? '<div class="done-row"><span>마친 말씀입니다</span><button class="btn-text" id="undo-done">마침 표시 풀기</button></div>' : '');
const verseBtn = (v, on, tap = true) => {
  const inner = (v.parts || [v]).map(p => `<span class="v-n">${p.n}</span><span class="v-t"><span>${esc(p.text)}</span></span>`).join('');
  return tap ? `<button class="v ${v.single ? 'v-single' : ''}" data-v="${v.n}" aria-pressed="${on}">${inner}</button>`
    : `<div class="v ${on ? 'is-kept' : ''}">${inner}</div>`;
};

// ------------------------------------------------------------
// 읽기
// ------------------------------------------------------------
function renderMorningRead(c) {
  const verses = morningVerses(c.day, Storage.getTranslation());
  const single = !!verses[0].single;
  let kept = Storage.getKeep(c.lessonId, c.dayIndex);
  const noteText = () => (kept === null
    ? (single ? '마음에 담고 싶으면 말씀을 눌러 두세요.' : '마음에 남는 절을 눌러 담아 두세요.')
    : (single ? '말씀을 담았어요. 낮에 다시 보여 드릴게요.' : `${kept}절을 담았어요. 낮에 다시 보여 드릴게요.`));
  const s = frame(c, {
    main: `${doneRow(c)}<div class="verses"><h1 class="verses-ref">${esc(c.day.verseRef)}</h1>${verses.map(v => verseBtn(v, v.n === kept)).join('')}</div>`,
    cta: '다 읽었어요', note: noteText(), verse: true, help: 'keep', line: true,
  });
  s.querySelectorAll('.v').forEach(b => b.addEventListener('click', () => {
    const n = +b.dataset.v;
    kept = kept === n ? null : n;
    Storage.setKeep(c.lessonId, c.dayIndex, kept);
    s.querySelectorAll('.v').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === kept)));
    s.querySelector('.flow-note').textContent = noteText();
  }));
  s.querySelector('#btn-next').addEventListener('click', c.next);
  return s;
}

function renderNoonRead(c) {
  const tr = Storage.getTranslation();
  const kept = keptVerse(c.day, Storage.getKeep(c.lessonId, c.dayIndex), tr);
  const v = kept || keyVerse(c.day, tr);
  const list = noonVerses(c.day, tr);
  const verse = `<p class="kept-label">${kept ? '아침에 담은 말씀' : '오늘의 말씀'}</p>
    <p class="kept-text"><span>${esc(v.text)}</span></p><p class="tiny" style="margin-top:6px">${esc(v.ref)}</p>`;
  let main, note = null;
  if (list) {
    // 아침에 담은 말씀이 이 단락 안에 있으면 그 절을 노랗게, 없으면 아래에 따로 보여 줌
    const inside = !!kept && list.some(x => x.morning);
    if (inside) note = '노란 절이 아침에 담은 말씀입니다.';
    main = `${doneRow(c)}<p class="serif">${br(c.guide.noon || '')}</p>
       <div class="verses" style="margin-top:30px"><h1 class="verses-ref">${esc(c.day.midday.passageRef)}</h1>
       ${list.map(x => verseBtn(x, inside && x.morning, false)).join('')}</div>
       ${kept && !inside ? `<section class="kept">${verse}</section>` : ''}`;
  } else {
    main = `${doneRow(c)}<section>${verse}</section><p class="serif" style="margin-top:36px">${br(c.guide.noon || '')}</p>`;
  }
  const s = frame(c, { title: list ? '낮 읽기' : '낮 말씀', main, note, cta: list ? '다 읽었어요' : '머물기', verse: true, help: 'keep', line: true });
  s.querySelector('#btn-next').addEventListener('click', c.next);
  return s;
}

const SIZES = { 3: 8, 5: 16, 7: 24, 10: 36 };
const BOOK = '요한복음';
let moreFor = null;   // '이어서 더 읽기'를 누른 날

async function renderJohn(c) {
  const tr = Storage.getTranslation();
  const key = `${c.lessonId}:${c.dayIndex}`;
  const already = Storage.getReadToday(c.lessonId, c.dayIndex);
  const verseList = async (r) => {
    const data = await getJohn(r.chapter);
    return data.verses.filter(v => v.v >= r.start && v.v <= r.end).map(v => verseBtn({ n: v.v, text: v[tr] }, false, false)).join('');
  };

  // 그날 이미 읽었으면 읽은 데를 그대로 보여 줌
  if (already.length && moreFor !== key) {
    const parts = await Promise.all(already.map(async r => `<h1 class="verses-ref">${BOOK} ${r.chapter}장 ${r.start}절에서 ${r.end}절</h1>${await verseList(r)}`));
    const s = frame(c, {
      title: '저녁 읽기', main: `${doneRow(c)}<div class="verses">${parts.join('<div style="height:20px"></div>')}</div>
        <button class="btn-text" id="read-more" style="margin-left:30px">이어서 더 읽기</button>`,
      cta: '다음', note: '이날 저녁에 읽은 데까지입니다.', verse: true, help: 'evening', line: true,
    });
    s.querySelector('#read-more').addEventListener('click', () => { moreFor = key; c.again(); });
    s.querySelector('#btn-next').addEventListener('click', c.next);
    return s;
  }

  // 지금 읽을 데 — 한 장을 다 읽었으면 다음 장부터
  let chapter = Math.min(Storage.getReadingChapter(BOOK), JOHN_LAST);
  let data = await getJohn(chapter);
  let start = Storage.getReadingProgress(BOOK, chapter) + 1;
  while (start > data.totalVerses && chapter < JOHN_LAST) {
    chapter += 1;
    data = await getJohn(chapter);
    start = Storage.getReadingProgress(BOOK, chapter) + 1;
  }
  if (start > data.totalVerses) {
    const s = frame(c, {
      title: '저녁 읽기',
      main: `<h1 class="h1">요한복음을<br>끝까지 읽으셨습니다</h1>
        <p class="serif" style="margin-top:18px">스물한 장을 다 읽으셨어요. 가지고 계신 성경으로 사도행전을 이어 읽으셔도 좋고, 요한복음을 처음부터 다시 읽으셔도 좋습니다.</p>
        <button class="btn-text" id="read-over" style="margin-top:14px">1장부터 다시 읽기</button>`,
      cta: '하루 돌아보기', help: 'evening',
    });
    s.querySelector('#read-over').addEventListener('click', () => {
      for (let ch = 1; ch <= JOHN_LAST; ch++) Storage.setReadingProgress(BOOK, ch, 0);
      Storage.setReadingChapter(BOOK, 1);
      c.again();
    });
    s.querySelector('#btn-next').addEventListener('click', c.next);
    return s;
  }

  let size = SIZES[Storage.getReadingSize()] ? Storage.getReadingSize() : '3';
  const range = () => {
    let end = Math.min(start + SIZES[size] - 1, data.totalVerses);
    if (data.totalVerses - end <= 2) end = data.totalVerses;   // 두세 절만 남으면 마저 읽음
    return { chapter, start, end };
  };
  const s = frame(c, {
    title: '저녁 읽기', main: `${doneRow(c)}<div class="verses" id="john"></div>`, cta: '여기까지 읽었어요', verse: true, help: 'evening', line: true,
    before: `<div class="amounts" role="group" aria-label="읽을 분량">${Object.keys(SIZES).map(k => `<button data-size-min="${k}">${k}분</button>`).join('')}</div>`,
  });
  const box = s.querySelector('#john');
  async function paint() {
    const r = range();
    box.innerHTML = `<h1 class="verses-ref">${BOOK} ${chapter}장${start > 1 || r.end < data.totalVerses ? ` ${r.start}절에서 ${r.end}절` : ''}</h1>${await verseList(r)}`;
    s.querySelectorAll('[data-size-min]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sizeMin === size)));
  }
  s.querySelectorAll('[data-size-min]').forEach(b => b.addEventListener('click', () => { size = b.dataset.sizeMin; Storage.setReadingSize(size); paint(); }));
  s.querySelector('#btn-next').addEventListener('click', () => {
    const r = range();
    Storage.setReadingProgress(BOOK, chapter, r.end);
    Storage.setReadingChapter(BOOK, r.end >= data.totalVerses && chapter < JOHN_LAST ? chapter + 1 : chapter);
    Storage.addReadToday(c.lessonId, c.dayIndex, r);
    moreFor = null;
    c.next();
  });
  await paint();
  return s;
}

// ------------------------------------------------------------
// 들여다보기 · 돌아보기
// ------------------------------------------------------------
function renderLook(c) {
  const g = c.guide;
  const s = frame(c, {
    main: `${(g.look || []).map(p => `<p class="serif">${br(p)}</p>`).join('')}
      <h1 class="question">${br(g.ask || '')}</h1>
      <label class="field-label" for="look">${g.hint ? br(g.hint) : '생각나는 대로 적어 보세요. 그냥 넘어가도 괜찮습니다.'}</label>
      <textarea class="line-area" id="look" rows="2">${esc(Storage.getAnswer(c.lessonId, c.dayIndex, 'morning'))}</textarea>`,
    cta: '다음', help: 'day',
  });
  const ta = s.querySelector('#look');
  autoGrow(ta);
  const flush = autoSave(ta, v => Storage.setAnswer(c.lessonId, c.dayIndex, 'morning', v));
  s.querySelector('#btn-next').addEventListener('click', () => { flush(); c.next(); });
  return s;
}

function renderReview(c) {
  const tr = Storage.getTranslation();
  const kept = keptVerse(c.day, Storage.getKeep(c.lessonId, c.dayIndex), tr);
  const v = kept || (c.lessonId <= 3 ? keyVerse(c.day, tr) : null);
  // 첫 물음은 크게, 이어지는 말은 보통 글씨로
  const [, q, more] = /^(.*?[?.])(?:\s+(.*))?$/s.exec(c.guide.night || '') || [null, c.guide.night || '', ''];
  const s = frame(c, {
    title: '돌아보기',
    main: `${c.steps[0] === 'look' ? doneRow(c) : ''}
      <h1 class="question is-top">${br(q)}</h1>
      ${more ? `<p class="review-more">${br(more)}</p>` : ''}
      <textarea class="line-area" id="look" rows="3" aria-label="하루 돌아보기" style="margin-top:22px" placeholder="한 줄이어도 됩니다">${esc(Storage.getAnswer(c.lessonId, c.dayIndex, 'evening'))}</textarea>
      ${v ? `<section class="kept"><p class="kept-label">${kept ? '아침에 담은 말씀' : '아침에 읽은 말씀'}</p><p class="kept-text" style="color:var(--moon)">${esc(v.text)}</p><p class="tiny" style="margin-top:6px">${esc(v.ref)}</p></section>` : ''}`,
    cta: '다음', help: 'day', type: !!v,
  });
  const ta = s.querySelector('#look');
  autoGrow(ta);
  const flush = autoSave(ta, x => Storage.setAnswer(c.lessonId, c.dayIndex, 'evening', x));
  s.querySelector('#btn-next').addEventListener('click', () => { flush(); c.next(); });
  return s;
}

// ------------------------------------------------------------
// 기도
// ------------------------------------------------------------
function bindExample(s, ta, text, flush) {
  const open = s.querySelector('#show-example'), box = s.querySelector('.example');
  if (!open) return;
  open.addEventListener('click', () => {
    box.hidden = !box.hidden;
    open.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  s.querySelector('#use-example').addEventListener('click', () => {
    ta.value = ta.value.trim() ? `${ta.value.trim()}\n${text}` : text;
    ta.dispatchEvent(new Event('input'));
    flush();
    box.hidden = true;
    open.setAttribute('aria-expanded', 'false');
    ta.focus();
  });
}
const exampleHtml = (text) => (text ? `
  <button class="btn-text" id="show-example" aria-expanded="false" style="margin-top:14px">어떻게 기도할지 모르겠어요</button>
  <div class="example" hidden><p>${br(text)}</p><button class="btn-text" id="use-example">이 기도로 시작하기</button></div>` : '');

function renderPray(c) {
  const g = c.guide;
  const example = { morning: g.pray, midday: g.noonPray, evening: g.nightPray }[c.type];
  const s = frame(c, {
    main: `<h1 class="h1">${c.type === 'evening' ? '하루를 마치며 드리는 기도' : '하나님께 드리는 기도'}</h1>
      <label class="field-label" for="pray" style="margin-top:10px">${getGroupId() ? '짧아도 좋습니다. 이끄미에게도 보이지 않아요.' : '짧아도 좋습니다. 나만 볼 수 있어요.'}</label>
      <textarea class="open-area" id="pray" rows="4" placeholder="주님,">${esc(Storage.getPrayer(c.lessonId, c.dayIndex, c.type))}</textarea>
      ${exampleHtml(example)}`,
    cta: '저장하고 마치기', help: 'pray',
  });
  const ta = s.querySelector('#pray');
  autoGrow(ta);
  const flush = autoSave(ta, v => Storage.setPrayer(c.lessonId, c.dayIndex, c.type, v));
  bindExample(s, ta, example, flush);
  s.querySelector('#btn-next').addEventListener('click', () => { flush(); finish(c); });
  return s;
}

// 5과와 6과 아침 — 주기도를 한 대목씩
function renderLords(c) {
  const w = c.guide.lords;
  const old = Storage.getPrayer(c.lessonId, c.dayIndex, 'morning');   // 예전 앱에서 따로 적은 기도가 있으면 함께 보여 줌
  const s = frame(c, {
    main: `<h1 class="lords-part">${br(w.part)}</h1>
      <p style="margin-top:14px;line-height:1.7">${br(w.intro)}</p>
      <dl class="words">${w.words.map(x => `<div><dt>${esc(x.key)}</dt><dd>${esc(x.meaning)}</dd></div>`).join('')}</dl>
      <label class="field-label strong" for="lords">내 말로 드리는 기도</label>
      <textarea class="line-area" id="lords" rows="3" placeholder="배운 대목으로 짧게 기도해 보세요">${esc(Storage.getLordsEntry(c.lessonId, c.dayIndex))}</textarea>
      ${exampleHtml(w.pray)}
      ${old ? `<section class="kept"><p class="kept-label">그날 적은 기도</p><p class="note-a">${esc(old)}</p></section>` : ''}`,
    cta: '저장하고 마치기', help: 'pray',
  });
  const ta = s.querySelector('#lords');
  autoGrow(ta);
  const flush = autoSave(ta, v => Storage.setLordsEntry(c.lessonId, c.dayIndex, v));
  bindExample(s, ta, w.pray, flush);
  s.querySelector('#btn-next').addEventListener('click', () => { flush(); finish(c); });
  return s;
}

function finish(c) {
  completeSession(c.type, c.lessonId, c.dayIndex);
  c.navigateTo(`${c.base}/done`);
}

// ------------------------------------------------------------
// 마쳤을 때
// ------------------------------------------------------------
async function renderDone(c) {
  setTheme(c.type);
  const times = Storage.getNotifyTimes();
  const today = isToday(c.lessonId, c.dayIndex);
  const kept = Storage.getKeep(c.lessonId, c.dayIndex);
  const single = !!c.day.verses;
  const now = getCurrentSessionType();
  let title, text;
  if (c.type === 'morning') {
    title = '아침 말씀을 마쳤어요';
    const at = now === 'morning' ? `${formatKoreanShortTime(times.midday)}에` : '낮 말씀에서';
    text = kept === null ? '낮에는 오늘의 말씀을\n한 번 더 읽습니다.' : `담아 두신 ${single ? '말씀은' : `${kept}절은`}\n${at} 다시 보여 드릴게요.`;
  } else if (c.type === 'midday') {
    title = '낮 말씀을 마쳤어요';
    text = now === 'evening' ? '이제 저녁 말씀을 읽고\n하루를 돌아볼 차례입니다.' : `남은 하루도 잘 보내세요.\n${formatKoreanShortTime(times.evening)}에 하루를 돌아봅니다.`;
  } else {
    title = '오늘 하루를 마쳤어요';
    const next = await getNextActiveDay(c.lessonId, c.dayIndex, Storage.getWeekPace());
    text = next ? `내일은 ${placeName(next.lessonId, next.dayIndex)} 말씀을 읽습니다.\n편히 주무세요.` : '열 과를 끝까지 걸으셨습니다.\n적어 두신 글을 책으로 받아 보세요.';
  }
  if (!today) text = `${placeName(c.lessonId, c.dayIndex)}에 마침 표시를 했습니다.\n오늘 순서는 그대로입니다.`;
  const s = el(`<div class="fin" data-t="${c.type}">
    <main class="fin-main">${phase(doneCount(c.lessonId, c.dayIndex), 256)}<h1>${title}</h1><p>${br(text)}</p></main>
    <footer class="fin-foot"><button class="btn" id="btn-home">오늘 화면으로</button><button class="btn-plain" id="btn-journey" style="margin-top:8px">여정 보기</button></footer>
  </div>`);
  s.querySelector('#btn-home').addEventListener('click', () => c.navigateTo('#home'));
  s.querySelector('#btn-journey').addEventListener('click', () => c.navigateTo('#journey'));
  return s;
}
