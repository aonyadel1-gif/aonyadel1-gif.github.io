// الرقم السري بتاع صفحات الأمين الخاصة: بيتحفظ كبصمة (PBKDF2-SHA256 + ملح) في إعدادات الموقع،
// مش الرقم نفسه. التحقق على الجهاز، والمحاولات الغلط بتتقفل مؤقتاً.
import { supabase } from './supabase.js'

export const PIN_KEY = 'admin_pin'
export const PIN_TABS_KEY = 'ft_pin_tabs'
export const DEFAULT_PIN_TABS = ['fu', 'fn', 'pm', 'stf']
export const PIN_LEN = 6
const TRY_KEY = 'ava.pin.try'
const MAX_TRIES = 5
const LOCK_MS = 15 * 60 * 1000

const enc = (s) => new TextEncoder().encode(s)
const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))

async function derive(pin, saltB64, iters) {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw', enc(String(pin)), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, key, 256)
  return hex(bits)
}

export async function makePin(pin, iters = 120000) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const saltB64 = b64(salt.buffer)
  const hash = await derive(pin, saltB64, iters)
  return JSON.stringify({ v: 1, iters, salt: saltB64, hash, len: String(pin).length })
}

export function readPin(S) {
  try {
    const v = typeof S?.[PIN_KEY] === 'string' ? JSON.parse(S[PIN_KEY] || 'null') : S?.[PIN_KEY]
    return v && v.hash && v.salt ? v : null
  } catch {
    return null
  }
}

export function pinTabs(S) {
  const raw = S?.[PIN_TABS_KEY]
  if (raw === undefined || raw === null || raw === '') return DEFAULT_PIN_TABS
  const arr = String(raw).split(',').map((x) => x.trim()).filter(Boolean)
  return arr.length ? arr : DEFAULT_PIN_TABS
}

export async function verifyPin(cfg, pin) {
  if (!cfg) return false
  const h = await derive(pin, cfg.salt, Number(cfg.iters) || 120000)
  return h === cfg.hash
}

// المحاولات: ٥ غلط = قفل ١٥ دقيقة على الجهاز ده
export function triesLeft() {
  try {
    const c = JSON.parse(localStorage.getItem(TRY_KEY) || 'null')
    if (!c) return MAX_TRIES
    if (c.until && Date.now() < c.until) return 0
    if (c.until && Date.now() >= c.until) return MAX_TRIES
    return Math.max(0, MAX_TRIES - (c.n || 0))
  } catch {
    return MAX_TRIES
  }
}

export function lockLeftMs() {
  try {
    const c = JSON.parse(localStorage.getItem(TRY_KEY) || 'null')
    return c && c.until && Date.now() < c.until ? c.until - Date.now() : 0
  } catch {
    return 0
  }
}

export function noteFail() {
  try {
    const c = JSON.parse(localStorage.getItem(TRY_KEY) || 'null') || { n: 0 }
    const n = (c.n || 0) + 1
    const until = n >= MAX_TRIES ? Date.now() + LOCK_MS : 0
    localStorage.setItem(TRY_KEY, JSON.stringify({ n: until ? 0 : n, until }))
    return { left: until ? 0 : Math.max(0, MAX_TRIES - n), until }
  } catch {
    return { left: 0, until: 0 }
  }
}

export function noteOk() {
  try {
    localStorage.removeItem(TRY_KEY)
  } catch {
    /* ignore */
  }
}

export async function savePin(value) {
  const { data, error } = await supabase.from('site_settings').upsert([{ key: PIN_KEY, value }], { onConflict: 'key' }).select()
  if (error) throw error
  if (!data?.length) throw new Error('ماحصلش الحفظ: بريدك مش ضمن الأمناء')
}

export async function clearPin() {
  const { error } = await supabase.from('site_settings').upsert([{ key: PIN_KEY, value: '' }], { onConflict: 'key' })
  if (error) throw error
}
