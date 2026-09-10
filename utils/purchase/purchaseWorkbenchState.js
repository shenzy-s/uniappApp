export function createNodeResource() {
  return { loaded: false, loading: false, error: '', data: null, loadedAt: 0, requestId: 0 }
}

export function mergeProjects(current = [], incoming = [], append = false) {
  const order = []
  const byKey = new Map()
  if (append) {
    current.forEach((project) => {
      if (!project?.projectKey || byKey.has(project.projectKey)) return
      order.push(project.projectKey)
      byKey.set(project.projectKey, project)
    })
  }
  incoming.forEach((project) => {
    if (!project?.projectKey) return
    if (!byKey.has(project.projectKey)) order.push(project.projectKey)
    byKey.set(project.projectKey, { ...(byKey.get(project.projectKey) || {}), ...project })
  })
  return order.map((key) => byKey.get(key))
}

export function mergeKeyedRows(current = [], incoming = [], keyName) {
  const incomingMap = new Map(incoming.map((item) => [item?.[keyName], item]))
  const result = current.map((item) => (
    incomingMap.has(item?.[keyName])
      ? { ...item, ...incomingMap.get(item[keyName]) }
      : item
  ))
  const currentKeys = new Set(current.map((item) => item?.[keyName]))
  incoming.forEach((item) => {
    if (item?.[keyName] && !currentKeys.has(item[keyName])) result.push(item)
  })
  return result
}

export function beginResourceRequest(resource) {
  const requestId = Number(resource?.requestId || 0) + 1
  return { ...resource, loading: true, error: '', requestId }
}

export function resolveResourceRequest(resource, requestId, data, loadedAt = Date.now()) {
  if (resource.requestId !== requestId) return resource
  return { ...resource, loaded: true, loading: false, error: '', data, loadedAt }
}

export function rejectResourceRequest(resource, requestId, error) {
  if (resource.requestId !== requestId) return resource
  return { ...resource, loading: false, error: error?.message || String(error || '加载失败') }
}
