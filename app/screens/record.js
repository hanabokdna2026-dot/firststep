/** 기록 — 담은 말씀, 질문에 적은 글, 기도 */
import Storage from '../storage.js';
import { el, esc, br, setTheme, helpButton, bindHelp } from '../ui.js';
import { tabs, bindTabs } from '../tabs.js';
import { getDay, getGuide, keptVerse, placeName } from '../content.js';
import { getSessionLabel } from '../time.js';
import { isToday } from '../session-complete.js';

const LATE = { evening: 0, midday: 1, morning: 2 };

export default async function renderRecord({ navigateTo }) {
  setTheme('paper');
  const tr = Storage.getTranslation();
  const notes = Storage.getAllNotes().sort((a, b) => b.lessonId - a.lessonId || b.dayIndex - a.dayIndex || LATE[a.sessionType] - LATE[b.sessionType]);
  const items = await Promise.all(notes.map(async n => {
    const [day, guide] = await Promise.all([getDay(n.lessonId, n.dayIndex), getGuide(n.lessonId, n.dayIndex)]);
    const kept = day && keptVerse(day, n.keep, tr);
    const when = isToday(n.lessonId, n.dayIndex) ? `오늘 ${getSessionLabel(n.sessionType)}` : `${placeName(n.lessonId, n.dayIndex)} ${getSessionLabel(n.sessionType)}`;
    const q = n.sessionType === 'evening' ? guide.night : guide.ask;
    const step = n.prayer || n.lords ? 'pray' : (n.answer ? 'look' : 'read');
    return `<article class="note">
      <div class="note-head"><p class="note-when">${when}</p><button class="note-fix" data-go="#read/${n.sessionType}/${n.lessonId}/${n.dayIndex}/${step}" aria-label="${when}에 적은 글 고치기">고치기</button></div>
      ${kept ? `<p class="note-keep"><span class="hl">${esc(kept.text)}</span><small>${esc(kept.ref)}</small></p>` : ''}
      ${n.answer ? `${q ? `<p class="note-q">${br(q)}</p>` : ''}<p class="note-a">${esc(n.answer)}</p>` : ''}
      ${n.lords ? `<p class="note-q">${esc((guide.lords && guide.lords.part) || '주기도')}</p><p class="note-pray" style="margin-top:4px">${esc(n.lords)}</p>` : ''}
      ${n.prayer ? `<p class="note-pray">${esc(n.prayer)}</p>` : ''}
    </article>`;
  }));

  const s = el(`<div>
    <main class="page">
      <div class="page-head"><h1 class="h1">담은 말씀과 기도</h1>${helpButton('record')}</div>
      ${items.length ? `<button class="btn-text" id="btn-export-book">책으로 받기</button><div>${items.join('')}</div>` : `
        <div class="empty"><p class="h2">아직 적은 글이 없습니다</p>
        <p class="sub">말씀을 읽다가 마음에 남는 절을 누르거나, 기도를 한 줄 적으면 여기에 모입니다.</p>
        <button class="btn btn-small" id="go-today" style="margin-top:22px">오늘 말씀 읽기</button></div>`}
    </main>
    ${tabs('note')}
  </div>`);
  const ex = s.querySelector('#btn-export-book');
  if (ex) ex.addEventListener('click', async () => (await import('../export-book.js')).openExportBook());
  const go = s.querySelector('#go-today');
  if (go) go.addEventListener('click', () => navigateTo('#home'));
  s.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => navigateTo(b.dataset.go)));
  bindTabs(s, navigateTo);
  bindHelp(s);
  return s;
}
