import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

// 关键：必须保留 uni 插件，否则 HBuilderX 解析不到 vue、丢失 uni 别名等，
// 会报 "Rollup failed to resolve import 'vue'"。
// 只额外覆盖一处：把压缩器从 terser 换成 esbuild，规避发行时的 JS heap out of memory。
export default defineConfig({
  plugins: [uni()],
  build: {
    minify: 'esbuild',
    // 微信真机调试的 JS 解析器不支持 ?? / ?.（ES2020），产物需降到 ES2018。
    target: 'es2018',
  },
})
