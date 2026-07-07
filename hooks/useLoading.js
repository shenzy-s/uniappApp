import { ref } from 'vue'

export function useLoading() {
  const loading = ref(false)
  const loadingText = ref('加载中...')

  function startLoading(text = '加载中...') {
    loading.value = true
    loadingText.value = text
  }

  function stopLoading() {
    loading.value = false
    loadingText.value = '加载中...'
  }

  async function withLoading(asyncFn, text = '加载中...') {
    startLoading(text)
    try {
      const result = await asyncFn()
      return result
    } finally {
      stopLoading()
    }
  }

  return {
    loading,
    loadingText,
    startLoading,
    stopLoading,
    withLoading
  }
}
