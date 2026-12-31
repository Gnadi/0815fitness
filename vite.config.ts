import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// `npm run preview` schickt dieselben Header wie Vercel. So fällt eine zu strenge CSP hier auf und nicht erst online.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}
const kopfzeilen = Object.fromEntries(vercel.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map(({ key, value }) => [key, value])))

export default defineConfig({
  plugins: [react()],
  preview: { headers: kopfzeilen },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
})
