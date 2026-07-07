import { ref, computed } from 'vue'

export function usePagination(fetchFn, pageSize = 20) {
  const list = ref([])
  const page = ref(1)
  const total = ref(0)
  const totalPages = ref(0)
  const loading = ref(false)
  const hasMore = computed(() => page.value < totalPages.value)

  async function loadMore(params = {}) {
    if (loading.value || !hasMore.value) return

    loading.value = true
    try {
      const res = await fetchFn({
        ...params,
        page: page.value + 1,
        page_size: pageSize
      })

      if (res.code === 200 && res.data) {
        list.value = [...list.value, ...res.data.list]
        page.value = res.data.page
        total.value = res.data.total
        totalPages.value = res.data.total_pages
      }
    } catch (error) {
      console.error('Load more failed:', error)
    } finally {
      loading.value = false
    }
  }

  async function refresh(params = {}) {
    page.value = 1
    list.value = []
    loading.value = true

    try {
      const res = await fetchFn({
        ...params,
        page: 1,
        page_size: pageSize
      })

      if (res.code === 200 && res.data) {
        list.value = res.data.list
        page.value = res.data.page
        total.value = res.data.total
        totalPages.value = res.data.total_pages
      }
    } catch (error) {
      console.error('Refresh failed:', error)
    } finally {
      loading.value = false
    }
  }

  function reset() {
    list.value = []
    page.value = 1
    total.value = 0
    totalPages.value = 0
    loading.value = false
  }

  return {
    list,
    page,
    total,
    totalPages,
    loading,
    hasMore,
    loadMore,
    refresh,
    reset
  }
}
