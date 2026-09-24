<template>
  <view v-if="canAccess" class="page" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">{{ title }}</view>
        <view class="sub">U9CEDB 只读查询，默认显示当天数据</view>
      </view>
      <view class="head-actions">
        <view class="action" @tap="exportCsv">导出CSV</view>
        <view class="action" @tap="loadReport">刷新</view>
      </view>
    </view>

    <view class="section filters">
      <picker mode="date" :value="filters.workDate" @change="onDateChange">
        <view class="picker">日期：{{ filters.workDate }}<text>›</text></view>
      </picker>
      <input class="input" v-model="filters.docNo" :placeholder="docPlaceholder" @confirm="loadReport" />
      <input class="input" v-model="filters.moNo" placeholder="生产订单号，例如 MO-2608240002" @confirm="loadReport" />
      <input class="input" v-model="filters.itemCode" placeholder="料号，例如 10.02.2297" @confirm="loadReport" />
      <button class="primary" :loading="loading" @tap="loadReport">查询{{ title }}</button>
    </view>

    <view class="summary">
      <view class="summary-item"><view class="summary-value">{{ rows.length }}</view><view class="summary-label">记录数</view></view>
      <view class="summary-item"><view class="summary-value">{{ totalQuantity }}</view><view class="summary-label">{{ quantityLabel }}</view></view>
      <view class="summary-item"><view class="summary-value">{{ filters.workDate }}</view><view class="summary-label">查询日期</view></view>
    </view>

    <view class="section">
      <view class="section-title">{{ title }}明细</view>
      <view v-if="loading" class="empty">正在查询U9数据...</view>
      <view v-else-if="!rows.length" class="empty">该条件下暂无{{ title }}记录</view>
      <scroll-view v-else-if="false" class="table" scroll-x>
        <block v-if="kind === 'issue'">
          <view class="issue-row head-row"><text>单据编号</text><text>创建时间</text><text>生产订单</text><text>料号</text><text>料品名称</text><text>规格</text><text>实发数量</text><text>退料数量</text><text>存储地点</text><text>状态</text></view>
          <view v-for="(row, index) in rows" :key="rowKey(row, index)" class="issue-row">
            <text>{{ row.doc_no || '--' }}</text><text>{{ formatTime(row.created_on) }}</text><text>{{ row.mo_no || '--' }}</text><text>{{ row.item_code || '--' }}</text><text>{{ row.item_name || '--' }}</text><text>{{ row.specs || '--' }}</text><text>{{ row.issued_qty || 0 }}</text><text>{{ row.recede_issued_qty || 0 }}</text><text>{{ row.warehouse_name || row.warehouse_code || '--' }}</text><text>{{ row.doc_state_label || row.doc_state || '--' }}</text>
          </view>
        </block>
        <block v-else>
          <view class="receipt-row head-row"><text>单号</text><text>创建时间</text><text>生产订单</text><text>生产线</text><text>料号</text><text>品名</text><text>料品描述</text><text>规格</text><text>实际入库</text><text>存储地点</text><text>状态</text></view>
          <view v-for="(row, index) in rows" :key="rowKey(row, index)" class="receipt-row">
            <text>{{ row.doc_no || '--' }}</text><text>{{ formatTime(row.created_on) }}</text><text>{{ row.mo_no || '--' }}</text><text>{{ row.production_line_name || row.production_line || '--' }}</text><text>{{ row.item_code || '--' }}</text><text>{{ row.item_name || '--' }}</text><text>{{ row.item_description || '--' }}</text><text>{{ row.specs || '--' }}</text><text>{{ row.received_qty || 0 }}</text><text>{{ row.warehouse_name || row.warehouse_code || '--' }}</text><text>{{ row.doc_state_label || row.doc_state || '--' }}</text>
          </view>
        </block>
      </scroll-view>
      <view v-else class="full-table-wrap">
        <scroll-view class="full-table" scroll-x :scroll-left="tableScrollLeft">
          <block v-if="kind === 'issue'">
            <view class="full-issue-row full-table-head">
              <text>单据状态</text><text>创建人</text><text>创建时间</text><text>审核人</text><text>审核时间</text><text>业务类型</text><text>单据类型</text><text>单据编号</text><text>料品料号</text><text>料品名称</text><text>料品规格</text><text>库存主单位</text><text>实发数量</text><text>累计退料数量</text><text>存储地点</text><text>生产订单号</text>
            </view>
            <view v-for="(row, index) in rows" :key="rowKey(row, index)" class="full-issue-row">
              <text>{{ displayValue(row.doc_state_label || row.doc_state) }}</text><text>{{ displayValue(row.created_by) }}</text><text>{{ formatTime(row.created_on) }}</text><text>{{ displayValue(row.approve_by) }}</text><text>{{ formatTime(row.approve_on) }}</text><text>{{ displayValue(row.issue_type_label || row.issue_type) }}</text><text>{{ displayValue(row.issue_doc_type) }}</text><text>{{ displayValue(row.doc_no) }}</text><text>{{ displayValue(row.item_code) }}</text><text>{{ displayValue(row.item_name) }}</text><text>{{ displayValue(row.specs) }}</text><text>{{ displayValue(row.store_base_uom_code || row.store_base_uom) }}</text><text>{{ displayValue(row.issued_qty) }}</text><text>{{ displayValue(row.recede_issued_qty) }}</text><text>{{ warehouseValue(row) }}</text><text>{{ displayValue(row.mo_no) }}</text>
            </view>
          </block>
          <block v-else>
            <view class="full-receipt-row full-table-head">
              <text>业务类型</text><text>创建人</text><text>创建时间</text><text>仓库确认人</text><text>确认时间</text><text>单号</text><text>收发类型</text><text>单据状态</text><text>生产订单</text><text>产品类型</text><text>生产线</text><text>料号</text><text>料品规格</text><text>料品描述</text><text>品名</text><text>存储地点</text><text>库存类型</text><text>实际入库数量</text><text>生产单位</text><text>备注</text>
            </view>
            <view v-for="(row, index) in rows" :key="rowKey(row, index)" class="full-receipt-row">
              <text>{{ displayValue(row.rcv_rpt_doc_type) }}</text><text>{{ displayValue(row.created_by) }}</text><text>{{ formatTime(row.created_on) }}</text><text>{{ displayValue(row.approve_by) }}</text><text>{{ formatTime(row.approve_on) }}</text><text>{{ displayValue(row.doc_no) }}</text><text>{{ displayValue(row.direction_label || row.direction) }}</text><text>{{ displayValue(row.doc_state_label || row.doc_state) }}</text><text>{{ displayValue(row.mo_no) }}</text><text>{{ displayValue(row.output_type_label || row.output_type) }}</text><text>{{ displayValue(row.production_line_name || row.production_line_code || row.production_line) }}</text><text>{{ displayValue(row.item_code) }}</text><text>{{ displayValue(row.specs) }}</text><text>{{ displayValue(row.item_description) }}</text><text>{{ displayValue(row.item_name) }}</text><text>{{ warehouseValue(row) }}</text><text>{{ displayValue(row.storage_type_label || row.storage_type) }}</text><text>{{ displayValue(row.received_qty) }}</text><text>{{ displayValue(row.product_uom_code || row.product_uom) }}</text><text>{{ displayValue(row.remark) }}</text>
            </view>
          </block>
        </scroll-view>
        <slider class="table-slider" :value="tableScrollPercent" :min="0" :max="100" :step="1" activeColor="#3563d9" backgroundColor="#d8dee8" block-color="#3563d9" block-size="16" @changing="onTableSlider" @change="onTableSlider" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../store/userStore'
import { getBackendMaterialIssueReport, getBackendWarehouseReceiptReport } from '../api/agentback'
import { useAgentSafeArea } from '../utils/safeArea'

const props = defineProps({
  kind: { type: String, required: true }
})

initUserStore()
const { safeAreaStyle } = useAgentSafeArea()
const user = getCurrentUser()
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'system_admin', 'manager'].includes(user.role)
))
const loading = ref(false)
const report = ref({ rows: [] })
const filters = ref({ workDate: localDate(), docNo: '', moNo: '', itemCode: '' })
const tableScrollPercent = ref(0)
const tableScrollLeft = ref(0)
const title = computed(() => props.kind === 'issue' ? '领料查询' : '入库查询')
const docPlaceholder = computed(() => props.kind === 'issue' ? '领料单号，例如 LL-260826042' : '入库单号，例如 RK260827020')
const quantityLabel = computed(() => props.kind === 'issue' ? '实发数量' : '实际入库')
const rows = computed(() => Array.isArray(report.value.rows) ? report.value.rows : [])
const totalQuantity = computed(() => props.kind === 'issue'
  ? (report.value.total_issued_quantity || 0)
  : (report.value.total_received_quantity || 0))

onShow(() => {
  if (!canAccess.value) return uni.navigateBack()
  loadReport()
})

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function onDateChange(event) {
  filters.value.workDate = event.detail.value
  loadReport()
}

async function loadReport() {
  if (!canAccess.value || loading.value) return
  loading.value = true
  try {
    report.value = props.kind === 'issue'
      ? await getBackendMaterialIssueReport(filters.value)
      : await getBackendWarehouseReceiptReport(filters.value)
  } catch (error) {
    report.value = { rows: [] }
    uni.showToast({ title: error.message || 'U9查询接口未接入', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function formatTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '--'
}

function displayValue(value) {
  return value == null || value === '' ? '--' : String(value)
}

function warehouseValue(row) {
  const code = displayValue(row.warehouse_code)
  const name = displayValue(row.warehouse_name)
  if (code === '--') return name
  return name === '--' ? code : `${code} / ${name}`
}

function onTableSlider(event) {
  const value = Number(event && event.detail && event.detail.value) || 0
  tableScrollPercent.value = value
  tableScrollLeft.value = value * 20
}

function rowKey(row, index) {
  return `${row.doc_no || 'doc'}-${row.item_code || 'item'}-${row.created_on || 'time'}-${index}`
}

function csvCell(value) {
  const text = String(value == null ? '' : value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportCsv() {
  if (!rows.value.length) return uni.showToast({ title: '暂无可导出的报表数据', icon: 'none' })
  const headers = props.kind === 'issue'
    ? ['单据编号', '创建时间', '创建人', '审核人', '生产订单', '料号', '料品名称', '规格', '实发数量', '累计退料数量', '存储地点', '单据状态']
    : ['单号', '创建时间', '创建人', '确认人', '确认时间', '生产订单', '生产线', '料号', '品名', '料品描述', '规格', '实际入库数量', '存储地点', '单据状态', '备注']
  const values = rows.value.map((row) => props.kind === 'issue'
    ? [row.doc_no, formatTime(row.created_on), row.created_by, row.approve_by, row.mo_no, row.item_code, row.item_name, row.specs, row.issued_qty, row.recede_issued_qty, row.warehouse_name || row.warehouse_code, row.doc_state_label || row.doc_state]
    : [row.doc_no, formatTime(row.created_on), row.created_by, row.approve_by, formatTime(row.approve_on), row.mo_no, row.production_line_name || row.production_line, row.item_code, row.item_name, row.item_description, row.specs, row.received_qty, row.warehouse_name || row.warehouse_code, row.doc_state_label || row.doc_state, row.remark]
  )
  const userDataPath = typeof wx !== 'undefined' && wx.env && wx.env.USER_DATA_PATH
  if (!userDataPath || typeof uni.getFileSystemManager !== 'function') return uni.showToast({ title: '当前环境不支持CSV导出', icon: 'none' })
  const name = `${filters.value.workDate}${props.kind === 'issue' ? '领料记录' : '入库记录'}`
  const filePath = `${userDataPath}/${name}.csv`
  uni.showLoading({ title: '正在生成CSV' })
  uni.getFileSystemManager().writeFile({
    filePath,
    data: '\ufeff' + [headers, ...values].map((row) => row.map(csvCell).join(',')).join('\r\n'),
    encoding: 'utf8',
    success: () => uni.openDocument({ filePath, showMenu: true, success: () => {}, fail: () => uni.showToast({ title: 'CSV已生成，可在微信文件中查看', icon: 'none' }) }),
    fail: () => uni.showToast({ title: 'CSV导出失败', icon: 'none' }),
    complete: () => uni.hideLoading()
  })
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { display: flex; align-items: flex-start; justify-content: space-between; margin: 4rpx 4rpx 20rpx; }
.head-actions { display: flex; gap: 8rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; }
.action { padding: 10rpx; color: #4d6bfe; font-size: 25rpx; }
.section, .summary { margin-bottom: 18rpx; border-radius: 12rpx; background: #fff; }
.section { padding: 24rpx; }
.filters { padding-bottom: 18rpx; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.picker, .input { height: 76rpx; line-height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.picker { display: flex; align-items: center; justify-content: space-between; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.primary { height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.summary { display: flex; padding: 20rpx 8rpx; }
.summary-item { flex: 1; min-width: 0; padding: 0 12rpx; text-align: center; border-right: 1rpx solid #f0f1f3; }
.summary-item:last-child { border-right: 0; }
.summary-value { overflow: hidden; color: #1f2329; font-size: 29rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.summary-label { margin-top: 8rpx; color: #8c959f; font-size: 20rpx; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
.table { width: 100%; border: 1rpx solid #e5e7eb; border-radius: 8rpx; }
.full-table-wrap { overflow: hidden; border: 1rpx solid #e5e7eb; border-radius: 8rpx; }
.full-table { width: 100%; }
.full-issue-row { display: grid; grid-template-columns: 130rpx 150rpx 190rpx 150rpx 190rpx 150rpx 180rpx 170rpx 160rpx 160rpx 160rpx 150rpx 140rpx 170rpx 240rpx 190rpx; min-width: 2840rpx; border-bottom: 1rpx solid #f0f1f3; }
.full-receipt-row { display: grid; grid-template-columns: 180rpx 150rpx 190rpx 170rpx 190rpx 170rpx 140rpx 130rpx 190rpx 150rpx 180rpx 160rpx 160rpx 280rpx 150rpx 240rpx 160rpx 170rpx 140rpx 220rpx; min-width: 3480rpx; border-bottom: 1rpx solid #f0f1f3; }
.full-issue-row:last-child, .full-receipt-row:last-child { border-bottom: 0; }
.full-issue-row text, .full-receipt-row text { overflow: hidden; padding: 14rpx 10rpx; color: #4b535c; font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.full-table-head text { background: #f7f8fa; color: #1f2329; font-weight: 600; }
.table-slider { margin: 4rpx 18rpx 6rpx; }
.issue-row { display: grid; grid-template-columns: 150rpx 180rpx 180rpx 150rpx 180rpx 150rpx 130rpx 130rpx 180rpx 120rpx; min-width: 1570rpx; border-bottom: 1rpx solid #f0f1f3; }
.receipt-row { display: grid; grid-template-columns: 150rpx 180rpx 180rpx 140rpx 150rpx 150rpx 230rpx 150rpx 140rpx 180rpx 120rpx; min-width: 1870rpx; border-bottom: 1rpx solid #f0f1f3; }
.issue-row:last-child, .receipt-row:last-child { border-bottom: 0; }
.issue-row text, .receipt-row text { overflow: hidden; padding: 14rpx 10rpx; color: #4b535c; font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.head-row text { background: #f7f8fa; color: #1f2329; font-weight: 600; }
</style>
