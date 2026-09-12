const SUBPACKAGE_ROUTES = [
  { prefix: '/pages/purchase/', name: 'pages/purchase' }
]

const preloadStates = new Map()

function normalizedPath(path) {
  return String(path || '').trim().split('?')[0]
}

export function subpackageForPath(path) {
  const target = normalizedPath(path)
  if (!target) return null
  return SUBPACKAGE_ROUTES.find((item) => target.startsWith(item.prefix)) || null
}

export function preloadSubpackageForPath(path) {
  const route = subpackageForPath(path)
  if (!route) return null
  const current = preloadStates.get(route.name)
  if (current) return current

  const canPreload = typeof wx !== 'undefined' && typeof wx.preloadSubpackage === 'function'
  const state = { settled: !canPreload, promise: null }
  state.promise = canPreload
    ? new Promise((resolve) => {
      wx.preloadSubpackage({
        name: route.name,
        success: () => resolve(true),
        fail: () => {
          preloadStates.delete(route.name)
          resolve(false)
        }
      })
    }).finally(() => {
      state.settled = true
    })
    : Promise.resolve(false)
  preloadStates.set(route.name, state)
  return state
}

export function navigateToWithSubpackagePreload(path, options = {}) {
  const target = normalizedPath(path)
  if (!target) return
  const preloadState = preloadSubpackageForPath(target)
  const { complete, fail, ...navigateOptions } = options
  let retrying = false

  const navigate = (attempt = 0) => {
    uni.navigateTo({
      ...navigateOptions,
      url: target,
      fail: (error) => {
        if (attempt === 0 && /timeout/i.test(String(error?.errMsg || error?.message || ''))) {
          retrying = true
          const retryState = preloadSubpackageForPath(target)
          Promise.resolve(retryState?.promise).finally(() => {
            retrying = false
            navigate(1)
          })
          return
        }
        fail?.(error)
      },
      complete: (result) => {
        if (!retrying) complete?.(result)
      }
    })
  }

  if (!preloadState) {
    navigate()
    return
  }

  const loading = !preloadState.settled
  if (loading) uni.showLoading({ title: '加载工作台...', mask: true })
  Promise.resolve(preloadState.promise).finally(() => {
    if (loading) uni.hideLoading()
    navigate()
  })
}
