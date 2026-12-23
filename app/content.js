/**
 * 내용 불러오기
 *
 * data/lessons.json — 과 제목, 날마다 읽을 성경 본문
 * data/guides.json  — 해설, 질문, 기도 예문 ("과-날"로 찾음, 예: "4-1")
 * data/john{장}.json — 저녁에 이어 읽는 요한복음
 */

let lessonsPromise = null;
let guidesPromise = null;

async function getJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error('내용을 불러오지 못했습니다: ' + path);
  return res.json();
}

export function loadContent() {
  if (!lessonsPromise) {
    lessonsPromise = getJson('data/lessons.json');
    lessonsPromise.catch(() => { lessonsPromise = null; });
  }
  return lessonsPromise;
}

function loadGuides() {
  if (!guidesPromise) {
    guidesPromise = getJson('data/guides.json');
    guidesPromise.catch(() => { guidesPromise = null; });
  }
  return guidesPromise;
}

export async function getAllLessons() {
  return (await loadContent()).lessons;
}

export async function getLesson(lessonId) {
  return (await getAllLessons()).find(l => l.id === lessonId);
}

export async function getDay(lessonId, dayIndex) {
  const lesson = await getLesson(lessonId);
  return lesson ? lesson.days.find(d => d.dayIndex === dayIndex) || null : null;
}

export async function getGuide(lessonId, dayIndex) {
  return (await loadGuides())[`${lessonId}-${dayIndex}`] || {};
}

const johnCache = {};
export function getJohn(chapter) {
  if (!johnCache[chapter]) {
    johnCache[chapter] = getJson(`data/john${chapter}.json`);
    johnCache[chapter].catch(() => { delete johnCache[chapter]; });
  }
  return johnCache[chapter];
}
export const JOHN_LAST = 21;

// ==========================================================================
// 날 이름과 성경 구절
// ==========================================================================
const DAY_NAMES = ['첫째 날', '둘째 날', '셋째 날', '넷째 날', '다섯째 날', '여섯째 날'];
export function dayName(dayIndex) {
  return DAY_NAMES[dayIndex - 1] || `${dayIndex}일째`;
}
export function placeName(lessonId, dayIndex) {
  return `${lessonId}과 ${dayName(dayIndex)}`;
}

// "요한복음 4:25-30, 39-42" → { book, chapter, numbers: [25..30, 39..42] }
function parseRef(ref, count) {
  const psalm = /^(.+?) (\d+)편$/.exec(ref);
  if (psalm) return { book: psalm[1], chapter: +psalm[2], numbers: Array.from({ length: count }, (_, i) => i + 1), whole: true };
  const m = /^(.+?) (\d+):(.+)$/.exec(ref);
  if (!m) return { book: ref, chapter: 0, numbers: Array.from({ length: count }, (_, i) => i + 1) };
  const numbers = [];
  m[3].split(',').forEach(part => {
    const [a, b] = part.trim().split('-').map(Number);
    for (let n = a; n <= (b || a); n++) numbers.push(n);
  });
  return { book: m[1], chapter: +m[2], numbers };
}

/** 아침 본문을 절마다 나눠 줌: [{ n, text }]. 1~3과는 한두 절이 한 덩어리라 함께 담김 (parts에 절마다). */
export function morningVerses(day, translation) {
  if (day.verses) {
    const r = parseRef(day.verseRef, 1);
    const parts = [].concat(day.verses[translation]).map((text, i) => ({ n: r.numbers[i], text }));
    return [{ n: r.numbers[0], text: parts.map(p => p.text).join(' '), single: true, parts }];
  }
  const list = day.passage[translation];
  const r = parseRef(day.verseRef, list.length);
  return list.map((text, i) => ({ n: r.numbers[i] || i + 1, text }));
}

/** 1~3과 낮에 읽는 단락을 절마다: [{ n, text, morning }]. morning은 아침에 읽은 절인지. 4과부터는 null. */
export function noonVerses(day, translation) {
  const m = day.midday;
  if (!m.passage) return null;
  const r = parseRef(m.passageRef, m.passage[translation].length);
  const am = parseRef(day.verseRef, 1);
  const same = am.book === r.book && am.chapter === r.chapter;
  return m.passage[translation].map((text, i) => ({ n: r.numbers[i], text, morning: same && am.numbers.includes(r.numbers[i]) }));
}

/** 담은 절 — { ref, n, text } 또는 null */
export function keptVerse(day, n, translation) {
  if (n === null || n === undefined) return null;
  const v = morningVerses(day, translation).find(x => x.n === n);
  if (!v) return null;
  if (v.single) return { ref: day.verseRef, n, text: v.text, single: true };
  const r = parseRef(day.verseRef, 1);
  return { ref: r.whole ? `${r.book} ${r.chapter}편 ${n}절` : `${r.book} ${r.chapter}:${n}`, n, text: v.text };
}

const BOOKS = { 시: '시편', 신: '신명기', 마: '마태복음', 막: '마가복음', 약: '야고보서', 히: '히브리서', 롬: '로마서', 사: '이사야', 요: '요한복음', 행: '사도행전', 엡: '에베소서', 갈: '갈라디아서', 빌: '빌립보서', 골: '골로새서', 잠: '잠언', 미: '미가', 벧전: '베드로전서', 창: '창세기', 고전: '고린도전서', 계: '요한계시록' };

/** 그날의 중심 구절 — 담은 절이 없을 때 낮에 보여 줌 */
export function keyVerse(day, translation) {
  if (day.midday.keyVerse) {
    const [short, rest] = day.midday.keyVerseRef.split(' ');
    return { ref: `${BOOKS[short] || short} ${rest}`, text: day.midday.keyVerse[translation] };
  }
  return { ref: day.verseRef, text: [].concat(day.verses[translation]).join(' ') };
}

/** 첫 화면에 크게 보여 줄 한 구절 — 아침 본문 안에서 고름 */
export function headlineVerse(day, translation) {
  if (day.verses) return { ref: day.verseRef, text: [].concat(day.verses[translation]).join(' ') };
  const [, rest] = (day.midday.keyVerseRef || '').split(' ');
  const [ch, n] = (rest || '').split(':').map(Number);
  const r = parseRef(day.verseRef, day.passage[translation].length);
  const i = r.numbers.indexOf(n);
  // 6과처럼 중심 구절이 주기도에 있으면 아침 본문의 첫 절을 보여 줌
  const inside = i >= 0 && r.chapter === ch && keyVerse(day, translation).ref.startsWith(r.book);
  return { ref: day.verseRef, text: day.passage[translation][inside ? i : 0] };
}

/** "시편 119:105-112" → "시편 119편 105절에서 112절" */
export function spokenRef(ref) {
  const m = /^(.+?) (\d+):(.+)$/.exec(ref);
  if (!m) return ref;
  const unit = m[1] === '시편' ? '편' : '장';
  const parts = m[3].split(',').map(p => p.trim().split('-').join('절에서 ') + '절');
  return `${m[1]} ${m[2]}${unit} ${parts.join(', ')}`;
}

// ==========================================================================
// 속도 — 한 주에 몇 과를 걷는지
// ==========================================================================
/**
 * 속도에 따라 한 과에서 읽을 날
 *
 * one  : 여섯 날 모두
 * two  : 중심이 되는 날 (첫째·셋째·다섯째 날)
 * three: 그 가운데 앞의 두 날
 * 5과와 6과는 주기도를 한 대목씩 배우므로 빠르게 걸어도 여섯 날을 다 함
 * (lessons.json에 priority가 없는 과는 모두 읽음)
 */
export function getActiveDayIndices(lesson, weekPace) {
  if (!lesson || !lesson.days) return [];
  const all = lesson.days.map(d => d.dayIndex).sort((a, b) => a - b);
  if (weekPace !== 'two' && weekPace !== 'three') return all;
  const core = lesson.days.filter(d => d.priority === 'core').map(d => d.dayIndex).sort((a, b) => a - b);
  if (!core.length) return all;
  return weekPace === 'three' ? core.slice(0, 2) : core;
}

/** 다음에 읽을 날. 마지막 날이면 null. */
export async function getNextActiveDay(lessonId, dayIndex, weekPace) {
  const lessons = await getAllLessons();
  const lesson = lessons.find(l => l.id === lessonId);
  const later = getActiveDayIndices(lesson, weekPace).find(d => d > dayIndex);
  if (later) return { lessonId, dayIndex: later };
  const next = lessons.find(l => l.id === lessonId + 1);
  return next ? { lessonId: next.id, dayIndex: getActiveDayIndices(next, weekPace)[0] } : null;
}

export async function getPreviousActiveDay(lessonId, dayIndex, weekPace) {
  const lessons = await getAllLessons();
  const lesson = lessons.find(l => l.id === lessonId);
  const before = getActiveDayIndices(lesson, weekPace).filter(d => d < dayIndex).pop();
  if (before) return { lessonId, dayIndex: before };
  const prev = lessons.find(l => l.id === lessonId - 1);
  return prev ? { lessonId: prev.id, dayIndex: getActiveDayIndices(prev, weekPace).pop() } : null;
}
