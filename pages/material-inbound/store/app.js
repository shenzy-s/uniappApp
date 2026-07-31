import { ref } from 'vue'

const loading = ref(false)
const loadingText = ref('加载中...')

export function useAppStore() {
  function showLoading(text = '加载中...') {
    loading.value = true
    loadingText.value = text
  }

  function hideLoading() {
    loading.value = false
    loadingText.value = '加载中...'
  }

  return {
    loading,
    loadingText,
    showLoading,
    hideLoading
  }
}
