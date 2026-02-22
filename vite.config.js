import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vitejs.dev/config/
export default defineConfig({
  // GitHub Pages 리포지토리 이름과 동일하게 base 경로를 설정해 줍니다.
  base: '/airzeta-bulletin-board/',
  plugins: [
    react(),
    tailwindcss(),
  ],
})