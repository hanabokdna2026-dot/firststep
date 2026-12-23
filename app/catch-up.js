/**
 * 날짜에 맞춰 앞으로 가기
 *
 * 오늘 읽을 날은 달력을 따라 하루에 한 칸씩 움직임 (하루는 새벽 4시 30분에 시작).
 * - 어제 다 마쳤든 못 했든 오늘은 다음 날 말씀
 * - 며칠 만에 열면 그사이 날짜만큼 앞으로 감
 * 저녁을 마쳤다고 그 자리에서 넘어가지는 않음 — 그날은 그날 말씀에 그대로 있음.
 */

import Storage from './storage.js';
import { getTodayISO } from './time.js';
import { getNextActiveDay, getPreviousActiveDay } from './content.js';

const FIX_KEY = 'firststep-calendar-steps';
export const isFresh = () => !!localStorage.getItem(FIX_KEY);
export const markFresh = () => { try { localStorage.setItem(FIX_KEY, '1'); } catch (e) { /* 무시 */ } };

export async function catchUpMissedDays() {
  const today = getTodayISO();
  const last = Storage.getLastAdvanceDate();
  await fixOldAdvance(today, last);
  if (!last) {
    Storage.setLastAdvanceDate(today);
    return { advanced: 0 };
  }
  const passed = Math.round((new Date(today + 'T00:00:00Z') - new Date(last + 'T00:00:00Z')) / 86400000);
  if (!(passed > 0)) return { advanced: 0 };

  const pace = Storage.getWeekPace();
  let advanced = 0;
  for (let i = 0; i < passed; i++) {
    const next = await getNextActiveDay(Storage.getCurrentLesson(), Storage.getCurrentDay(), pace);
    if (!next) break;
    Storage.setCurrentLesson(next.lessonId);
    Storage.setCurrentDay(next.dayIndex);
    advanced++;
  }
  Storage.setLastAdvanceDate(today);
  return { advanced };
}

// 예전 앱은 저녁을 마치면 바로 다음 날로 넘어가고, 날이 바뀌면 또 넘어가서 하루를 건너뛰었음.
// 새 앱을 처음 여는 날, 이미 넘어가 있으면 한 칸 되돌림 (한 번만).
async function fixOldAdvance(today, last) {
  try {
    if (localStorage.getItem(FIX_KEY)) return;
    localStorage.setItem(FIX_KEY, '1');
  } catch (e) { return; }
  const l = Storage.getCurrentLesson();
  const d = Storage.getCurrentDay();
  if (last !== today || !Storage.isSessionDone(today, 'evening') || Storage.isDayStarted(l, d)) return;
  const prev = await getPreviousActiveDay(l, d, Storage.getWeekPace());
  if (prev && Storage.isDaySessionDone(prev.lessonId, prev.dayIndex, 'evening')) {
    Storage.setCurrentLesson(prev.lessonId);
    Storage.setCurrentDay(prev.dayIndex);
  }
}
