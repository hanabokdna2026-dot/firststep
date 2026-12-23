/**
 * 책으로 받기 — 첫날부터 적은 글을 한 권으로 묶어 새 창에 엶
 *
 * 담은 말씀, 질문에 적은 글, 주기도로 드린 기도, 기도를 빠짐없이 넣음.
 * 새 창에서 인쇄하거나 PDF로 저장함.
 */
import Storage from './storage.js';
import { esc } from './ui.js';
import { getAllLessons, getGuide, keptVerse, dayName } from './content.js';
import { formatKoreanDate, getSessionLabel } from './time.js';

const ORDER = { morning: 0, midday: 1, evening: 2 };

export async function buildBook() {
  const name = Storage.getUserName();
  const tr = Storage.getTranslation();
  const lessons = await getAllLessons();
  const notes = Storage.getAllNotes().sort((a, b) => a.lessonId - b.lessonId || a.dayIndex - b.dayIndex || ORDER[a.sessionType] - ORDER[b.sessionType]);

  const parts = [];
  let lastLesson = null, lastDay = null;
  for (const n of notes) {
    const lesson = lessons.find(l => l.id === n.lessonId);
    const day = lesson && lesson.days.find(d => d.dayIndex === n.dayIndex);
    const guide = await getGuide(n.lessonId, n.dayIndex);
    if (n.lessonId !== lastLesson) {
      if (lastDay !== null) parts.push('</article>');
      if (lastLesson !== null) parts.push('</section>');
      parts.push(`<section class="lesson"><h2><span>${n.lessonId}과</span>${esc(lesson ? lesson.title : '')}</h2>`);
      lastLesson = n.lessonId;
      lastDay = null;
    }
    if (n.dayIndex !== lastDay) {
      if (lastDay !== null) parts.push('</article>');
      parts.push(`<article><h3>${dayName(n.dayIndex)}<small>${esc(day ? day.verseRef : '')}</small></h3>`);
      lastDay = n.dayIndex;
    }
    const kept = day ? keptVerse(day, n.keep, tr) : null;
    const q = n.sessionType === 'evening' ? guide.night : guide.ask;
    parts.push(`<div class="time"><h4>${getSessionLabel(n.sessionType)}</h4><div>
      ${kept ? `<p class="keep"><span>${esc(kept.text)}</span><small>${esc(kept.ref)}</small></p>` : ''}
      ${n.answer ? `${q ? `<p class="q">${esc(q)}</p>` : ''}<p class="w">${esc(n.answer)}</p>` : ''}
      ${n.lords ? `<p class="q">주기도: ${esc((guide.lords && guide.lords.part) || '')}</p><p class="w">${esc(n.lords)}</p>` : ''}
      ${n.prayer ? `<p class="w pray">${esc(n.prayer)}</p>` : ''}
    </div></div>`);
  }
  if (lastDay !== null) parts.push('</article>');
  if (lastLesson !== null) parts.push('</section>');

  const font = (f) => new URL(`assets/fonts/${f}`, document.baseURI).href;
  const title = name ? `${name}의 첫걸음` : '나의 첫걸음';
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
@font-face { font-family: 'Firststep Sans'; src: url('${font('FirststepSans.woff2')}') format('woff2'); font-weight: 45 930; }
@font-face { font-family: 'RIDIBatang'; src: url('${font('RIDIBatang.woff2')}') format('woff2'); }
@page { size: A5; margin: 18mm 16mm; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { color: #0F2142; background: #fff; font-family: 'Firststep Sans', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; font-weight: 500; line-height: 1.7; word-break: keep-all; overflow-wrap: break-word; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; z-index: 2; display: flex; gap: 10px; padding: calc(12px + env(safe-area-inset-top)) 20px 12px; background: #fff; border-bottom: 1px solid #DCE4EE; }
.bar button { flex: 1; min-height: 50px; border: 2px solid #0F2142; border-radius: 14px; background: #fff; color: #0F2142; font: inherit; font-weight: 700; font-size: 16px; }
.bar button:last-child { background: #0F2142; color: #fff; }
.cover { position: relative; min-height: 78vh; overflow: hidden; background: radial-gradient(circle 140px at 50% calc(100% + 20px), #FFD54A 99.4%, transparent) #D8E9FA; padding: 72px 32px; }
.cover h1 { font-family: 'RIDIBatang', serif; font-weight: 400; font-size: 38px; line-height: 1.4; letter-spacing: -0.02em; }
.cover p { margin-top: 18px; font-size: 16px; }
main { max-width: 640px; margin: 0 auto; padding: 48px 28px 60px; }
.lesson + .lesson { margin-top: 56px; }
h2 { font-size: 24px; font-weight: 800; line-height: 1.4; padding-bottom: 12px; border-bottom: 2px solid #0F2142; }
h2 span { display: block; font-size: 15px; font-weight: 700; color: #4A5B78; }
article { padding: 26px 0; border-bottom: 1px solid #DCE4EE; }
article:last-child { border-bottom: 0; }
h3 { font-size: 18px; font-weight: 800; }
h3 small { margin-left: 10px; font-size: 14px; font-weight: 500; color: #4A5B78; }
.time { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 10px; margin-top: 14px; }
h4 { font-size: 14px; font-weight: 700; line-height: 30px; color: #4A5B78; }
.keep { font-family: 'RIDIBatang', serif; font-size: 16px; line-height: 30px; }
.keep span { background: #FFE68A; -webkit-box-decoration-break: clone; box-decoration-break: clone; padding: 2px 0; }
.keep small { display: block; font-family: 'Firststep Sans', sans-serif; font-size: 13px; line-height: 1.6; color: #4A5B78; }
.q { margin-top: 8px; font-size: 14px; font-weight: 700; line-height: 1.6; }
.w { font-family: 'RIDIBatang', serif; font-size: 17px; line-height: 1.8; white-space: pre-wrap; }
.keep + .w, .w + .pray { margin-top: 10px; }
.none { padding: 40px 0; }
@media print {
  .bar { display: none; }
  .cover { min-height: 0; height: 170mm; margin-bottom: 0; break-after: page; }
  main { max-width: none; padding: 0; }
  .lesson { break-before: page; }
  .lesson:first-child { break-before: auto; }
  .lesson + .lesson { margin-top: 0; }
  h2, h3, h4, .q { break-after: avoid; }
  .keep, .w { orphans: 2; widows: 2; }
}
</style></head><body>
<div class="bar"><button onclick="if (window.opener || history.length < 2) window.close(); else history.back();">앱으로 돌아가기</button><button onclick="window.print()">인쇄 · PDF 저장</button></div>
<header class="cover"><h1>${esc(title)}</h1><p>${formatKoreanDate()}까지 적은 글</p></header>
<main>${parts.join('') || '<p class="none">아직 적은 글이 없습니다.</p>'}</main>
</body></html>`;
}

export async function openExportBook() {
  const url = URL.createObjectURL(new Blob([await buildBook()], { type: 'text/html;charset=utf-8' }));
  if (!window.open(url, '_blank')) window.location.href = url;   // 새 창이 막혀 있으면 이 창에서
}
