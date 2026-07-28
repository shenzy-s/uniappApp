import { ref, unref } from 'vue'
import { procurementProjectTreeApi } from '../api/purchase/procurementProjectTree'

const CACHE_TTL = 30 * 1000

export function useProcurementProjectTree(roleKeySource) {
  const projectTree = ref({ projects: [] })
  const projectTreeLoading = ref(false)
  const projectTreeError = ref('')
  const projectTreeLoadedAt = ref(0)
  const projectTreeLoadedRole = ref('')

  async function loadProjectTree(force = false) {
    const roleKey = String(unref(roleKeySource) || '').trim()
    if (!roleKey || projectTreeLoading.value) return false
    const fresh = projectTreeLoadedRole.value === roleKey &&
      projectTreeLoadedAt.value > 0 &&
      Date.now() - projectTreeLoadedAt.value < CACHE_TTL
    if (!force && fresh) return true

    projectTreeLoading.value = true
    projectTreeError.value = ''
    try {
      const result = await procurementProjectTreeApi.list(roleKey, 'active')
      if (result.code !== 200) throw new Error(result.message || '采购项目读取失败')
      projectTree.value = result.data && typeof result.data === 'object'
        ? result.data
        : { projects: [] }
      projectTreeLoadedAt.value = Date.now()
      projectTreeLoadedRole.value = roleKey
      return true
    } catch (error) {
      projectTreeError.value = error?.message || '采购项目读取失败'
      if (projectTreeLoadedRole.value !== roleKey) projectTree.value = { projects: [] }
      return false
    } finally {
      projectTreeLoading.value = false
    }
  }

  return {
    projectTree,
    projectTreeLoading,
    projectTreeError,
    loadProjectTree
  }
}
