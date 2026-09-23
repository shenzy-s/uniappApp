// Native icon toasts only leave room for about seven CJK characters.
const TEXT_TOAST_MAX_LENGTH = 18
const ICON_TOAST_MAX_LENGTH = 7
let toastGuardInstalled = false

function normalizeNoticeText(value) {
  return value == null ? '' : String(value).trim()
}

function shouldUseNoticeModal(text, icon = 'none') {
  const maxLength = icon === 'none' ? TEXT_TOAST_MAX_LENGTH : ICON_TOAST_MAX_LENGTH
  return text.length > maxLength || /[\r\n]/.test(text)
}

export function showPlatformNotice(title, options = {}) {
  const text = normalizeNoticeText(title)
  if (!text) return

  const icon = options.icon || 'none'
  const duration = Number(options.duration || 2200)

  if (shouldUseNoticeModal(text, icon)) {
    uni.showModal({
      title: options.modalTitle || (icon === 'error' ? '操作失败' : '提示'),
      content: text,
      showCancel: false,
      confirmText: '知道了',
    })
    return
  }

  uni.showToast({
    title: text,
    icon,
    duration,
  })
}

export function installPlatformNoticeGuard() {
  // #ifdef APP-PLUS || MP
  if (toastGuardInstalled || typeof uni === 'undefined' || typeof uni.showToast !== 'function') return

  if (typeof uni.showModal !== 'function') return

  const originalShowToast = uni.showToast.bind(uni)
  try {
    uni.showToast = (options = {}) => {
      const text = normalizeNoticeText(options.title)
      const icon = options.icon || 'none'
      if (shouldUseNoticeModal(text, icon)) {
        uni.showModal({
          title: options.modalTitle || (icon === 'error' ? '操作失败' : '提示'),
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
