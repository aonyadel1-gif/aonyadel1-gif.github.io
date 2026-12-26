import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'
import { withTimeout } from './net.js'
import { clearMeCache } from './member.js'
import { makeT } from './i18n.js'
import { setLang as applyAutoTranslate, retranslate } from './autoTranslate.js'
import { loadExtraDict } from './i18n.js'
import { loadSettings } from './settings.js'
import { applySeason, isSeasonOff, setSeasonOff as persistSeasonOff } from './season.js'

const StoreContext = createContext(null)

function readPref(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

function writePref(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* التخزين مش متاح: مفيش مشكلة، بنكمل من غير حفظ */
  }
}

// الأدوار: guest (مش مسجل) · member (عضو) · admin (أمين / مسؤول)
export function StoreProvider({ children }) {
  const [lang, setLangState] = useState(() => readPref('ava.lang', 'ar'))
  const [, setDictTick] = useState(0)
  // اختيار «تلقائي» اتشال من الإعدادات، فأي حد كان عليه بيرجع «فاتح» مرة واحدة
  const [theme, setThemeState] = useState(() => {
    let v = readPref('ava.theme', 'collage')
    if (v === 'auto') {
      writePref('ava.theme', 'collage')
      return 'collage'
    }
    // مرة واحدة بعد ما «كولاج» بقى الشكل الافتراضي: بننقله للناس اللي معملتش اختيار جديد،
    // وبنحافظ على اختيارهم بين الفاتح والداكن.
    try {
      if (!localStorage.getItem('ava.skin.v1')) {
        localStorage.setItem('ava.skin.v1', '1')
        // اللي كان مختار «نيو القاهرة» بنسيبه: ده اختيار صريح ومالوش مقابل في الكولاج
        const map = { light: 'collage', dark: 'collage-night' }
        if (map[v]) {
          v = map[v]
          writePref('ava.theme', v)
        }
      }
    } catch { /* ignore */ }
    return v
  })
  const [session, setSession] = useState(null)
  const [role, setRole] = useState('guest')
  const [demoMember, setDemoMember] = useState(false)
  const [ready, setReady] = useState(!isConfigured)
  const [S, setS] = useState({})
  const [season, setSeason] = useState('normal')
  const [seasonOff, setOffState] = useState(() => isSeasonOff())

  const t = useMemo(() => makeT(lang), [lang])

  // اللغة والاتجاه والوضع الليلي على الصفحة كلها
  useEffect(() => {
    const root = document.documentElement
    root.lang = lang === 'en' ? 'en' : 'ar'
    root.dir = lang === 'en' ? 'ltr' : 'rtl'
    const dark = theme === 'dark' || theme === 'collage-night'
    const collage = theme === 'collage' || theme === 'collage-night'
    root.classList.toggle('dark', dark)
    root.classList.toggle('neo', theme === 'neo')
    root.classList.toggle('collage', collage)
    // نيو القاهرة ليه ألوانه الثابتة، فلما يتفعّل بنشيل لون التطبيق القديم وبنرجّعه لما نرجع للكلاسيكي
    try {
      if (theme === 'neo' || collage) root.removeAttribute('data-pal')
      else {
        const p = localStorage.getItem('ava.pal') || 'lapis'
        if (p === 'lapis') root.removeAttribute('data-pal')
        else root.setAttribute('data-pal', p)
      }
    } catch { /* ignore */ }
    applyAutoTranslate(lang)
    if (lang === 'en') loadExtraDict().then(() => { retranslate(); setDictTick((x) => x + 1) })
  }, [lang, theme])

  // الموسم: اختيار الأمين بيغلب، وإيقاف العضو بيرجّعه عادي — بيتطبّق على <html> والـCSS بيتصرف
  useEffect(() => {
    const dark = theme === 'dark' || theme === 'collage-night'
    setSeason(applySeason(S, { off: seasonOff, dark }))
  }, [S, theme, seasonOff])

  const setSeasonOff = useCallback((off) => {
    persistSeasonOff(off)
    setOffState(off)
  }, [])

  // آخر دور اتأكدنا منه لنفس الحساب (بيتقرا من الجهاز): عشان الأمين ما ينزلش لعضو كل مرة الصفحة ترجع للشاشة
  const cachedRole = (uid) => { try { const c = JSON.parse(localStorage.getItem('ava.role.v1') || 'null'); return c && c.uid === uid ? c.role : null } catch { return null } }
  const resolveRole = useCallback(async (sess) => {
    if (!sess || !supabase) return 'guest'
    // التطبيق بيفتح كعضو فوراً، والتأكد إذا كان أمين بيحصل في الخلفية بمهلة
    // لو مفيش نت: نستخدم آخر دور اتأكدنا منه لنفس الحساب (عشان الأمين يفتح أوفلاين)
    const uid = sess.user?.id
    const cached = () => cachedRole(uid) || 'member'
    try {
      const { data, error } = await withTimeout(supabase.rpc('is_staff'), 8000)
      if (error) return cached()
      const r = data === true ? 'admin' : 'member'
      try { localStorage.setItem('ava.role.v1', JSON.stringify({ uid, role: r })) } catch { /* ignore */ }
      return r
    } catch {
      return cached()
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    let alive = true
    // الجلسة بتتقري من الجهاز من غير شبكة، فمستنيش الشبكة قبل ما أفتح التطبيق
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      setRole(data.session ? cachedRole(data.session.user?.id) || 'member' : 'guest')
      setReady(true)
      resolveRole(data.session).then((r) => alive && setRole(data.session ? r : 'guest'))
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
      // الدور المعروف للحساب ده على الجهاز بنستخدمه فوراً: أمين يفضل أمين ومش بيتقلب عضو لما الجلسة تتجدد
      setRole(sess ? cachedRole(sess.user?.id) || 'member' : 'guest')
      resolveRole(sess).then((r) => setRole(sess ? r : 'guest'))
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [resolveRole])

  // إعدادات الموقع من لوحة الأدمن (إخفاء أقسام، إعلان، أقسام مخصصة)
  useEffect(() => {
    loadSettings().then((s) => setS(s))
  }, [])

  const setLang = useCallback((v) => {
    setLangState(v)
    writePref('ava.lang', v)
  }, [])

  const setTheme = useCallback((v) => {
    setThemeState(v)
    writePref('ava.theme', v)
  }, [])

  const signOut = useCallback(async () => {
    clearMeCache()
    try { localStorage.removeItem('ava.role.v1') } catch { /* ignore */ }
    if (supabase) await supabase.auth.signOut()
    setDemoMember(false)
    setSession(null)
    setRole('guest')
  }, [])

  const value = useMemo(
    () => ({
      t,
      lang,
      S,
      setLang,
      theme,
      setTheme,
      season,
      seasonOff,
      setSeasonOff,
      session,
      role,
      isMember: role === 'member' || role === 'admin',
      isAdmin: role === 'admin',
      demoMember,
      signOut,
      setRole,
      ready,
      isConfigured,
    }),
    [t, lang, S, setLang, theme, setTheme, season, seasonOff, setSeasonOff, session, role, demoMember, signOut, ready],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore لازم يتستخدم جوه StoreProvider')
  return ctx
}
