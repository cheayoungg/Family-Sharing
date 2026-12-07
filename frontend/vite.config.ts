import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      // /api 요청을 로컬 백엔드(bootRun)로 넘긴다
      '/api': {
        target: 'http://localhost:8080',
        configure: (proxy) => {
          // 브라우저 기준으로는 같은 origin이므로 Origin을 떼어, 백엔드 CORS 검사에 걸리지 않게 한다
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        },
      },
    },
  },
})
