/**
 * 오늘 (#home) · 다른 날 (#home/과/날)
 *
 * 시간에 맞춰 아침·낮·저녁 하늘이 열리고, 위쪽 이름을 누르면 다른 때도 볼 수 있음.
 */

import Storage from '../storage.js';
import { el, esc, icon, setTheme, bindHelp, helpButton, ask, toast } from '../ui.js';
import { tabs, bindTabs } from '../tabs.js';
import { getDay, getLesson, getActiveDayIndices, placeName, keptVerse, keyVerse, headlineVerse, spokenRef } from '../content.js';
import { getCurrentSessionType, getSessionLabel, getTodayISO } from '../time.js';
import { isToday } from '../session-complete.js';

const ORDER = ['morning', 'midday', 'evening'];

export default async function renderHome({ navigateTo, replaceTo, params }) {
  const other = params.length >= 2;
  const lessonId = other ? +params[0] : Storage.getCurrentLesson();
  const dayIndex = other ? +params[1] : Storage.getCurrentDay();
  if (other && isToday(lessonId, dayIndex)) { replaceTo('#home'); return null; }

  const [day, lesson] = await Promise.all([getDay(lessonId, dayIndex), getLesson(lessonId)]);
  if (!day) { replaceTo('#journey'); return null; }
  const today = getTodayISO();
  const tr = Storage.getTranslation();
  const finished = !other && lessonId === 10 && dayIndex === getActiveDayIndices(lesson, Storage.getWeekPace()).pop()
    && Storage.isDaySessionDone(lessonId, dayIndex, 'evening') && !Storage.isSessionDone(today, 'evening');

  const done = (t) => Storage.isDaySessionDone(lessonId, dayIndex, t);
  const now = getCurrentSessionType();
  let time = other ? (ORDER.find(t => !done(t)) || 'morning') : now;

  const kept = keptVerse(day, Storage.getKeep(lessonId, dayIndex), tr);
  const head = headlineVerse(day, tr);
  const noonVerse = kept || keyVerse(day, tr);
  const hasPassage = !!day.midday.passageText;
  const john = lessonId >= 4;

  const LOOK = {
    morning: {
      big: head.text, sub: spokenRef(head.ref),
      cta: done('morning') ? '아침 말씀 다시 보기' : '아침 말씀 읽기',
    },
    midday: {
      big: noonVerse.text,
      sub: kept ? '아침에 담아 두신 말씀이에요.\n소리 내어 두어 번 읽어 보세요.' : `${spokenRef(noonVerse.ref)}\n소리 내어 두어 번 읽어 보세요.`,
      cta: done('midday') ? '낮 말씀 다시 보기' : (hasPassage ? '낮 말씀 읽기' : '낮 말씀 보고 머물기'),
    },
    evening: {
      big: '오늘 하루,\n어떻게 보내셨어요?',
      sub: john ? '요한복음을 이어 읽고\n하루를 돌아봅니다.' : '아침 말씀을 떠올리며\n하루를 돌아봅니다.',
      cta: done('evening') ? '저녁 말씀 다시 보기' : (john ? '저녁 말씀 읽기' : '하루 돌아보기'),
    },
  };

  const first = !other && lessonId === 1 && dayIndex === 1 && !done('morning');
  const s = el(`<div class="home" data-t="${time}">
    <div class="sun" aria-hidden="true"></div>
    <header class="home-top ${other ? 'has-back' : ''}">
      <p class="home-place">${other ? `<button class="ib" id="go-journey" aria-label="여정으로">${icon('back')}</button>` : ''}${placeName(lessonId, dayIndex)}</p>
      <div class="home-top-r">${helpButton('day')}<button class="ib" id="go-settings" aria-label="설정">${icon('settings')}</button></div>
    </header>
    <main class="home-main">
      ${finished ? '' : `${dayIndex === 1 || other ? `<p class="home-lesson">${esc(lesson.title)}</p>` : ''}`}
      <h1 class="home-verse"></h1>
      <p class="home-sub"></p>
      ${first ? '<button class="btn-text home-first" id="first-help">처음이세요? 1분 사용법 보기</button>' : ''}
      ${other ? '<button class="btn-text home-first" id="move-here">오늘 순서를 이날로 옮기기</button>' : ''}
    </main>
    <section class="home-ground">
      <div class="home-times" role="group" aria-label="아침, 낮, 저녁">
        ${ORDER.map(t => `<button data-t="${t}">${done(t) ? `<span role="img" aria-label="마침" style="display:flex">${icon('check', 17)}</span>` : ''}${getSessionLabel(t)}</button>`).join('')}
      </div>
      <button class="btn" id="btn-start-main"></button>
      ${tabs(other ? 'path' : 'today', false)}
    </section>
  </div>`);

  const verse = s.querySelector('.home-verse'), sub = s.querySelector('.home-sub'), cta = s.querySelector('#btn-start-main');
  const main = s.querySelector('.home-main');

  function paint() {
    s.dataset.t = time;
    setTheme(time);
    const L = finished
      ? { big: '열 과를\n모두 걸으셨습니다', sub: '적어 두신 글을 책으로 받아 보세요.\n지나온 날은 여정에서 다시 읽으실 수 있습니다.', cta: '적은 글 보기' }
      : LOOK[time];
    verse.innerHTML = esc(L.big).replace(/\n/g, '<br>');
    sub.innerHTML = esc(L.sub).replace(/\n/g, '<br>');
    cta.textContent = L.cta;
    s.querySelectorAll('.home-times [data-t]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === time)));
    fit();
  }
  // 긴 구절은 글자를 조금 줄이고, 그래도 넘치면 위 여백을 줄임 (그래도 넘치면 그 안에서 밀어 읽음)
  function fit() {
    if (!s.isConnected) return;
    const over = () => main.scrollHeight > main.clientHeight + 1;
    const shrink = (min) => { let px = 31; do { verse.style.fontSize = px + 'px'; px -= 1; } while (px >= min && over()); };
    s.classList.remove('is-tight');
    shrink(23);
    if (over()) { s.classList.add('is-tight'); shrink(17); }
  }
  s.afterMount = () => { fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); };
  window.addEventListener('resize', fit);
  window.registerScreenCleanup(() => window.removeEventListener('resize', fit));

  s.querySelectorAll('.home-times [data-t]').forEach(b => b.addEventListener('click', () => { time = b.dataset.t; paint(); }));
  cta.addEventListener('click', () => navigateTo(finished ? '#record' : `#read/${time}/${lessonId}/${dayIndex}`));
  s.querySelector('#go-settings').addEventListener('click', () => navigateTo('#settings'));
  if (other) {
    s.querySelector('#go-journey').addEventListener('click', () => navigateTo('#journey'));
    s.querySelector('#move-here').addEventListener('click', async () => {
      const yes = await ask({ title: `오늘 순서를 ${placeName(lessonId, dayIndex)}로 옮길까요?`, text: '내일은 그다음 날 말씀이 나옵니다.\n적어 두신 글은 그대로 남습니다.', ok: '옮기기' });
      if (!yes) return;
      Storage.setCurrentLesson(lessonId);
      Storage.setCurrentDay(dayIndex);
      Storage.setLastAdvanceDate(getTodayISO());
      toast('오늘 순서를 옮겼습니다');
      navigateTo('#home');
    });
  }
  const fh = s.querySelector('#first-help');
  if (fh) fh.addEventListener('click', async () => (await import('../help.js')).openHelp('day'));
  bindTabs(s, navigateTo);
  bindHelp(s);
  paint();

  // 켜 둔 채로 시간이 지나면 하늘과 날짜를 맞춤
  if (!other) {
    const check = async () => {
      if (document.visibilityState !== 'visible' || document.querySelector('.sheet, .helpv')) return;
      if (getTodayISO() !== today) {
        try { await (await import('../catch-up.js')).catchUpMissedDays(); } catch (e) { /* 다음에 */ }
        navigateTo('#home');
      } else if (getCurrentSessionType() !== now) navigateTo('#home');
    };
    const timer = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.registerScreenCleanup(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    });
  }
  return s;
}
