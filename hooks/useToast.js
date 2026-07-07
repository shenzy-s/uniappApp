import { ref } from 'vue'

export function useToast() {
  function showToast(title, icon = 'none', duration = 2000) {
    uni.showToast({
      title,
      icon,
      duration
    })
  }

  function showSuccessToast(title, duration = 2000) {
    showToast(title, 'success', duration)
  }

  function showErrorToast(title, duration = 2000) {
    showToast(title, 'error', duration)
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
