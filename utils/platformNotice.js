const APP_TOAST_MAX_LENGTH = 18
let toastGuardInstalled = false

function normalizeNoticeText(value) {
  return value == null ? '' : String(value).trim()
}

export function showPlatformNotice(title, options = {}) {
  const text = normalizeNoticeText(title)
  if (!text) return

  const icon = options.icon || 'none'
  const duration = Number(options.duration || 2200)

  // #ifdef APP-PLUS
  if (text.length > APP_TOAST_MAX_LENGTH || /[\r\n]/.test(text)) {
    uni.showModal({
      title: options.modalTitle || (icon === 'error' ? '操作失败' : '提示'),
      content: text,
      showCancel: false,
      confirmText: '知道了',
    })
    return
  }
  // #endif

  uni.showToast({
    title: text,
    icon,
    duration,
  })
}

export function installPlatformNoticeGuard() {
  // #ifdef APP-PLUS
  if (toastGuardInstalled || typeof uni === 'undefined' || typeof uni.showToast !== 'function') return

  if (typeof uni.showModal !== 'function') return

  const originalShowToast = uni.showToast.bind(uni)
  try {
    uni.showToast = (options = {}) => {
      const text = normalizeNoticeText(options.title)
      if (text.length > APP_TOAST_MAX_LENGTH || /[\r\n]/.test(text)) {
        uni.showModal({
          title: options.modalTitle || '提示',
          content: text,
          showCancel: false,
          confirmText: '知道了',
        })
        return
      }
      return originalShowToast(options)
    }
    toastGuardInstalled = true
  } catch (_) {
    // Some runtimes expose uni methods as read-only; the shared helper still works.
  }
  // #endif
}
