import { useEffect, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'
import { startsAtOf } from '../components/Countdown.jsx'

// إعدادات العدادات من لوحة الأمين (countdown_cfg): كل مكان ممكن يتقفل أو يتسمّى
let cache = null
let inflight = null
const subs = new Set()
export function loadCdCfg(force) {
  if (!isConfigured || !supabase) return Promise.resolve({})
  if (cache && !force) return Promise.resolve(cache)
  if (!inflight || force) {
    inflight = supabase.from('countdown_cfg').select('key,enabled,label').then((r) => {
      cache = {}
      ;(r.data || []).forEach((x) => { cache[x.key] = x })
      subs.forEach((f) => f(cache))
      return cache
    }, () => ({}))
  }
  return inflight
}
export function useCdCfg() {
  const [c, setC] = useState(cache || {})
  useEffect(() => {
    subs.add(setC)
    loadCdCfg()
    return () => subs.delete(setC)
  }, [])
  return c
}
// الافتراضي شغال لو الجدول مش موجود أو المفتاح مش مسجل
export function useCdOn(key) {
  const c = useCdCfg()
  return c[key] ? c[key].enabled !== false : true
}

export function occasionTarget(o) {
  const st = startsAtOf(o.target_date, o.target_time)
  if (!st) return null
  if (!o.yearly) return st
  const now = Date.now()
  const [, mo, d] = String(o.target_date).slice(0, 10).split('-').map(Number)
  const y = new Date().getFullYear()
  for (const yy of [y, y + 1]) {
    const s = startsAtOf(`${yy}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, o.target_time)
    if (s && s.ts > now - 86400e3 * 0) return s
  }
  return st
}
