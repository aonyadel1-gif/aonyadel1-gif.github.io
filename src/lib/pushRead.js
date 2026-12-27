// «سمعت» في إشعار الموبايل
// ========================
// زرار «سمعت» بيشيل الإشعار من شريط الموبايل من غير ما التطبيق يتفتح.
// الكتابة على السيرفر محتاجة جلسة العضو، والجلسة مش متاحة جوه الـ service worker،
// فالإشعار المقروء بيتحفظ في طابور صغير جوه الكاش، وهنا بنفضّي الطابور أول ما التطبيق يتفتح.
// النتيجة: العضو مش بيشوف الإشعار مقروء غلط، وعدد الجرس بيتظبط مع أول فتحة.
import { markRead } from './notif.js'

const QUEUE = 'ava-push'
const KEY = '/read-queue'

export async function drainHeard() {
  if (typeof caches === 'undefined') return 0
  try {
    const c = await caches.open(QUEUE)
    const r = await c.match(KEY)
    if (!r) return 0
    let list = []
    try {
      list = (await r.json()) || []
    } catch {
      list = []
    }
    if (!Array.isArray(list) || !list.length) {
      await c.delete(KEY)
      return 0
    }
    let n = 0
    for (const it of list) {
      if (!it || !it.id) continue
      try {
        await markRead(it.id)
        n += 1
      } catch {
        /* إشعار قديم أو اتمسح — مش مشكلة */
      }
    }
    await c.delete(KEY)
    return n
  } catch {
    return 0
  }
}
