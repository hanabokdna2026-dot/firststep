/**
 * 이끄미가 글을 보냈을 때 따르미들의 휴대폰에 알리기
 *
 * 앱이 pushJobs/{글}에 부탁을 남기면, 1분마다 도는 함수가 이것을 불러 처리함.
 * 알림에는 모임 이름과 이끄미 이름만 들어가고 글 내용은 들어가지 않음.
 */

const INVALID = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

async function sendLetterNotices(db, messaging, deleteField) {
  const jobs = await db.collection('pushJobs').limit(20).get();
  let sent = 0;
  for (const job of jobs.docs) {
    const { gid, at } = job.data();
    await job.ref.delete();   // 먼저 지워서 두 번 보내지 않게
    if (!gid || !at || Date.now() - at > 6 * 3600 * 1000) continue;   // 너무 오래된 부탁은 보내지 않음
    const group = await db.doc(`groups/${gid}`).get();
    if (!group.exists) continue;
    const g = group.data();
    const members = await db.collection(`groups/${gid}/members`).get();
    for (const m of members.docs) {
      const ref = db.doc(`users/${m.id}/data/push`);
      const push = await ref.get();
      const tokens = Object.keys((push.exists && push.data().e) || {});
      for (const token of tokens) {
        try {
          await messaging.send({
            token,
            data: { kind: 'letter', title: String(g.name || '모임'), body: `${g.leaderName || ''} 이끄미가 글을 보냈습니다. 눌러서 읽어 보세요.`.trim() },
            webpush: { fcmOptions: { link: 'https://hanabokdna2026-dot.github.io/firststep/#group' } },
          });
          sent += 1;
        } catch (err) {
          if (INVALID.has(err.code)) await ref.set({ e: { [token]: deleteField() } }, { merge: true });
          else console.error('글 알림을 보내지 못함:', err.code || err.message);
        }
      }
    }
  }
  if (sent) console.log(`글 알림 ${sent}개 보냄`);
  return sent;
}

module.exports = { sendLetterNotices };
