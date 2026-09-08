import { ref } from 'vue'

function normalizeToastTitle(title, fallback = '') {
  const text = title == null ? '' : String(title).trim()
  if (/(expecting\s+value|unexpected\s+end\s+of\s+json|json\s+parse)/i.test(text)) {
    return fallback
  }
  return text
}

export function useToast(options = {}) {
  const forcedIcon = options.icon

  function showToast(title, icon = 'none', duration = 2000) {
    const safeTitle = normalizeToastTitle(title)
    if (!safeTitle) return
    uni.showToast({
      title: safeTitle,
      icon: forcedIcon ?? icon,
      duration
    })
  }

  function showSuccessToast(title, duration = 2000) {
    showToast(title, 'success', duration)
  }

  function showErrorToast(title, duration = 2000) {
    const safeTitle = normalizeToastTitle(title, '操作失败，请重试')
    showToast(safeTitle, 'error', duration)
  }

  function showLoadingToast(title = '加载中...', mask = true) {
    uni.showLoading({
      title,
      mask
    })
  }

  function hideLoadingToast() {
    uni.hideLoading()
  }

  return {
    showToast,
    showSuccessToast,
    showErrorToast,
    showLoadingToast,
    hideLoadingToast
  }
}
