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
      writeFileSync('dist/assets-list.json', JSON.stringify(files))
    } catch { /* ignore */ }
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), assetsList()],
})
