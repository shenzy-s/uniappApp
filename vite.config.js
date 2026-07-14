const uniModule = require('@dcloudio/vite-plugin-uni')

const uni = uniModule.default || uniModule

const proxyTargets = {
  '/erp-api': 'http://192.168.3.99:9099',
  '/scheduling-api': 'http://192.168.3.99:8010',
  '/agent-api': 'http://192.168.3.99:19080'
}

function createProxy(prefix, target) {
  const prefixPattern = new RegExp(`^${prefix}`)

  return {
    target,
    changeOrigin: true,
    rewrite: path => path.replace(prefixPattern, '')
  }
}

module.exports = {
  plugins: [uni()],
  resolve: {
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue']
  },
  server: {
    proxy: Object.fromEntries(
      Object.entries(proxyTargets).map(([prefix, target]) => [
        prefix,
        createProxy(prefix, target)
      ])
    )
  }
}
