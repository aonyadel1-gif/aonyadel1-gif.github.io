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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), assetsList()],
})
