<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="timelineRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="200"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :loading-more-enabled="false"
      :hide-empty-view="true"
      @query="queryWorkbench"
    >
      <view class="workspace">
        <view class="panel query-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">查询对象</text>
              <text class="panel-subtitle">模具 + 零件定位异常状态</text>
            </view>
            <text class="pill success">模具 + 零件</text>
          </view>
          <view class="query-form">
            <view class="field-row">
              <text>项目号</text>
              <input v-model="queryForm.projectNo" class="field-input" placeholder="可选" />
            </view>
            <view class="field-row">
              <text>模具号</text>
              <input v-model="queryForm.moldNo" class="field-input" placeholder="请输入模具号" />
            </view>
            <view class="field-row">
              <text>零件号</text>
              <input v-model="queryForm.partNo" class="field-input" placeholder="请输入零件号" />
            </view>
            <button class="primary-btn" :disabled="loading" @click="searchState">查询状态</button>
          </view>
        </view>

        <view v-if="exceptionsMayBeTruncated" class="limit-warning">
          <uni-icons type="info" size="16" color="#b45309" />
          <text>已显示最近 {{ EXCEPTION_LIST_LIMIT }} 条异常，接口未返回总数，可能还有更早记录；请填写项目号、模具号或零件号缩小范围。</text>
        </view>

        <view class="panel status-pack-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">当前状态包</text>
              <text class="panel-subtitle">查询后生成业务状态与处理建议</text>
            </view>
            <text :class="partState.currentExceptionStatus === '异常中' ? 'pill danger' : 'pill success'">
              {{ partState.currentExceptionStatus || '未查询' }}
            </text>
          </view>
          <view class="status-list">
            <view class="status-row">
              <text>主状态：{{ partState.currentMainStatus || '待查询' }}</text>
              <text>{{ statusPackText }}</text>
            </view>
            <view class="status-row">
              <text>业务阶段：{{ partState.currentBusinessStage || '-' }}</text>
              <text>{{ partState.currentOwnerDept || '查询后判断责任部门' }}</text>
            </view>
            <view class="status-row">
              <text>是否排产：{{ partState.needPlan ? '需要排产' : '暂不排产' }}</text>
              <text>未确认整修、返修或占用生产资源前，不自动进入排产。</text>
            </view>
            <view class="status-row">
              <text>处理建议：先查证据</text>
              <text>{{ firstSuggestion }}</text>
            </view>
          </view>
        </view>

        <view class="panel current-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">零件当前位置</text>
              <text class="panel-subtitle">同步电脑端异常中心定位结果</text>
            </view>
            <text class="pill muted">{{ partState.currentMainStatus || '等待查询' }}</text>
          </view>
          <text class="current-title">{{ partState.currentMainStatus || '待查询' }}</text>
          <view class="tag-line">
            <text class="pill danger" v-if="partState.currentExceptionStatus === '异常中'">异常状态：待核验</text>
            <text class="pill warning">正常阶段：{{ partState.currentBusinessStage || '待识别' }}</text>
            <text class="pill success">排产结论：{{ partState.needPlan ? '待确认' : '暂不进入' }}</text>
          </view>
          <view class="metric-grid">
            <view class="metric-item">
              <text>异常数量</text>
              <text>{{ quantityText(partState.quantitySummary?.abnormalQty, partState.quantitySummary?.unit) }}</text>
            </view>
            <view class="metric-item">
              <text>未确认数量</text>
              <text>{{ quantityText(partState.quantitySummary?.unknownQty, '条') }}</text>
            </view>
            <view class="metric-item">
              <text>来源明细</text>
              <text>{{ displaySourceBuckets.length }} 条</text>
            </view>
          </view>
          <view class="node-grid">
            <view v-for="node in statusNodes" :key="node.key" :class="['node-card', node.active ? 'active' : '']">
              <text>{{ node.title }}</text>
              <text>{{ node.desc }}</text>
            </view>
          </view>
          <view class="evidence-grid">
            <view class="evidence-item">
              <text>来源系统</text>
              <text>{{ currentSourceLabel }}</text>
            </view>
            <view class="evidence-item">
              <text>责任部门</text>
              <text>{{ partState.currentOwnerDept || currentOwnerDept || '-' }}</text>
            </view>
            <view class="evidence-item">
              <text>异常入口</text>
              <text>{{ currentExceptionDoc }}</text>
            </view>
            <view class="evidence-item">
              <text>升级条件</text>
              <text>确认补做、返修或修模改模</text>
            </view>
          </view>
        </view>

        <view v-if="currentException" class="panel quality-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">品质异常处理</text>
              <text class="panel-subtitle">{{ currentQualityRepairId ? `当前节点：${qualityNodeLabel(currentException.currentNode || currentException.current_node || currentException.subStatus || currentException.sub_status)}` : '该异常尚未关联品质处理单' }}</text>
            </view>
            <text class="pill primary">{{ currentQualityRepairId ? '已关联' : '待生成' }}</text>
          </view>
          <button v-if="currentQualityRepairId" class="primary-btn" @click="openQualityRepair(currentException, currentQualityRepairId)">进入品质异常处理</button>
          <button v-else-if="canEnsureQualityDispatch" class="primary-btn" :disabled="qualitySaving" @click="ensureQualityDispatch(currentException)">{{ qualitySaving ? '正在生成…' : '生成品质异常处理单' }}</button>
          <text v-else class="quality-readonly-tip">仅品质人员可补生成品质异常处理单。</text>
        </view>

        <view class="panel source-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">异常来源总览</text>
              <text class="panel-subtitle">覆盖设计、采购、仓库、委外、生产等入口</text>
            </view>
            <text class="pill warning">全入口</text>
          </view>
          <view class="source-grid">
            <view v-for="item in sourceCards" :key="item.key" :class="['source-card', item.hit ? 'hit' : '']">
              <view>
                <text>{{ item.title }}</text>
                <text>{{ item.desc }}</text>
              </view>
              <text v-if="item.count" class="source-count">{{ item.count }}</text>
            </view>
          </view>
        </view>

        <view class="panel docs-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">关联单据</text>
              <text class="panel-subtitle">查询后显示证据链</text>
            </view>
            <text class="pill primary">证据链</text>
          </view>
          <view v-if="partState.relatedDocs?.length" class="doc-list">
            <view v-for="item in partState.relatedDocs" :key="`${item.docType}-${item.docNo}`" class="doc-card">
              <text>{{ item.docTypeLabel || item.docType }}</text>
              <text>{{ item.docNo || '-' }}</text>
              <text>{{ item.statusLabel || '-' }}</text>
            </view>
          </view>
          <view v-else class="empty-box">
            <uni-icons type="folder-add" size="34" color="#cbd5e1" />
            <text>查询后显示关联单据</text>
          </view>
        </view>

        <view class="panel history-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">历史轨迹</text>
              <text class="panel-subtitle">按时间线展示异常、单据和处理记录</text>
            </view>
            <text class="pill primary">时间线</text>
          </view>
          <view v-if="timelineRows.length" class="timeline-list">
            <view v-for="item in timelineRows" :key="`${item.eventType}-${item.eventTime}-${item.id || ''}`" class="timeline-card">
              <view class="timeline-dot"></view>
              <view class="timeline-main">
                <view class="timeline-head">
                  <text>{{ traceEventLabel(item) }}</text>
                  <text>{{ formatTime(item.eventTime) }}</text>
                </view>
                <text class="timeline-title">{{ item.eventName || traceEventLabel(item) }}</text>
                <text class="timeline-desc">{{ item.content || item.description || item.statusLabel || '-' }}</text>
                <text v-if="item.relatedDocNo" class="timeline-doc">{{ item.relatedDocNo }}</text>
              </view>
            </view>
          </view>
          <view v-else class="empty-box">
            <uni-icons type="info" size="34" color="#cbd5e1" />
            <text>查询后显示轨迹</text>
          </view>
        </view>
      </view>
      <view class="page-bottom-space"></view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onReady, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { EXCEPTION_LIST_LIMIT, exceptionApi } from '../api/quality/exception'
import { authGuard, hasAnyRole } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../../utils/repairNavigation'

const ACCESS_PERMISSIONS = ['production:exception:list', 'production:exception:query', 'ai:procurementConversation:qualityUser']

const toast = useToast()
const paging = ref(null)
const loading = ref(false)
const qualitySaving = ref(false)
const ready = ref(false)
const timelineRows = ref([])
const exceptions = ref([])
const exceptionsMayBeTruncated = ref(false)

const queryForm = reactive({
  projectNo: '',
  moldNo: '',
  partNo: '',
  exceptionId: '',
})

const partState = reactive({
  projectNo: '',
  moldNo: '',
  partNo: '',
  currentMainStatus: '',
  currentBusinessStage: '',
  currentExceptionStatus: '',
  currentOwnerDept: '',
  lastRelatedDocType: '',
  lastRelatedDocNo: '',
  drawingNo: '',
  drawingVersion: '',
  needPlan: 0,
  history: [],
  relatedDocs: [],
  exceptionHits: [],
  quantitySummary: {},
  sourceBuckets: [],
  agentSuggestions: [],
})

const sourceDefinitions = [
  { key: 'design', title: '设计异常 / 设变', desc: '图纸修改、版本变更、资料交更' },
  { key: 'purchase', title: '采购异常', desc: '未下单、交期、供应商、订单版本' },
  { key: 'material', title: '原材料异常', desc: '材质、规格、数量、质量' },
  { key: 'hardware', title: '五金件异常', desc: '齐套率、料号、库存占用' },
  { key: 'warehouse', title: '仓库签收异常', desc: '送货数量、签收、入库复核' },
  { key: 'outsourcing', title: '委外异常', desc: '供应商加工、图纸、材料、延期' },
  { key: 'quality', title: '内部质量异常', desc: '品质判定、让步接收、损失追溯' },
  { key: 'production', title: '加工异常', desc: '工单挂起、派回、工序问题' },
  { key: 'assembly', title: '装配异常', desc: '装配失败、缺件、返修' },
  { key: 'trial', title: '试模异常', desc: '试模失败、整修、改模评估' },
  { key: 'scrap_rework', title: '零件报废 / 返修', desc: '重下达、返修插单、资源校验' },
  { key: 'manual', title: '人工跟进', desc: '沟通、扣费、延期统计' },
]

const currentException = computed(() => partState.exceptionHits?.[0] || exceptions.value?.[0] || null)
const currentQualityRepairId = computed(() => currentException.value?.repairOrderId ?? currentException.value?.repair_order_id ?? '')
const canEnsureQualityDispatch = computed(() => hasAnyRole(['quality_user', 'quality', 'qc', 'qc_user', 'inspector', 'entrust_quality_user', 'admin']))
const currentOwnerDept = computed(() => currentException.value?.ownerDept || '')
const currentSourceLabel = computed(() => currentException.value?.sourceTypeLabel || currentException.value?.sourceType || '待识别')
const currentExceptionDoc = computed(() => {
  if (partState.lastExceptionId) return `EX-${partState.lastExceptionId}`
  return [partState.lastRelatedDocType, partState.lastRelatedDocNo].filter(Boolean).join(' / ') || '查询后显示'
})
const firstSuggestion = computed(() => partState.agentSuggestions?.[0]?.description || currentException.value?.agentSuggestion || '先核对采购单、图纸版本、供应商回传和到货通知。')
const statusPackText = computed(() => {
  if (!partState.currentMainStatus) return '输入模具号和零件号后生成状态包'
  return `上一正常状态为“${partState.currentBusinessStage || '待识别'}”，当前按证据判断。`
})
const statusNodes = computed(() => {
  const docs = partState.relatedDocs || []
  const hasDoc = (type) => docs.some((item) => item.docType === type)
  return [
    { key: 'design', title: '设计清单', desc: partState.drawingNo || '查询图纸版本', active: Boolean(partState.drawingNo || partState.drawingVersion) },
    { key: 'purchase', title: '采购下单', desc: partState.latestPurchaseStatus || '待查采购单', active: hasDoc('purchase_order') },
    { key: 'delivery', title: '物流在途', desc: partState.latestDeliveryNo || '待查到货通知', active: hasDoc('supplier_delivery') },
    { key: 'exception', title: '异常核验', desc: currentException.value?.subStatus || '检查异常命中', active: Boolean(currentException.value) },
    { key: 'stock', title: '入库复核', desc: statusText(partState.latestDeliveryArrivalStatus) || '等待异常结论', active: partState.currentBusinessStage === '仓库' },
    { key: 'schedule', title: '排产执行', desc: partState.workOrderNo || '未形成资源任务', active: hasDoc('work_order') },
  ]
})
const sourceCards = computed(() => {
  const counts = {}
  const qtyMap = {}
  ;(partState.sourceBuckets || []).forEach((item) => {
    const key = item.sourceType || 'manual'
    counts[key] = (counts[key] || 0) + 1
    const qty = Number(item.qty)
    if (Number.isFinite(qty)) qtyMap[key] = (qtyMap[key] || 0) + qty
  })
  exceptions.value.forEach((item) => {
    const key = item.sourceType || item.source_type || 'manual'
    if (!counts[key]) counts[key] = 1
  })
  return sourceDefinitions.map((item) => ({
    ...item,
    count: qtyMap[item.key] ? `${Number(qtyMap[item.key].toFixed(3))}件` : counts[item.key] || 0,
    hit: Boolean(counts[item.key]) || currentException.value?.sourceType === item.key,
  }))
})
const displaySourceBuckets = computed(() => {
  const grouped = new Map()
  ;(partState.sourceBuckets || []).forEach((item) => {
    const key = [item.sourceType || '', item.sourceTypeLabel || '', item.relatedDocNo || '', item.status || '', item.statusLabel || ''].join('|')
    const existing = grouped.get(key)
    const qty = Number(item.qty)
    if (existing) {
      if (Number.isFinite(qty)) existing.qty = Number(existing.qty || 0) + qty
      existing.count += 1
      return
    }
    grouped.set(key, { ...item, key, qty: Number.isFinite(qty) ? qty : item.qty, count: 1 })
  })
  return Array.from(grouped.values())
})

onLoad((query = {}) => {
  authGuard(ACCESS_PERMISSIONS)
  queryForm.projectNo = query.projectNo || ''
  queryForm.moldNo = query.moldNo || ''
  queryForm.partNo = query.partNo || ''
  queryForm.exceptionId = query.exceptionId || query.id || ''
})

onReady(() => {
  ready.value = true
  refresh()
})

onShow(() => {
  if (ready.value && !loading.value) refresh()
})

function refresh() {
  paging.value?.reload ? paging.value.reload(true) : queryWorkbench()
}

function searchState() {
  if (!queryForm.moldNo && !queryForm.partNo && !queryForm.exceptionId) {
    toast.showErrorToast('请至少输入模具号或零件号')
    return
  }
  refresh()
}

function qualityNodeLabel(value) {
  return {
    pending_quality_dispatch: '待品质分发',
    pending_solution: '待填写解决方法',
    pending_parallel_processing: '并行处理中',
    pending_supplier_collaboration: '供应商协同中',
    pending_reporter_confirm: '待上报方确认',
    pending_quality_archive: '待品质归档',
    archive: '已归档',
    archived: '已归档',
    closed: '已关闭',
  }[value] || value || '待刷新'
}

function openQualityRepair(item = {}, linkedRepairId = currentQualityRepairId.value) {
  if (!linkedRepairId) return toast.showErrorToast('该异常尚未关联品质处理单')
  const target = resolveRepairMobilePath({
    flowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairId: linkedRepairId,
    repairNo: item.repairNo ?? item.repair_no,
    exceptionId: item.id || queryForm.exceptionId,
    autoOpen: 1,
    from: 'exception-center',
  })
  uni.navigateTo({ url: target.url })
}

async function ensureQualityDispatch(item = {}) {
  const id = Number(item.id || queryForm.exceptionId || 0)
  if (!id || qualitySaving.value) return
  if (!canEnsureQualityDispatch.value) return toast.showToast('仅品质人员可生成品质异常处理单')
  qualitySaving.value = true
  try {
    const response = await exceptionApi.ensureQualityDispatch(id)
    const result = response?.data || response?.result || response || {}
    const linkedRepairId = result.repairOrderId ?? result.repair_order_id
    toast.showToast(result.created ? '品质异常处理单已生成' : '品质异常处理单已关联')
    await queryWorkbench(1)
    if (linkedRepairId) openQualityRepair(item, linkedRepairId)
    else toast.showErrorToast('接口未返回品质处理单 ID，请刷新后重试')
  } catch (error) {
    toast.showErrorToast(error?.message || '生成品质异常处理单失败')
  } finally {
    qualitySaving.value = false
  }
}

async function queryWorkbench(pageNo = 1) {
  if (loading.value) return
  loading.value = true
  try {
    if (queryForm.exceptionId) {
      const detailRes = await exceptionApi.centerDetail(queryForm.exceptionId)
      const detail = detailRes.data || detailRes || {}
      Object.assign(partState, detail.partState || {})
      exceptions.value = detail.exceptionHits || detail.partState?.exceptionHits || []
      exceptionsMayBeTruncated.value = false
    } else if (queryForm.moldNo || queryForm.partNo) {
      const stateRes = await exceptionApi.getPartState({
        projectNo: queryForm.projectNo || undefined,
        moldNo: queryForm.moldNo || undefined,
        partNo: queryForm.partNo || undefined,
      })
      Object.assign(partState, stateRes.data || {})
      await loadExceptions()
    } else {
      resetPartState()
      await loadExceptions()
    }
    const rows = mergedHistory()
    timelineRows.value = rows
    paging.value?.complete?.(rows)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载异常中心失败')
    paging.value?.complete?.([])
  } finally {
    loading.value = false
  }
}

async function loadExceptions() {
  const response = await exceptionApi.centerList({
    keyword: queryForm.projectNo || undefined,
    moldNo: queryForm.moldNo || undefined,
    partNo: queryForm.partNo || undefined,
    limit: EXCEPTION_LIST_LIMIT,
  })
  exceptions.value = response.rows || []
  const rawTotal = response.total ?? response.count
  exceptionsMayBeTruncated.value = rawTotal !== undefined && rawTotal !== null
    ? Number(rawTotal) > exceptions.value.length
    : exceptions.value.length >= EXCEPTION_LIST_LIMIT
}

function resetPartState() {
  Object.assign(partState, {
    projectNo: '',
    moldNo: '',
    partNo: '',
    currentMainStatus: '',
    currentBusinessStage: '',
    currentExceptionStatus: '',
    currentOwnerDept: '',
    lastRelatedDocType: '',
    lastRelatedDocNo: '',
    needPlan: 0,
    history: [],
    relatedDocs: [],
    exceptionHits: [],
    quantitySummary: {},
    sourceBuckets: [],
    agentSuggestions: [],
  })
}

function mergedHistory() {
  return [...(partState.history || [])].slice(0, 30).sort((a, b) => String(a.eventTime || '').localeCompare(String(b.eventTime || '')))
}

function traceEventLabel(row) {
  return {
    created: '异常建立',
    accepted: '异常受理',
    route: '异常分流',
    assign: '责任指派',
    process: '处理记录',
    progress: '处理进展',
    close: '异常关闭',
    create_repair_order: '转整修单',
    auto_schedule: '自动排产通知',
    exception: '异常命中',
    work_order: '生产工单',
    repair_order: '整修单',
  }[row?.eventType] || row?.eventName || '状态记录'
}

function statusText(value) {
  return {
    open: '待处理',
    processing: '处理中',
    closed: '已关闭',
    pending_arrival_confirm: '待到货确认',
    abnormal: '异常中',
  }[value] || value || ''
}

function quantityText(value, unit = '件') {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return `${value}${unit || ''}`
  return `${Number(number.toFixed(3))}${unit || ''}`
}

function formatTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); background:#f4f7fb; overflow:hidden; }
.page-paging { height:100%; }
.workspace { padding:20rpx 24rpx 0; }
.panel { margin-bottom:20rpx; padding:22rpx; border:2rpx solid #dbe5f1; border-radius:20rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.limit-warning { display:flex; align-items:flex-start; margin-bottom:20rpx; padding:16rpx 18rpx; border:1rpx solid #fbbf24; border-radius:8rpx; background:#fffbeb; color:#92400e; font-size:22rpx; line-height:1.5; }
.limit-warning text { flex:1; min-width:0; margin-left:10rpx; }
.panel-head { display:flex; align-items:flex-start; justify-content:space-between; }
.panel-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.35; font-weight:900; }
.panel-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.pill { flex:0 0 auto; padding:7rpx 14rpx; border-radius:999rpx; background:#f8fafc; color:#64748b; font-size:22rpx; font-weight:800; }
.pill.success { background:#ecfdf5; color:#059669; }
.pill.danger { background:#fff1f2; color:#e11d48; }
.pill.warning { background:#fff7ed; color:#ea580c; }
.pill.primary { background:#eff6ff; color:#2563eb; }
.pill.muted { background:#f8fafc; color:#64748b; }
.query-form { margin-top:20rpx; }
.field-row { display:flex; align-items:center; margin-top:14rpx; }
.field-row text { width:112rpx; color:#334155; font-size:25rpx; font-weight:800; }
.field-input { flex:1; height:72rpx; padding:0 18rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; background:#fff; box-sizing:border-box; font-size:25rpx; }
.primary-btn { width:100%; height:76rpx; margin-top:18rpx; border-radius:16rpx; background:#2f7df6; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.quality-readonly-tip { display:block; margin-top:16rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.status-list { margin-top:18rpx; }
.status-row { padding:18rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.status-row + .status-row { margin-top:12rpx; }
.status-row text:first-child { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.status-row text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.current-title { display:block; margin-top:18rpx; color:#0f172a; font-size:50rpx; line-height:1.2; font-weight:900; }
.tag-line { display:flex; flex-wrap:wrap; margin-top:14rpx; }
.tag-line .pill { margin-right:10rpx; margin-bottom:10rpx; }
.metric-grid,.node-grid,.evidence-grid,.source-grid { display:flex; flex-wrap:wrap; margin-top:18rpx; }
.metric-item,.node-card,.evidence-item { width:32%; min-height:100rpx; margin-right:2%; margin-bottom:12rpx; padding:16rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; box-sizing:border-box; background:#fff; }
.metric-item:nth-child(3n),.node-card:nth-child(3n),.evidence-item:nth-child(3n) { margin-right:0; }
.metric-item text:first-child,.node-card text:first-child,.evidence-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.metric-item text:last-child,.node-card text:last-child,.evidence-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-all; }
.node-card.active { background:#ecfeff; border-color:#67e8f9; }
.source-card { position:relative; width:49%; min-height:132rpx; margin-right:2%; margin-bottom:14rpx; padding:18rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; box-sizing:border-box; background:#fff; }
.source-card:nth-child(2n) { margin-right:0; }
.source-card.hit { background:#fff7ed; border-color:#fdba74; }
.source-card text:first-child { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.source-card text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.source-card text.source-count { position:absolute; top:12rpx; right:12rpx; min-width:34rpx; height:34rpx; padding:0 8rpx; border-radius:999rpx; background:#ef4444; color:#ffffff !important; font-size:20rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.doc-card { padding:18rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; }
.doc-card + .doc-card { margin-top:12rpx; }
.doc-card text { display:block; color:#64748b; font-size:23rpx; }
.doc-card text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.doc-card text + text { margin-top:6rpx; }
.empty-box { min-height:150rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.empty-box text { margin-top:8rpx; }
.timeline-card { position:relative; display:flex; padding:0 0 22rpx 28rpx; }
.timeline-dot { position:absolute; left:4rpx; top:10rpx; width:14rpx; height:14rpx; border-radius:50%; background:#2f7df6; }
.timeline-card::before { content:''; position:absolute; left:10rpx; top:24rpx; bottom:0; width:2rpx; background:#dbe5f1; }
.timeline-main { flex:1; min-width:0; padding:18rpx; border:1rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.timeline-head { display:flex; justify-content:space-between; color:#64748b; font-size:22rpx; }
.timeline-title { display:block; margin-top:8rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.timeline-desc,.timeline-doc { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.page-bottom-space { height:calc(48rpx + env(safe-area-inset-bottom)); }
button::after { border:0; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
