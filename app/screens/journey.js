/** 여정 — 동그라미 하나가 하루. 누르면 아래에 그날 말씀이 나오고, 한 번 더 누르면 열림. */
import Storage from '../storage.js';
import { el, esc, icon, phase, setTheme, helpButton, bindHelp } from '../ui.js';
import { tabs, bindTabs } from '../tabs.js';
import { getAllLessons, getActiveDayIndices, dayName, placeName } from '../content.js';
import { doneCount } from '../session-complete.js';

let picked = null;

export default async function renderJourney({ navigateTo }) {
  setTheme('paper');
  const lessons = await getAllLessons();
  const pace = Storage.getWeekPace();
  const cl = Storage.getCurrentLesson(), cd = Storage.getCurrentDay();
  if (!picked) picked = [cl, cd];
  const active = lessons.map(l => getActiveDayIndices(l, pace));
  const total = active.reduce((n, a) => n + a.length, 0);
  const before = lessons.reduce((n, l, i) => n + (l.id < cl ? active[i].length : l.id === cl ? active[i].filter(d => d <= cd).length : 0), 0);

  const s = el(`<div>
    <main class="page jr">
      <div class="page-head"><h1 class="h1">${total}일 가운데<br>${Math.max(1, before)}일째예요</h1>${helpButton('path')}</div>
      <div class="jr-grid">
        ${lessons.map((l, i) => `<div class="jr-row ${l.id === cl ? 'is-now' : ''}"><span>${l.id}과</span>${l.days.map(d => {
          const n = doneCount(l.id, d.dayIndex);
          const now = l.id === cl && d.dayIndex === cd;
          const off = !active[i].includes(d.dayIndex) && !n && !now;
          return `<button class="jr-day ${off ? 'is-off' : ''}" data-l="${l.id}" data-d="${d.dayIndex}" aria-label="${placeName(l.id, d.dayIndex)}, ${n ? `${n}번 마침` : '아직 읽지 않음'}${now ? ', 오늘' : ''}">${phase(n, 32, now ? 'ph-today' : '')}</button>`;
        }).join('')}</div>`).join('')}
      </div>
      ${pace !== 'one' ? '<p class="tiny" style="margin-top:14px">작은 동그라미는 지금 속도에서 건너뛰는 날입니다. 눌러서 읽으셔도 됩니다.</p>' : ''}
    </main>
    <button class="jr-panel" id="open-day"></button>
    ${tabs('path')}
  </div>`);

  const panel = s.querySelector('#open-day');
  function paint() {
    const [l, d] = picked;
    const lesson = lessons.find(x => x.id === l);
    const day = lesson.days.find(x => x.dayIndex === d);
    const now = l === cl && d === cd;
    panel.innerHTML = `<span><b>${esc(lesson.title)}</b><small>${l}과 ${dayName(d)}${now ? ', 오늘' : ''}</small><small style="margin-top:0">${esc(day.verseRef)}</small></span>${icon('next')}`;
    s.querySelectorAll('.jr-day').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.l === l && +b.dataset.d === d)));
  }
  const open = () => navigateTo(picked[0] === cl && picked[1] === cd ? '#home' : `#home/${picked[0]}/${picked[1]}`);
  s.querySelectorAll('.jr-day').forEach(b => b.addEventListener('click', () => {
    const p = [+b.dataset.l, +b.dataset.d];
    if (p[0] === picked[0] && p[1] === picked[1]) { open(); return; }
    picked = p;
    paint();
  }));
  panel.addEventListener('click', open);
  bindTabs(s, navigateTo);
  bindHelp(s);
  paint();
  return s;
}
