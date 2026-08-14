<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="rows"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="10"
      :refresher-enabled="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多使用记录"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view>
            <text class="page-title">闲置料使用核查</text>
            <text class="page-subtitle">核对闲置料使用决策、抵扣数量和实际审批链</text>
          </view>
          <view class="summary-badge">
            <text>{{ total || rows.length }}</text>
            <text>条</text>
          </view>
        </view>

        <view v-if="statementMonth" class="scope-tip">
          <uni-icons type="calendar" size="17" color="#2563eb" />
          <text>当前按对账月份 {{ statementMonth }} 核查</text>
        </view>

        <view class="query-toolbar">
          <uni-search-bar
            v-model="filter.materialKeyword"
            class="search-bar"
            radius="18"
            placeholder="闲置编号、物料、材质或规格"
            cancel-button="none"
            bg-color="#ffffff"
            @confirm="handleSearch"
            @clear="handleSearch"
          />
          <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
            <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" />
            <text>{{ activeFilterCount ? `筛选 ${activeFilterCount}` : '筛选' }}</text>
          </button>
        </view>

        <view class="record-tip">
          <uni-icons type="info" size="17" color="#2563eb" />
          <text>每条记录对应一次“使用全部/使用部分”决策；审批链只展示实际处理记录。</text>
        </view>
      </view>

      <view v-if="showEmpty" class="empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无闲置料使用记录</text>
        <text class="empty-desc">请调整操作时间或筛选条件后重试</text>
      </view>

      <view v-else class="record-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="record-card" @click="openDetail(item)">
          <view class="card-head">
            <view>
              <text class="scrap-no">{{ displayText(item.scrapNo, '未生成闲置编号') }}</text>
              <text class="operation-time">{{ dateTimeText(item.operationTime) }}</text>
            </view>
            <view class="tag-row">
              <text :class="decisionClass(item.decision)">{{ decisionText(item.decision) }}</text>
              <text :class="statusClass(item.status)">{{ statusText(item.status) }}</text>
            </view>
          </view>

          <text class="material-text">{{ materialText(item) }}</text>

          <view class="quantity-grid">
            <view><text>使用数量</text><text>{{ numberText(item.usedQuantity) }}</text></view>
            <view><text>抵扣后采购</text><text>{{ numberText(item.purchaseQuantityAfterDeduction) }}</text></view>
          </view>

          <view class="facts-grid">
            <view><text>模具号</text><text>{{ displayText(item.moldNo) }}</text></view>
            <view><text>设计申请号</text><text>{{ displayText(item.requestNo) }}</text></view>
            <view><text>设计上传人</text><text>{{ displayText(item.designerUploaderName) }}</text></view>
            <view><text>实际操作人</text><text>{{ displayText(item.decisionOperatorName) }}</text></view>
          </view>

          <view class="card-foot">
            <text>{{ displayText(item.approvalSummary, '暂无审批摘要') }}</text>
            <text>查看追溯 ›</text>
          </view>
        </view>
      </view>

      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel filter-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选使用记录</text>
            <text class="popup-subtitle">筛选规则和数据字段与网页端一致</text>
          </view>
          <button class="close-btn" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>

        <scroll-view scroll-y class="filter-scroll">
          <view class="field-block">
            <text class="field-label">操作开始时间</text>
            <uni-easyinput v-model="filter.operationStart" placeholder="YYYY-MM-DD HH:mm:ss" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="field-label">操作结束时间</text>
            <uni-easyinput v-model="filter.operationEnd" placeholder="YYYY-MM-DD HH:mm:ss" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="field-label">决策</text>
            <uni-data-checkbox v-model="filter.decision" mode="button" :localdata="decisionOptions" selected-color="#2563eb" />
          </view>
          <view class="field-block">
            <text class="field-label">当前状态</text>
            <uni-data-checkbox v-model="filter.status" mode="button" :localdata="statusOptions" selected-color="#2563eb" />
          </view>
          <view class="field-block">
            <text class="field-label">实际操作人</text>
            <picker :range="userOptionLabels" :value="userPickerIndex('decisionOperatorUserId')" @change="selectUser('decisionOperatorUserId', $event)">
              <view class="picker-field">{{ selectedUserLabel('decisionOperatorUserId') }}<uni-icons type="right" size="16" color="#94a3b8" /></view>
            </picker>
          </view>
          <view class="field-block">
            <text class="field-label">设计上传人</text>
            <picker :range="userOptionLabels" :value="userPickerIndex('designerUploaderUserId')" @change="selectUser('designerUploaderUserId', $event)">
              <view class="picker-field">{{ selectedUserLabel('designerUploaderUserId') }}<uni-icons type="right" size="16" color="#94a3b8" /></view>
            </picker>
          </view>
          <view class="field-block">
            <text class="field-label">模具号</text>
            <uni-easyinput v-model="filter.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="field-label">设计申请号</text>
            <uni-easyinput v-model="filter.requestNo" placeholder="请输入设计申请号" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="popup-actions">
          <button class="ghost-btn" @click="resetFilter">重置</button>
          <button class="primary-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">闲置料使用追溯</text>
            <text class="popup-subtitle">{{ displayText(detail.scrapNo) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="close-btn" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detail.associationStatus === 'historical_association_missing'" class="warning-card">
            历史关联缺失：保留闲置料决策，但无法关联原设计申请或审批链。
          </view>
          <view v-if="detailLoading" class="loading-card">正在加载追溯详情...</view>
          <template v-else>
            <view class="detail-section">
              <text class="section-title">使用信息</text>
              <view class="detail-grid">
                <view><text>闲置料编号</text><text>{{ displayText(detail.scrapNo) }}</text></view>
                <view><text>当前状态</text><text>{{ statusText(detail.status) }}</text></view>
                <view class="span-two"><text>物料信息</text><text>{{ materialText(detail) }}</text></view>
                <view><text>形成原因</text><text>{{ formationText(detail) }}</text></view>
                <view><text>追溯结果</text><text>{{ displayText(detail.traceResult) }}</text></view>
                <view><text>决策</text><text>{{ decisionText(detail.decision) }}</text></view>
                <view><text>操作时间</text><text>{{ dateTimeText(detail.operationTime) }}</text></view>
                <view><text>使用数量</text><text>{{ numberText(detail.usedQuantity) }}</text></view>
                <view><text>抵扣后采购</text><text>{{ numberText(detail.purchaseQuantityAfterDeduction) }}</text></view>
                <view><text>模具号</text><text>{{ displayText(detail.moldNo) }}</text></view>
                <view><text>设计申请号</text><text>{{ displayText(detail.requestNo) }}</text></view>
                <view><text>设计上传人</text><text>{{ displayText(detail.designerUploaderName) }}</text></view>
                <view><text>上传账号</text><text>{{ displayText(detail.designerUploaderAccount) }}</text></view>
                <view><text>实际操作人</text><text>{{ displayText(detail.decisionOperatorName) }}</text></view>
                <view><text>审批状态</text><text>{{ displayText(detail.approvalSummary) }}</text></view>
              </view>
            </view>

            <view class="detail-section">
              <text class="section-title">审批链</text>
              <view v-if="!detailApprovalChain.length" class="mini-empty">暂无可关联的审批记录</view>
              <view v-for="(node, index) in detailApprovalChain" :key="approvalKey(node, index)" class="approval-card">
                <view><text>{{ displayText(node.nodeName, '审批节点') }}</text><text>{{ approvalActionText(node) }}</text></view>
                <text>实际审批人：{{ displayText(node.approverName) }}</text>
                <text>处理时间：{{ dateTimeText(node.actionTime) }}</text>
                <text>意见：{{ displayText(node.comment) }}</text>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { reconcileStatementApi } from '../api/reconcile/statement'
import { userApi } from '../api/system/user'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['material:scrap:query']
const PAGE_SIZE = 10

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const initialized = ref(false)
const loading = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const rows = ref([])
const total = ref(0)
const statementMonth = ref('')
const users = ref([])
const detail = ref({})
const detailLoading = ref(false)
const defaultRange = ref({ operationStart: '', operationEnd: '' })

const filter = reactive(defaultFilter())
const decisionOptions = [
  { text: '全部', value: '' },
  { text: '使用全部', value: 'use' },
  { text: '使用部分', value: 'partial' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '已占用', value: 'active' },
  { text: '已使用', value: 'used' },
  { text: '已释放', value: 'released' },
]
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }

const userOptions = computed(() => [
  { id: '', label: '全部' },
  ...users.value.map((item) => ({
    id: Number(item.userId ?? item.user_id),
    label: displayText(item.nickName ?? item.nick_name ?? item.userName ?? item.user_name),
  })).filter((item) => item.id && item.label !== '-'),
])
const userOptionLabels = computed(() => userOptions.value.map((item) => item.label))
const detailApprovalChain = computed(() => Array.isArray(detail.value.approvalChain) ? detail.value.approvalChain : [])
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const activeFilterCount = computed(() => [
  filter.materialKeyword,
  filter.decision,
  filter.decisionOperatorUserId,
  filter.designerUploaderUserId,
  filter.moldNo,
  filter.requestNo,
  filter.status,
].filter(hasText).length)

function defaultFilter() {
  return {
    operationStart: '',
    operationEnd: '',
    materialKeyword: '',
    decision: '',
    decisionOperatorUserId: '',
    designerUploaderUserId: '',
    moldNo: '',
    requestNo: '',
    status: '',
  }
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function firstValue(row = {}, camelKey, snakeKey) {
  return row[camelKey] ?? row[snakeKey]
}

function normalizeUsage(row = {}) {
  const approvalChain = firstValue(row, 'approvalChain', 'approval_chain')
  return {
    ...row,
    decisionId: firstValue(row, 'decisionId', 'decision_id'),
    operationTime: firstValue(row, 'operationTime', 'operation_time'),
    scrapNo: firstValue(row, 'scrapNo', 'scrap_no'),
    materialNo: firstValue(row, 'materialNo', 'material_no'),
    materialName: firstValue(row, 'materialName', 'material_name'),
    materialMark: firstValue(row, 'materialMark', 'material_mark'),
    usedQuantity: firstValue(row, 'usedQuantity', 'used_quantity'),
    purchaseQuantityAfterDeduction: firstValue(row, 'purchaseQuantityAfterDeduction', 'purchase_quantity_after_deduction'),
    moldNo: firstValue(row, 'moldNo', 'mold_no'),
    requestNo: firstValue(row, 'requestNo', 'request_no'),
    designerUploaderName: firstValue(row, 'designerUploaderName', 'designer_uploader_name'),
    designerUploaderAccount: firstValue(row, 'designerUploaderAccount', 'designer_uploader_account'),
    decisionOperatorName: firstValue(row, 'decisionOperatorName', 'decision_operator_name'),
    approvalSummary: firstValue(row, 'approvalSummary', 'approval_summary'),
    associationStatus: firstValue(row, 'associationStatus', 'association_status'),
    formationReasonText: firstValue(row, 'formationReasonText', 'formation_reason_text'),
    formationReasonCode: firstValue(row, 'formationReasonCode', 'formation_reason_code'),
    traceResult: firstValue(row, 'traceResult', 'trace_result'),
    approvalChain: (Array.isArray(approvalChain) ? approvalChain : []).map(normalizeApprovalNode),
  }
}

function normalizeApprovalNode(node = {}) {
  return {
    ...node,
    nodeName: firstValue(node, 'nodeName', 'node_name'),
    approverName: firstValue(node, 'approverName', 'approver_name'),
    actionTime: firstValue(node, 'actionTime', 'action_time'),
  }
}

function rowKey(row = {}, index) {
  return row.decisionId || `${row.scrapNo || 'usage'}-${index}`
}

function approvalKey(node = {}, index) {
  return node.id || `${node.nodeName || 'approval'}-${node.actionTime || index}`
}

function numberText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return displayText(value)
  return Number.isInteger(numberValue) ? String(numberValue) : numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').replace(/\.\d+(?=Z?$)/, '').replace(/Z$/, '')
}

function materialText(row = {}) {
  return [row.materialName, row.materialMark, row.specification].filter(hasText).join(' / ') || displayText(row.materialNo)
}

function formationText(row = {}) {
  return displayText(row.formationReasonText || row.formationReasonCode)
}

function decisionText(value) {
  if (value === 'use') return '使用全部'
  if (value === 'partial') return '使用部分'
  return displayText(value)
}

function decisionClass(value) {
  return value === 'use' ? 'pill success' : value === 'partial' ? 'pill warning' : 'pill neutral'
}

function statusText(value) {
  return ({ active: '已占用', used: '已使用', released: '已释放' })[value] || displayText(value)
}

function statusClass(value) {
  return value === 'used' ? 'pill success' : value === 'active' ? 'pill warning' : 'pill neutral'
}

function approvalActionText(node = {}) {
  const action = ({ approve: '通过', reject: '驳回', submit: '提交' })[node.action]
  if (action) return action
  return ({ pending: '待审批', waiting: '待审批' })[node.status] || displayText(node.status)
}

function buildMonthRange(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return { operationStart: '', operationEnd: '' }
  const [year, monthNumber] = month.split('-').map(Number)
  if (monthNumber < 1 || monthNumber > 12) return { operationStart: '', operationEnd: '' }
  const lastDay = new Date(year, monthNumber, 0).getDate()
  return {
    operationStart: `${month}-01 00:00:00`,
    operationEnd: `${month}-${String(lastDay).padStart(2, '0')} 23:59:59`,
  }
}

function validDateTime(value) {
  return !hasText(value) || /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimText(value))
}

function validateFilter() {
  if (!validDateTime(filter.operationStart) || !validDateTime(filter.operationEnd)) {
    toast.showToast('操作时间格式应为 YYYY-MM-DD HH:mm:ss')
    return false
  }
  if (hasText(filter.operationStart) && hasText(filter.operationEnd) && filter.operationStart > filter.operationEnd) {
    toast.showToast('操作开始时间不能晚于结束时间')
    return false
  }
  return true
}

function buildQuery(pageNum, pageSize) {
  return {
    ...filter,
    pageNum,
    pageSize,
  }
}

async function queryRows(pageNum = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    paging.value?.complete?.([])
    return
  }
  loading.value = true
  try {
    const response = await reconcileStatementApi.scrapUsageRecords(buildQuery(pageNum, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeUsage)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    if (paging.value?.completeByTotal) paging.value.completeByTotal(pageRows, total.value)
    else paging.value?.complete?.(pageRows)
  } catch (error) {
    loaded.value = true
    paging.value?.completeByError?.(error?.message || '加载闲置料使用记录失败')
    toast.showErrorToast(error?.message || '加载闲置料使用记录失败')
  } finally {
    loading.value = false
  }
}

function reload() {
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function handleSearch() {
  if (!validateFilter()) return
  closeFilter()
  reload()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  handleSearch()
}

function resetFilter() {
  Object.assign(filter, defaultFilter(), defaultRange.value)
  closeFilter()
  reload()
}

function userPickerIndex(field) {
  const index = userOptions.value.findIndex((item) => String(item.id) === String(filter[field] || ''))
  return index >= 0 ? index : 0
}

function selectedUserLabel(field) {
  return userOptions.value[userPickerIndex(field)]?.label || '全部'
}

function selectUser(field, event) {
  const index = Number(event?.detail?.value ?? 0)
  filter[field] = userOptions.value[index]?.id || ''
}

async function openDetail(row = {}) {
  detail.value = normalizeUsage(row)
  detailPopup.value?.open?.('bottom')
  if (!detail.value.decisionId) return
  detailLoading.value = true
  try {
    const response = await reconcileStatementApi.scrapUsageRecordDetail(detail.value.decisionId)
    detail.value = normalizeUsage(response.data || response)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载闲置料使用追溯失败')
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    detail.value = {}
    detailLoading.value = false
  }
}

async function loadUsers() {
  const response = await userApi.list({ pageNum: 1, pageSize: 1000, status: '0' })
  if (response.code === 200 && Array.isArray(response.rows)) users.value = response.rows
}

async function initPage(options = {}) {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  statementMonth.value = trimText(options.month || options.statementMonth)
  defaultRange.value = buildMonthRange(statementMonth.value)
  Object.assign(filter, defaultRange.value)
  initialized.value = true
  void loadUsers()
  reload()
}

onLoad(initPage)
</script>

<style scoped>
.page { min-height: calc(100vh - var(--window-top)); background: #f4f7fb; color: #0f172a; }
.top-panel { padding: 22rpx 22rpx 8rpx; }
.summary-card, .scope-tip, .record-tip, .record-card, .empty-card { border: 2rpx solid #dbe5f1; background: #fff; }
.summary-card { display: flex; align-items: center; justify-content: space-between; padding: 28rpx; border-radius: 20rpx; box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, .04); }
.page-title, .page-subtitle, .summary-badge text, .scope-tip text, .record-tip text { display: block; }
.page-title { font-size: 35rpx; font-weight: 900; }
.page-subtitle { max-width: 510rpx; margin-top: 7rpx; color: #64748b; font-size: 23rpx; line-height: 1.55; }
.summary-badge { min-width: 92rpx; padding: 15rpx 8rpx; border-radius: 18rpx; background: #eff6ff; text-align: center; color: #2563eb; }
.summary-badge text:first-child { font-size: 34rpx; font-weight: 900; }
.summary-badge text:last-child { font-size: 21rpx; font-weight: 800; }
.scope-tip, .record-tip { display: flex; align-items: flex-start; gap: 10rpx; margin-top: 16rpx; padding: 18rpx 20rpx; border-radius: 15rpx; color: #334155; font-size: 23rpx; line-height: 1.5; }
.record-tip { background: #eff6ff; border-color: #bfdbfe; color: #1e40af; }
.query-toolbar { display: flex; align-items: center; gap: 12rpx; margin-top: 16rpx; }
.search-bar { flex: 1; min-width: 0; padding: 0; }
.filter-btn { display: flex; align-items: center; justify-content: center; gap: 6rpx; height: 72rpx; margin: 0; padding: 0 20rpx; border: 2rpx solid #dbe5f1; border-radius: 16rpx; background: #fff; color: #475569; font-size: 23rpx; font-weight: 800; line-height: 72rpx; }
.filter-btn.active { border-color: #93c5fd; color: #2563eb; background: #eff6ff; }
button::after { border: 0; }
.record-list { padding: 8rpx 22rpx 0; }
.record-card { margin-bottom: 18rpx; padding: 24rpx; border-radius: 19rpx; box-shadow: 0 7rpx 20rpx rgba(15, 23, 42, .035); }
.card-head, .card-foot, .tag-row { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.scrap-no, .operation-time, .material-text { display: block; }
.scrap-no { font-size: 29rpx; font-weight: 900; }
.operation-time { margin-top: 5rpx; color: #64748b; font-size: 21rpx; }
.tag-row { justify-content: flex-end; }
.pill { padding: 5rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 800; white-space: nowrap; }
.pill.success { background: #dcfce7; color: #15803d; }
.pill.warning { background: #fef3c7; color: #b45309; }
.pill.neutral { background: #e2e8f0; color: #475569; }
.material-text { margin-top: 17rpx; color: #334155; font-size: 25rpx; font-weight: 700; line-height: 1.5; }
.quantity-grid, .facts-grid, .detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12rpx; margin-top: 18rpx; }
.quantity-grid > view { padding: 15rpx; border-radius: 13rpx; background: #f8fafc; }
.quantity-grid text, .facts-grid text, .detail-grid text { display: block; }
.quantity-grid text:first-child, .facts-grid text:first-child, .detail-grid text:first-child { color: #64748b; font-size: 20rpx; }
.quantity-grid text:last-child { margin-top: 5rpx; color: #0f172a; font-size: 27rpx; font-weight: 900; }
.facts-grid > view { min-width: 0; }
.facts-grid text:last-child, .detail-grid text:last-child { margin-top: 4rpx; color: #334155; font-size: 22rpx; line-height: 1.45; word-break: break-all; }
.card-foot { margin-top: 19rpx; padding-top: 16rpx; border-top: 2rpx solid #eef2f7; color: #2563eb; font-size: 22rpx; }
.card-foot text:first-child { min-width: 0; color: #64748b; }
.empty-card { margin: 32rpx 22rpx; padding: 52rpx 24rpx; border-radius: 19rpx; text-align: center; }
.empty-title, .empty-desc { display: block; }
.empty-title { margin-top: 13rpx; font-size: 28rpx; font-weight: 900; }
.empty-desc { margin-top: 8rpx; color: #64748b; font-size: 22rpx; }
.bottom-space { height: 34rpx; }
.popup-panel { box-sizing: border-box; border-radius: 28rpx 28rpx 0 0; background: #fff; }
.filter-panel, .detail-panel { height: 88vh; }
.popup-head { display: flex; align-items: flex-start; justify-content: space-between; padding: 27rpx 26rpx 21rpx; border-bottom: 2rpx solid #eef2f7; }
.popup-title, .popup-subtitle { display: block; }
.popup-title { font-size: 31rpx; font-weight: 900; }
.popup-subtitle { margin-top: 5rpx; color: #64748b; font-size: 21rpx; }
.close-btn { width: 62rpx; height: 62rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #f1f5f9; line-height: 62rpx; }
.filter-scroll { height: calc(88vh - 190rpx); padding: 22rpx 26rpx; box-sizing: border-box; }
.field-block { margin-bottom: 21rpx; }
.field-label { display: block; margin-bottom: 9rpx; color: #334155; font-size: 23rpx; font-weight: 800; }
.picker-field { display: flex; align-items: center; justify-content: space-between; height: 74rpx; padding: 0 20rpx; border-radius: 13rpx; background: #f8fafc; color: #334155; font-size: 24rpx; }
.popup-actions { display: flex; gap: 14rpx; padding: 16rpx 26rpx calc(16rpx + env(safe-area-inset-bottom)); border-top: 2rpx solid #eef2f7; background: #fff; }
.popup-actions button { flex: 1; height: 72rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 900; line-height: 72rpx; }
.ghost-btn { border: 2rpx solid #cbd5e1; background: #fff; color: #475569; }
.primary-btn { border: 0; background: #2563eb; color: #fff; }
.detail-scroll { height: calc(88vh - 112rpx); padding: 22rpx 24rpx calc(28rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.warning-card, .loading-card { margin-bottom: 18rpx; padding: 19rpx; border-radius: 14rpx; font-size: 22rpx; line-height: 1.5; }
.warning-card { border: 2rpx solid #fde68a; background: #fffbeb; color: #92400e; }
.loading-card { background: #f8fafc; color: #64748b; text-align: center; }
.detail-section { margin-bottom: 22rpx; padding: 22rpx; border: 2rpx solid #e2e8f0; border-radius: 17rpx; background: #fff; }
.section-title { display: block; font-size: 27rpx; font-weight: 900; }
.detail-grid > view { padding: 13rpx; border-radius: 11rpx; background: #f8fafc; }
.detail-grid .span-two { grid-column: span 2; }
.approval-card { margin-top: 15rpx; padding: 17rpx; border-left: 6rpx solid #93c5fd; border-radius: 10rpx; background: #f8fafc; }
.approval-card > view { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; color: #0f172a; font-size: 24rpx; font-weight: 900; }
.approval-card > view text:last-child { color: #2563eb; }
.approval-card > text { display: block; margin-top: 7rpx; color: #64748b; font-size: 21rpx; line-height: 1.45; }
.mini-empty { margin-top: 15rpx; padding: 24rpx; border-radius: 12rpx; background: #f8fafc; color: #94a3b8; text-align: center; font-size: 22rpx; }

/* #ifdef APP-PLUS */
.scope-tip, .record-tip, .query-toolbar, .tag-row, .popup-actions { gap: 0; }
.scope-tip > * + *, .record-tip > * + *, .query-toolbar > * + *, .tag-row > * + *, .popup-actions > * + * { margin-left: 10rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
