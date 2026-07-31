export function hideNativeTabBarSafely() {
  // #ifdef MP-WEIXIN
  return
  // #endif

  if (typeof uni === 'undefined' || typeof uni.hideTabBar !== 'function') return

  try {
    const task = uni.hideTabBar({
      fail() {},
    })

    if (task && typeof task.catch === 'function') {
      task.catch(() => {})
    }
  } catch (error) {
    // Some runtimes throw synchronously when native tabBar APIs are unavailable.
  }
}
