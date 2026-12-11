// حالة طلب تفعيل الإشعارات.
// المودال اللي بيظهر بعد الدخول والكارت الصغير في الرئيسية بيقروا نفس الحالة،
// عشان العضو مايتسألش مرتين في نفس الوقت.
// المودال بيرجع يظهر كل مرة التطبيق يتفتح لحد ما العضو يفعّل الإشعارات؛
// «مش دلوقتي» بتقفله في الفتحة الحالية بس.
const KEY = 'ava_push_prompt.v1'
const DAY = 86400000
export const ASK_AGAIN = 10 * DAY // كارت الرئيسية: بعد ما العضو يقفله، نرجع نذكّره بعد ١٠ أيام
export const NEVER = 3650 * DAY // لو رفض من إعدادات الموبايل، الكارت مايزنش عليه

const listeners = new Set()
const notify = () => listeners.forEach((f) => {
  try {
    f()
  } catch {
    /* ignore */
  }
})

export function readState() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null') || {}
  } catch {
    return {}
  }
}

export function writeState(v) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* التخزين مش متاح: مفيش مشكلة */
  }
  notify()
}

export function onPromptChange(f) {
  listeners.add(f)
  return () => listeners.delete(f)
}

// المودال مفتوح دلوقتي؟
let modalOpen = false
export const isModalOpen = () => modalOpen
export function setModalOpen(v) {
  if (modalOpen === v) return
  modalOpen = v
  notify()
}

// العضو قال «مش دلوقتي» في الفتحة الحالية: الكارت مايظهرش برضه لحد ما يفتح التطبيق من جديد
let dismissed = false
export const isDismissed = () => dismissed
export function dismissThisOpen() {
  dismissed = true
  setModalOpen(false)
}

// العضو رجع للتطبيق من جديد (فتحه من الخلفية): نعتبر دي فتحة جديدة
export function resetDismiss() {
  if (!dismissed) return
  dismissed = false
  notify()
}
