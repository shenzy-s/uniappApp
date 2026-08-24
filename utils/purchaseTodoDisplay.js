export const OUTSOURCE_FLOW_PRESENTATION = Object.freeze({
  pending_buyer_quote: {
    statusLabel: '待填报价',
    responsibilityLabel: '我处理',
    responsibilityKey: 'mine',
    nextActionLabel: '填写我方报价与直接接单区间',
    primaryAction: 'outsource_buyer_quote',
    tone: 'action',
  },
  pending_inquiry_send: {
    statusLabel: '待发询价',
    responsibilityLabel: '我处理',
    responsibilityKey: 'mine',
    nextActionLabel: '选择加工商并发送询价',
    primaryAction: 'outsource_inquiry_send',
    tone: 'action',
  },
  pending_supplier_quote: {
    statusLabel: '等待加工商报价',
    responsibilityLabel: '等待加工商',
    responsibilityKey: 'waiting',
    nextActionLabel: '等待加工商报价，可在详情中查看报价进度',
    primaryAction: '',
    tone: 'waiting',
  },
  pending_final_price: {
    statusLabel: '报价超区间',
    responsibilityLabel: '我处理',
    responsibilityKey: 'mine',
    nextActionLabel: '填写成交价并提交下单审批',
    primaryAction: 'outsource_final_price',
    tone: 'urgent',
  },
  pending_order_approval: {
    statusLabel: '下单审批中',
    responsibilityLabel: '审批中',
    responsibilityKey: 'waiting',
    nextActionLabel: '等待下单审批通过',
    primaryAction: '',
    tone: 'waiting',
  },
  pending_processor_accept: {
    statusLabel: '等待加工商接单',
    responsibilityLabel: '等待加工商',
    responsibilityKey: 'waiting',
    nextActionLabel: '等待加工商确认接单',
    primaryAction: '',
    tone: 'waiting',
  },
  pending_match: {
    statusLabel: '待匹配加工商',
    responsibilityLabel: '系统处理中',
    responsibilityKey: 'waiting',
    nextActionLabel: '等待生成委外询价流程',
    primaryAction: '',
    tone: 'waiting',
  },
})

const RESPONSIBILITY_PRIORITY = Object.freeze({ exception: 0, mine: 1, waiting: 2, progress: 3 })

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

export function compactTodoBusinessNo(value, head = 18, tail = 8) {
  const source = text(value)
  if (!source || source.length <= head + tail + 1) return source
  return `${source.slice(0, head)}…${source.slice(-tail)}`
}

export function outsourceFlowPresentation(status, fallback = {}) {
  const key = text(status).toLowerCase()
  return {
    statusCode: key,
    statusLabel: '状态同步中',
    responsibilityLabel: '系统处理中',
    responsibilityKey: 'waiting',
    nextActionLabel: '刷新后查看最新流程状态',
    primaryAction: '',
    tone: 'waiting',
    ...(OUTSOURCE_FLOW_PRESENTATION[key] || {}),
    ...fallback,
  }
}

export function purchaseResponsibilityPresentation(statusLabel, tone = 'muted') {
  const label = text(statusLabel)
  if (/异常|拒单|转单|人工/.test(label) || tone === 'danger') {
    return { responsibilityLabel: '需人工处理', responsibilityKey: 'exception', tone: 'exception' }
  }
  if (/待领单|待拆单|待询价|待确认|待下单|待提交|待维护|报价已齐/.test(label)) {
    return { responsibilityLabel: '我处理', responsibilityKey: 'mine', tone: 'action' }
  }
  if (/待接单|等待|审批中|待.*审批|已询价|待报价/.test(label) || tone === 'accepting') {
    return { responsibilityLabel: /审批/.test(label) ? '审批中' : '等待他人', responsibilityKey: 'waiting', tone: 'waiting' }
  }
  return { responsibilityLabel: '进行中', responsibilityKey: 'progress', tone: 'progress' }
}

export function createPurchaseTodoCard(input = {}) {
  const domain = input.domain === 'outsource' ? 'outsource' : 'purchase'
  const projectLabel = text(input.projectLabel) || '未识别项目'
  const itemSummary = text(input.itemSummary)
  const businessNo = text(input.businessNo)
  const statusLabel = text(input.statusLabel) || '状态同步中'
  const responsibilityLabel = text(input.responsibilityLabel) || '系统处理中'
  const metrics = Array.isArray(input.metrics)
    ? input.metrics.filter((item) => item && text(item.label) && text(item.value)).slice(0, 3)
    : []
  return {
    ...input,
    key: text(input.key) || `${domain}:${businessNo || projectLabel}`,
    domain,
    domainLabel: text(input.domainLabel) || (domain === 'outsource' ? '委外采购' : '常规采购'),
    typeLabel: text(input.typeLabel) || (domain === 'outsource' ? '委外' : '采购'),
    projectLabel,
    itemSummary,
    title: itemSummary ? `${projectLabel} · ${itemSummary}` : projectLabel,
    businessNo,
    compactBusinessNo: compactTodoBusinessNo(businessNo),
    statusLabel,
    responsibilityLabel,
    responsibilityKey: text(input.responsibilityKey) || 'waiting',
    tone: text(input.tone) || 'waiting',
    nextActionLabel: text(input.nextActionLabel) || '打开查看当前任务',
    primaryAction: text(input.primaryAction),
    metrics,
    searchText: [
      projectLabel,
      itemSummary,
      businessNo,
      input.domainLabel,
      input.typeLabel,
      statusLabel,
      responsibilityLabel,
      input.supplierName,
      input.processorName,
      input.searchText,
    ].map(text).filter(Boolean).join(' ').toLowerCase(),
  }
}

function mergeMetrics(primary = [], incoming = []) {
  const result = []
  const labels = new Set()
  ;[...primary, ...incoming].forEach((item) => {
    const label = text(item?.label)
    const value = text(item?.value)
    if (!label || !value || labels.has(label)) return
    labels.add(label)
    result.push({ label, value })
  })
  return result.slice(0, 3)
}

export function mergePurchaseTodoCards(cards = []) {
  const byKey = new Map()
  cards.forEach((card) => {
    if (!card) return
    const identity = text(card.identityKey) || text(card.key)
    const current = byKey.get(identity)
    if (!current) {
      byKey.set(identity, card)
      return
    }
    byKey.set(identity, {
      ...card,
      ...current,
      raw: current.raw || card.raw,
      flow: current.flow || card.flow,
      pendingRow: current.pendingRow || card.pendingRow,
      primaryAction: current.primaryAction || card.primaryAction,
      metrics: mergeMetrics(current.metrics, card.metrics),
      searchText: `${current.searchText || ''} ${card.searchText || ''}`.trim(),
    })
  })
  return Array.from(byKey.values())
}

export function filterPurchaseTodoCards(cards = [], filters = {}) {
  const query = text(filters.query).toLowerCase()
  const domain = text(filters.domain || 'all')
  const responsibility = text(filters.responsibility || 'all')
  return cards.filter((card) => {
    if (domain !== 'all' && card.domain !== domain) return false
    if (responsibility !== 'all' && card.responsibilityKey !== responsibility) return false
    return !query || text(card.searchText).includes(query)
  })
}

export function sortPurchaseTodoCards(cards = []) {
  return [...cards].sort((left, right) => {
    const leftPriority = RESPONSIBILITY_PRIORITY[left.responsibilityKey] ?? 9
    const rightPriority = RESPONSIBILITY_PRIORITY[right.responsibilityKey] ?? 9
    if (leftPriority !== rightPriority) return leftPriority - rightPriority
    return text(left.title).localeCompare(text(right.title), 'zh-CN')
  })
}
