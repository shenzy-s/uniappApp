import { computed, ref } from 'vue'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { purchaseApprovalApi } from '../api/purchase/approval'
import { workOrderApi } from '../api/work/workOrder'
import { workbenchReminderAckApi } from '../api/common/workbenchReminderAck'
import { hasAnyPermission } from '../router/guard'

const SUPPRESS_KEY = 'workbench_pending_reminder_suppressed'

function getUniRuntime() {
  if (typeof uni !== 'undefined') return uni
  return globalThis?.uni || null
}

function getStorageSync(key) {
  const runtime = getUniRuntime()
  if (runtime?.getStorageSync) return runtime.getStorageSync(key)
  try {
    const value = globalThis?.localStorage?.getItem(key)
    if (value == null || value === '') return ''
    try { return JSON.parse(value) } catch (error) { return value }
  } catch (error) {
    return ''
  }
}

function setStorageSync(key, value) {
  const runtime = getUniRuntime()
  if (runtime?.setStorageSync) return runtime.setStorageSync(key, value)
  try {
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    globalThis?.localStorage?.setItem(key, text)
  } catch (error) {}
}

function removeStorageSync(key) {
  const runtime = getUniRuntime()
  if (runtime?.removeStorageSync) return runtime.removeStorageSync(key)
  try { globalThis?.localStorage?.removeItem(key) } catch (error) {}
}

const approvalItems = ref([])
const approvalTotal = ref(0)
const workOrderItems = ref([])
const workOrderTotal = ref(0)
const loading = ref(false)
const loaded = ref(false)
const lastLoadedAt = ref(0)
const errorMessage = ref('')
const suppressedSignature = ref(getStorageSync(SUPPRESS_KEY) || '')
const panelOpen = ref(false)

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function currentUserKey() {
  const user = getStorageSync(STORAGE_KEY_USER_INFO) || {}
  return user.userId || user.user_id || user.id || user.userName || user.username || 'guest'
}

function normalizeReminderKeyPart(value) {
  return String(value ?? '')
    .trim()
    .replace(/[|,]/g, '_')
}

function buildReminderItemKey(item = {}) {
  const raw = item.raw || {}
  const identity = (
    raw.id ??
    raw.orderNo ??
    raw.order_no ??
    raw.businessNo ??
    raw.business_no ??
    raw.taskId ??
    raw.task_id ??
    item.id ??
    item.title
  )
  const statusParts = [
    item.label,
    item.category,
    raw.status,
    raw.statusLabel,
    raw.status_label,
    raw.abnormalStatus,
    raw.abnormal_status,
    raw.rescheduleRequestStatus,
    raw.reschedule_request_status,
    raw.scheduleStatus,
    raw.schedule_status,
    raw.nodeName,
    raw.node_name,
  ]
  return [
    item.category || 'workbench',
    item.source || 'todo',
    identity,
    ...statusParts,
  ].map(normalizeReminderKeyPart).filter(Boolean).join(':')
}

function normalizeWorkOrderTodoLabel(item = {}) {
  if (Number(item.rescheduleRequestStatus ?? item.reschedule_request_status) === 1) return '待重排'
  if ([1, 2, 3, 4].includes(Number(item.abnormalStatus ?? item.abnormal_status))) return '异常'
  if (Number(item.scheduleStatus ?? item.schedule_status) === 0) return '待排产'
  if (Number(item.status) === 5) return '待质检'
  return '工单'
}

function normalizeWorkOrderTodoCategory(item = {}) {
  if ([1, 2, 3, 4].includes(Number(item.abnormalStatus ?? item.abnormal_status))) return 'abnormal'
  if (Number(item.status) === 5) return 'quality'
  return 'work_order'
}

function normalizeWorkOrderActivityText(item = {}) {
  if (Number(item.rescheduleRequestStatus ?? item.reschedule_request_status) === 1) return '等待排产调整'
  if ([1, 2, 3, 4].includes(Number(item.abnormalStatus ?? item.abnormal_status))) return '异常待处理'
  if (Number(item.scheduleStatus ?? item.schedule_status) === 0) return '等待排产'
  if (Number(item.status) === 5) return '等待质检'
  return '进入工单页面继续处理'
}

function normalizeWorkOrderRow(row = {}, index = 0) {
  const id = row.id ?? row.orderId ?? row.order_id ?? row.workOrderId ?? row.work_order_id
  const orderNo = row.orderNo ?? row.order_no
  const moldNo = row.moldNo ?? row.mold_no
  const partName = row.partName ?? row.part_name
  const partNo = row.partNo ?? row.part_no
  const label = normalizeWorkOrderTodoLabel(row)
  const category = normalizeWorkOrderTodoCategory(row)
  const stableKey = id || orderNo || [moldNo, partNo, partName, label, index].filter(Boolean).join('-')
  const detailPath = id ? `/pages/work-order-report/detail?id=${encodeURIComponent(id)}` : '/pages/work-order-report/index'
  return {
    id: `work-order-${stableKey || index}`,
    type: 'work_order',
    source: 'work_order',
    category,
    label,
    groupKey: 'workOrderItems',
    groupLabel: category === 'abnormal' ? '工单异常待处理' : category === 'quality' ? '工单待质检' : '生产工单待办',
    title: orderNo || partName || '工单待办',
    subtitle: [moldNo || '--', partName || partNo || '--'].filter(Boolean).join(' · '),
    badge: label,
    actionLabel: '去处理',
    appPath: detailPath,
    raw: {
      ...row,
      id,
      orderNo,
      moldNo,
      partName,
      partNo,
      activityText: normalizeWorkOrderActivityText(row),
    },
  }
}

function normalizeApprovalRow(row = {}) {
  const taskId = row.taskId ?? row.task_id
  const requestId = row.requestId ?? row.request_id
  const businessNo = row.businessNo ?? row.business_no
  const nodeName = row.nodeName ?? row.node_name
  return {
    id: `approval-${taskId || requestId || businessNo}`,
    type: 'approval',
    source: 'workflow',
    category: 'purchase',
    label: '审批',
    groupKey: 'approvalItems',
    groupLabel: '采购单待审批',
    title: row.title || businessNo || '采购申请待审批',
    subtitle: `采购申请 · ${nodeName || '采购主管审批'}`,
    badge: '审批',
    actionLabel: '审批',
    appPath: '/pages/purchase/approval/index',
    raw: {
      ...row,
      taskId,
      requestId,
      businessNo,
      nodeName,
      sourceMode: row.sourceMode ?? row.source_mode,
      createdAt: row.createdAt ?? row.created_at,
      expectedDate: row.expectedDate ?? row.expected_date,
    },
  }
}

const items = computed(() => [
  ...approvalItems.value,
  ...workOrderItems.value,
])
const total = computed(() => (approvalTotal.value + workOrderTotal.value) || items.value.length)
const firstItem = computed(() => items.value[0] || null)
const itemKeys = computed(() => items.value.map(buildReminderItemKey).filter(Boolean).sort())
const signature = computed(() => {
  return itemKeys.value.join('|')
})
const visible = computed(() => total.value > 0 && signature.value !== suppressedSignature.value)
const bannerVisible = computed(() => visible.value)

export function useWorkbenchReminderStore() {
  function markCurrentSuppressed(currentSignature = signature.value, currentItemKeys = itemKeys.value) {
    if (!currentSignature) return
    panelOpen.value = false
    suppressedSignature.value = currentSignature
    setStorageSync(SUPPRESS_KEY, currentSignature)
    setStorageSync(`${SUPPRESS_KEY}_items:${currentUserKey()}`, JSON.stringify({
      signature: currentSignature,
      itemKeys: currentItemKeys,
      acknowledgedAt: new Date().toISOString(),
    }))
  }

  async function syncRemoteAcknowledgement() {
    const currentSignature = signature.value
    const currentItemKeys = itemKeys.value
    if (!currentSignature || suppressedSignature.value === currentSignature) return false

    const response = await workbenchReminderAckApi.get(currentSignature, currentItemKeys)
    const acknowledged = response.code === API_CODE_SUCCESS && Boolean(response.data?.acknowledged)
    if (acknowledged) {
      markCurrentSuppressed(currentSignature, currentItemKeys)
    }
    return acknowledged
  }

  async function refresh(options = {}) {
    const force = options.force === true
    const now = Date.now()
    const canLoadApproval = hasAnyPermission(['purchase:approval:list', 'purchase:approval:approve'])
    const canLoadWorkOrder = hasAnyPermission(['production:workOrder:list'])

    if (!canLoadApproval && !canLoadWorkOrder) {
      approvalItems.value = []
      approvalTotal.value = 0
      workOrderItems.value = []
      workOrderTotal.value = 0
      loaded.value = true
      errorMessage.value = ''
      return false
    }

    if (!force && loading.value) return false
    if (!force && lastLoadedAt.value && now - lastLoadedAt.value < 30000) return true

    loading.value = true
    errorMessage.value = ''
    try {
      const [approvalRes, workOrderRes] = await Promise.all([
        canLoadApproval
          ? purchaseApprovalApi.listTodo({ pageNum: 1, pageSize: 8 })
          : Promise.resolve({ code: API_CODE_SUCCESS, rows: [], total: 0 }),
        canLoadWorkOrder
          ? workOrderApi.overview({ period_type: 'today' })
          : Promise.resolve({ code: API_CODE_SUCCESS, data: { todoItems: [] } }),
      ])

      approvalItems.value = approvalRes.code === API_CODE_SUCCESS
        ? toArray(approvalRes.rows).map(normalizeApprovalRow)
        : []
      approvalTotal.value = approvalRes.code === API_CODE_SUCCESS
        ? Number(approvalRes.total ?? approvalItems.value.length) || approvalItems.value.length
        : 0

      const workOrderData = workOrderRes?.data || {}
      const workOrderTodoRows = toArray(workOrderData.todoItems)
      workOrderItems.value = workOrderTodoRows.map(normalizeWorkOrderRow)
      workOrderTotal.value = workOrderItems.value.length

      await syncRemoteAcknowledgement()
      loaded.value = true
      lastLoadedAt.value = Date.now()
      return true
    } catch (error) {
      errorMessage.value = error?.message || '加载待处理提醒失败'
      return false
    } finally {
      loading.value = false
    }
  }

  async function suppressCurrent() {
    const currentSignature = signature.value
    const currentItemKeys = itemKeys.value
    if (!currentSignature) return false

    markCurrentSuppressed(currentSignature, currentItemKeys)
    await workbenchReminderAckApi.acknowledge(currentSignature, currentItemKeys)
    return true
  }

  function clearSuppress() {
    suppressedSignature.value = ''
    removeStorageSync(SUPPRESS_KEY)
  }

  function openPanel() {
    panelOpen.value = true
  }

  function closePanel() {
    panelOpen.value = false
  }

  function clear() {
    approvalItems.value = []
    approvalTotal.value = 0
    workOrderItems.value = []
    workOrderTotal.value = 0
    loaded.value = false
    lastLoadedAt.value = 0
    errorMessage.value = ''
  }

  return {
    approvalItems,
    approvalTotal,
    workOrderItems,
    workOrderTotal,
    items,
    itemKeys,
    total,
    firstItem,
    visible,
    bannerVisible,
    panelOpen,
    loading,
    loaded,
    errorMessage,
    refresh,
    suppressCurrent,
    clearSuppress,
    openPanel,
    closePanel,
    clear,
  }
}
