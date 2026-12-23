/**
 * 아침·낮·저녁 마침 표시
 *
 * - 그날의 동그라미가 차오름 (과·날마다)
 * - 오늘 순서를 했으면 날짜에도 적음 (모임의 '지난 7일'에 쓰임)
 * 오늘 순서를 다음 날로 넘기는 일은 catch-up.js가 날짜가 바뀔 때 함.
 */

import Storage from './storage.js';
import { getTodayISO } from './time.js';

export function isToday(lessonId, dayIndex) {
  return lessonId === Storage.getCurrentLesson() && dayIndex === Storage.getCurrentDay();
}

export function completeSession(sessionType, lessonId, dayIndex) {
  Storage.markDaySessionDone(lessonId, dayIndex, sessionType);
  if (isToday(lessonId, dayIndex)) Storage.markSessionDone(getTodayISO(), sessionType);
}

export function undoSession(sessionType, lessonId, dayIndex) {
  Storage.unmarkDaySessionDone(lessonId, dayIndex, sessionType);
  if (isToday(lessonId, dayIndex)) Storage.unmarkTodaySession(getTodayISO(), sessionType);
}

export function doneCount(lessonId, dayIndex) {
  return ['morning', 'midday', 'evening'].filter(t => Storage.isDaySessionDone(lessonId, dayIndex, t)).length;
}
