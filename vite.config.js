import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { teacherLocalPublish } from './src/teacher/local-publish.js'

export default defineConfig({
  base: './',
  plugins: [vue(), teacherLocalPublish()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rollupOptions: {
      input: {
        creator: fileURLToPath(new URL('./index.html', import.meta.url)),
        player: fileURLToPath(new URL('./play.html', import.meta.url)),
      },
    },
  },
})
