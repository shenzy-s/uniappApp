function createNodeResource() {
  return { loaded: false, loading: false, error: '', data: null, loadedAt: 0, requestId: 0 }
}

export function createPurchaseWorkbenchCache(options = {}) {
  const maxEntries = Math.max(Number(options.maxEntries) || 5, 1)
  const ttl = Math.max(Number(options.ttl) || 120000, 1000)
  const entries = new Map()

  function touch(orderId, entry) {
    entries.delete(orderId)
    entries.set(orderId, entry)
    while (entries.size > maxEntries) {
      entries.delete(entries.keys().next().value)
    }
    return entry
  }

  function get(orderId, now = Date.now()) {
    const entry = entries.get(String(orderId))
    if (!entry) return null
    if (now - entry.lastAccessedAt > ttl) {
      entries.delete(String(orderId))
      return null
    }
    entry.lastAccessedAt = now
    return touch(String(orderId), entry)
  }

  function ensure(orderId, now = Date.now()) {
    const key = String(orderId)
    return get(key, now) || touch(key, {
      orderId: key,
      lastAccessedAt: now,
      overview: createNodeResource(),
      details: createNodeResource(),
      quotes: createNodeResource(),
      fulfillment: createNodeResource()
    })
  }

  function invalidate(orderId, tabs = []) {
    const entry = entries.get(String(orderId))
    if (!entry) return
    tabs.forEach((tab) => {
      if (entry[tab]) entry[tab] = createNodeResource()
    })
  }

  function releaseLargeData(keepOrderId = '') {
    for (const [key, entry] of entries) {
      if (key === String(keepOrderId)) continue
      entry.details = createNodeResource()
      entry.quotes = createNodeResource()
      entry.fulfillment = createNodeResource()
    }
  }

  return { ensure, get, invalidate, releaseLargeData, clear: () => entries.clear(), size: () => entries.size }
}
