// ترجمة تلقائية للنصوص الثابتة اللي لسه مكتوبة عربي في الشاشات.
// بتشتغل بس في وضع الإنجليزي، وبتترجم النص لو موجود بالحرف في القاموس.
// محتوى الناس (أسماء، بوستات، ردود، آيات، نصوص قصص) مش في القاموس فبيفضل زي ما هو.
import { extraDict } from './i18n.js'

const originals = new WeakMap() // عقد النص → النص العربي الأصلي
let observer = null
let current = 'ar'

const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT'])
// أماكن محتوى المستخدم: مانترجمش جواها أبداً
const RAW = new Set(['[data-raw]', '.verse-text', '.story-text', '.poster-caption'])

function insideRaw(el) {
  for (const sel of RAW) {
    if (el.closest && el.closest(sel)) return true
  }
  return false
}

// قوالب فيها رقم متغيّر (مثال: "♥ المفضلة (3)")
const PATTERNS = [
  [/(.*)\(بعد (\d+) يوم\)$/, (m) => `${m[1]}(in ${m[2]} days)`],
  [/(.*)\(بعد (\d+) أيام\)$/, (m) => `${m[1]}(in ${m[2]} days)`],
  [/^♥ المفضلة \((.*)\)$/, (m) => `♥ Favourites (${m[1]})`],
  [/^🔖 بعدين \((.*)\)$/, (m) => `🔖 Later (${m[1]})`],
]

const PREFIX = [
  ['♥ المفضلة', '♥ Favourites'],
  ['🔖 بعدين', '🔖 Later'],
  ['تحديد الكل (', 'Select all ('],
  ['الأولى', 'First'],
  ['الثانية', 'Second'],
  ['الثالثة', 'Third'],
  ['الرابعة', 'Fourth'],
  ['الفرقة والقسم والشعبة', 'Your team, department, class'],
  ['(بعد ', '(in '],
]

function tr(text) {
  const s = text.trim()
  if (!s) return null
  const hit = extraDict()[s]
  if (hit) return hit
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(s)
    if (m) return fn(m)
  }
  // نص بيبدأ بعربي وبيكمّل برقم أو أقواس (مثال: "♥ المفضلة (")
  for (const [from, to] of PREFIX) {
    if (s.startsWith(from)) return to + s.slice(from.length)
  }
  return null
}

function walkText(node) {
  if (!node.nodeValue || !/[\u0600-\u06FF]/.test(node.nodeValue)) return
  const parent = node.parentElement
  if (!parent || SKIP.has(parent.tagName) || insideRaw(parent)) return
  const raw = originals.has(node) ? originals.get(node) : node.nodeValue
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw)
  const en = tr(m[2])
  if (!en) return
  if (!originals.has(node)) originals.set(node, node.nodeValue)
  const next = m[1] + en + m[3]
  if (node.nodeValue !== next) node.nodeValue = next
}

function walkAttrs(root) {
  const els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[aria-label],[title],[alt]') : []
  for (const el of els) {
    for (const a of ['placeholder', 'aria-label', 'title', 'alt']) {
      const v = el.getAttribute(a)
      if (!v || !/[\u0600-\u06FF]/.test(v)) continue
      const key = 'data-ot-' + a
      const base = el.getAttribute(key) || v
      const en = tr(base)
      if (!en) continue
      if (!el.hasAttribute(key)) el.setAttribute(key, base)
      if (el.getAttribute(a) !== en) el.setAttribute(a, en)
    }
  }
}

function runAll(root = document.documentElement) {
  if (!root) return
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let n = w.nextNode()
  while (n) {
    walkText(n)
    n = w.nextNode()
  }
  walkAttrs(root)
}

function restoreAll(root = document.documentElement) {
  if (!root) return
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let n = w.nextNode()
  while (n) {
    if (originals.has(n) && n.nodeValue !== originals.get(n)) n.nodeValue = originals.get(n)
    n = w.nextNode()
  }
  if (!root.querySelectorAll) return
  for (const el of root.querySelectorAll('[data-ot-placeholder],[data-ot-aria-label],[data-ot-title],[data-ot-alt]')) {
    for (const a of ['placeholder', 'aria-label', 'title', 'alt']) {
      const key = 'data-ot-' + a
      if (el.hasAttribute(key)) {
        el.setAttribute(a, el.getAttribute(key))
        el.removeAttribute(key)
      }
    }
  }
}

export function retranslate() {
  if (current === 'en') runAll()
}

export function setLang(lang) {
  current = lang === 'en' ? 'en' : 'ar'
  if (current === 'en') {
    runAll()
    if (!observer && typeof MutationObserver !== 'undefined') {
      let queued = false
      let pending = []
      observer = new MutationObserver((muts) => {
        if (current !== 'en') return
        // بنجمع كل التغييرات: لو React عمل رندر تاني قبل ما نخلّص، ما نضيّعش النص
        for (const m of muts) pending.push(m)
        if (queued) return
        queued = true
        requestAnimationFrame(() => {
          queued = false
          const batch = pending
          pending = []
          for (const m of batch) {
            if (m.type === 'characterData') walkText(m.target)
            else if (m.type === 'attributes') walkAttrs(m.target)
            else for (const node of m.addedNodes) {
              if (node.nodeType === 3) walkText(node)
              else if (node.nodeType === 1) {
                const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
                let n = w.nextNode()
                while (n) {
                  walkText(n)
                  n = w.nextNode()
                }
                walkAttrs(node)
              }
            }
          }
        })
      })
      observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title', 'alt'] })
    }
  } else {
    if (observer) {
      observer.disconnect()
      observer = null
    }
    restoreAll()
  }
}
