import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { writeFileSync, readdirSync } from 'node:fs'

// قائمة كل ملفات /assets عشان الـ service worker يحمّلها كلها عند التثبيت (التطبيق يفتح بدون نت حتى الشاشات اللي ما اتفتحتش قبل كده)
const assetsList = () => ({
  name: 'ava-assets-list',
  apply: 'build',
  closeBundle() {
    try {
      const files = readdirSync('dist/assets').map((f) => '/assets/' + f)
      // خط كارت الكريسماس بس (٤٢ كيلو) عشان الاسم يطلع صح من غير نت.
      // كروت الكريسماس نفسها (٢.٤ ميجا للقالب) مش بتتحمّل مسبقًا — بتتخزن أول ما تتفتح.
      const extra = []
      try {
        for (const f of readdirSync('dist/fonts')) if (f.startsWith('BalooBhaijaan2-')) extra.push('/fonts/' + f)
      } catch { /* ignore */ }
      writeFileSync('dist/assets-list.json', JSON.stringify([...files, ...extra]))
    } catch { /* ignore */ }
  },
})

// ستايل التطبيق يتلوّد من غير ما يعطّل أول رسم: الشاشة الأولى (الظرف) مضمّنة في index.html،
// فالمتصفح بيرسم فورًا بدل ما يستنى ٨٠ كيلو CSS، والستايل بيتطبق أول ما يوصل (قبل ما React يعرض التطبيق).
const asyncCss = () => ({
  name: 'ava-async-css',
  apply: 'build',
  transformIndexHtml(html) {
    return html.replace(
      /<link rel="stylesheet"([^>]*?)href="(\/assets\/[^"]+\.css)"([^>]*)>/g,
      '<link rel="preload" as="style"$1href="$2"$3 onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet"$1href="$2"$3></noscript>',
    )
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), assetsList(), asyncCss()],
})
