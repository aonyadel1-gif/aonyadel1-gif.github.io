import { supabase } from './supabase.js'

// نبضة خفيفة: كل 45 ثانية والتطبيق ظاهر على الشاشة. لما العضو يخرج بنبعت "خرج" مرة واحدة.
const EVERY = 45000
let timer = null
let on = false
const send = (away) => { try { if (supabase) supabase.rpc('member_ping', { p_away: !!away }).then(() => {}, () => {}) } catch { /* ignore */ } }
const tick = () => { if (document.visibilityState === 'visible') send(false) }
const vis = () => {
  if (document.visibilityState === 'visible') { send(false); clearInterval(timer); timer = setInterval(tick, EVERY) } else { clearInterval(timer); timer = null; send(true) }
}
const hide = () => send(true)
export function startPresence() {
  if (on) return
  on = true
  vis()
  document.addEventListener('visibilitychange', vis)
  window.addEventListener('pagehide', hide)
}
export function stopPresence() {
  if (!on) return
  on = false
  clearInterval(timer)
  timer = null
  document.removeEventListener('visibilitychange', vis)
  window.removeEventListener('pagehide', hide)
}
