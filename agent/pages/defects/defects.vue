<template>
  <view class="page" v-if="canAccess">
    <view class="head">
      <view>
        <view class="title">不良品采集</view>
        <view class="sub">线头记录来件不良品，线尾记录加工不良品</view>
      </view>
      <view class="refresh" @tap="loadData">刷新</view>
    </view>

    <view class="date-filter">
      <text class="date-label">班次日期</text>
      <picker mode="date" :value="workDate" @change="onDateChange">
        <view class="date-picker">{{ workDate }}</view>
      </picker>
      <view class="query-button" :class="{ disabled: loading }" @tap="loadData">查询</view>
    </view>

    <view class="section report-section">
      <view class="report-title-row">
        <view class="report-title">{{ workDate }} 不良品报表</view>
        <view class="report-export" :class="{ disabled: exporting }" @tap="exportReport">{{ exporting ? '导出中' : '导出Excel' }}</view>
      </view>
      <view class="report-summary">
        <text>加工不良品 {{ reportTotals.processing }} 件</text>
        <text>来件不良品 {{ reportTotals.incoming }} 件</text>
        <text>记录 {{ reportTotals.count }} 条</text>
      </view>
      <view v-for="table in defectTables" :key="table.kind" class="defect-section">
        <view class="kind-heading"><text class="kind-bullet">•</text><text class="kind-title">{{ table.title }}</text><text class="kind-total">{{ table.total }} 件</text></view>
        <view class="category-table">
          <view class="category-row category-head"><text>不良类别</text><text>A产线</text><text>B产线</text><text>合计</text><text>操作</text></view>
          <view v-for="group in table.records" :key="group.key" class="category-row">
            <text class="category-name">{{ group.categoryName }}</text>
            <text>{{ group.aQuantity }}</text>
            <text>{{ group.bQuantity }}</text>
            <text>{{ group.quantity }}</text>
            <view v-if="isManagement && group.quantity > 0" class="record-action" @tap="writeOff(group)">销核</view>
            <text v-else class="written">{{ group.totalQuantity ? '已销核' : '—' }}</text>
          </view>
          <view v-if="!table.recordCount" class="table-empty">暂无{{ table.title }}记录</view>
          <view class="category-row category-total"><text>汇总</text><text>{{ table.aTotal }}</text><text>{{ table.bTotal }}</text><text>{{ table.total }}</text><view v-if="isManagement && table.total > 0" class="record-action" @tap="writeOffAll(table.records)">销核</view></view>
        </view>
      </view>
    </view>

    <view class="section capture-section">
      <view class="section-title">快速采集</view>
      <picker v-if="isManagement" :range="lineLabels" @change="onLineChange">
        <view class="picker">产线：{{ selectedLineLabel }} <text>›</text></view>
      </picker>
      <view v-else class="line-hint">当前产线：{{ selectedLineLabel }}</view>
      <view class="kind-tabs">
        <view v-for="(label, index) in kindLabels" :key="kindValues[index]" class="kind-tab" :class="{ active: kindIndex === index }" @tap="selectKind(index)">{{ label }}</view>
      </view>
      <view class="source-hint">{{ kindIndex === 0 ? '登记位置：线头质检' : '登记位置：线尾质检' }}</view>
      <view class="category-grid">
        <view v-for="category in filteredCategories" :key="category.id" class="category-button" @tap="capture(category)">{{ category.name }}</view>
      </view>
      <view v-if="!filteredCategories.length" class="empty">暂无可用不良品类别</view>
    </view>

  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendLines, getBackendDefectCategories, getBackendDefects, createBackendDefect, writeOffBackendDefect, downloadBackendTableExcel } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!user)
const isManagement = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const lines = ref([])
const categories = ref([])
const records = ref([])
const workDate = ref(todayDate())
const loading = ref(false)
const exporting = ref(false)
const lineIndex = ref(0)
const kindIndex = ref(0)
const kindValues = ['incoming', 'processing']
const kindLabels = ['来件不良品', '加工不良品']
const sourceValues = ['line_head', 'line_tail']
const lineLabels = computed(() => lines.value.map((item) => item.code + ' ' + item.name))
const filteredCategories = computed(() => categories.value.filter((item) => item.kind === kindValues[kindIndex.value]))
const selectedLine = computed(() => lines.value[lineIndex.value] || null)
const selectedLineLabel = computed(() => lineLabels.value[lineIndex.value] || '未分配产线')
const standardReasons = ['压伤', '划伤', '掉漆', '原材不良', '其他']
const defectTables = computed(() => ['processing', 'incoming'].map((kind) => {
  const title = kind === 'incoming' ? '来件不良品' : '加工不良品'
  const sourceRecords = records.value.filter((record) => record.kind === kind && ['A', 'B'].includes(lineKey(record)))
  const grouped = standardReasons.map((name) => {
    const matching = sourceRecords.filter((record) => normalizeCategory(record.category_name || categoryName(record.category_id)) === name)
    const aRecords = matching.filter((record) => lineKey(record) === 'A')
    const bRecords = matching.filter((record) => lineKey(record) === 'B')
    const aQuantity = aRecords.reduce((sum, record) => sum + remaining(record), 0)
    const bQuantity = bRecords.reduce((sum, record) => sum + remaining(record), 0)
    return {
      key: `${kind}-${name}`,
      categoryName: name,
      lineName: 'A、B产线',
      aQuantity,
      bQuantity,
      quantity: aQuantity + bQuantity,
      totalQuantity: matching.reduce((sum, record) => sum + Number(record.quantity || 0), 0),
      records: matching
    }
  })
  const aTotal = grouped.reduce((sum, group) => sum + group.aQuantity, 0)
  const bTotal = grouped.reduce((sum, group) => sum + group.bQuantity, 0)
  return { kind, title, records: grouped, aTotal, bTotal, total: aTotal + bTotal, recordCount: sourceRecords.length }
}))
const reportTotals = computed(() => ({
  processing: defectTables.value.find((table) => table.kind === 'processing')?.total || 0,
  incoming: defectTables.value.find((table) => table.kind === 'incoming')?.total || 0,
  count: defectTables.value.reduce((sum, table) => sum + table.recordCount, 0)
}))

onLoad((options = {}) => { if (options.kind === 'processing') kindIndex.value = 1 })
onShow(async () => { if (!canAccess.value) return uni.navigateBack(); await loadData() })

async function loadData() {
  if (loading.value) return
  loading.value = true
  const lineId = isManagement.value
    ? undefined
    : (selectedLine.value && selectedLine.value.id) || user.lineId || -1
  const results = await Promise.allSettled([
    getBackendLines(),
    getBackendDefectCategories(),
    getBackendDefects({ lineId, recordedDate: workDate.value, status: 'open' })
  ])
  const errors = []

  if (results[0].status === 'fulfilled') {
    const previousLineId = selectedLine.value && selectedLine.value.id
    lines.value = (results[0].value || []).filter((item) => item.status !== 'inactive')
    if (!isManagement.value && user.lineId != null) {
      const ownIndex = lines.value.findIndex((line) => Number(line.id) === Number(user.lineId))
      if (ownIndex >= 0) lineIndex.value = ownIndex
    } else if (previousLineId != null) {
      const selectedIndex = lines.value.findIndex((line) => Number(line.id) === Number(previousLineId))
      if (selectedIndex >= 0) lineIndex.value = selectedIndex
    }
    lineIndex.value = Math.min(lineIndex.value, Math.max(lines.value.length - 1, 0))
  } else {
    errors.push(results[0].reason)
  }

  if (results[1].status === 'fulfilled') categories.value = results[1].value || []
  else errors.push(results[1].reason)

  if (results[2].status === 'fulfilled') records.value = results[2].value || []
  else errors.push(results[2].reason)

  if (errors.length) {
    uni.showToast({ title: errors[0].message || '不良品数据加载失败', icon: 'none' })
  }
  loading.value = false
}

function todayDate() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function onDateChange(event) {
  workDate.value = event.detail.value
}

function onLineChange(event) { lineIndex.value = Number(event.detail.value); void loadData() }
function selectKind(index) { kindIndex.value = index; if (!isManagement.value) void loadData() }

async function capture(category) {
  const line = selectedLine.value
  if (!line || !category) return uni.showToast({ title: '请先配置产线和不良品类别', icon: 'none' })
  try {
    await createBackendDefect({ line_id: line.id, category_id: category.id, kind: kindValues[kindIndex.value], source: sourceValues[kindIndex.value], quantity: 1 })
    uni.showToast({ title: category.name + ' +1', icon: 'success' })
    await loadData()
  } catch (error) { uni.showToast({ title: error.message || '不良品采集失败', icon: 'none' }) }
}

function writeOff(record) {
  const pending = (record.records || [record]).filter((item) => remaining(item) > 0)
  const quantity = pending.reduce((sum, item) => sum + remaining(item), 0)
  if (!quantity) return
  uni.showModal({
    title: '销核不良品',
    content: `将${record.lineName || lineName(record.line_id)}“${record.categoryName || categoryName(record.category_id)}”的 ${quantity} 件不良品销核为良品？`,
    success: async (result) => {
      if (!result.confirm) return
      await submitWriteOffs(pending)
    }
  })
}

function writeOffAll(groups) {
  const pending = groups.flatMap((group) => group.records || []).filter((record) => remaining(record) > 0)
  if (!pending.length) return
  uni.showModal({
    title: '确认全部销核',
    content: `将当前表格 ${pending.length} 条不良品全部销核为良品？`,
    success: async (result) => {
      if (!result.confirm) return
      await submitWriteOffs(pending)
    }
  })
}

async function submitWriteOffs(list) {
  try {
    for (const record of list) {
      await writeOffBackendDefect({ record_id: record.id, quantity: remaining(record) })
    }
    uni.showToast({ title: '销核成功', icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '销核失败', icon: 'none' })
    await loadData()
  }
}

async function exportReport() {
  if (exporting.value) return
  exporting.value = true
  uni.showLoading({ title: '正在生成Excel' })
  try {
    const rows = defectTables.value.flatMap((table) => [
      ...table.records.map((group) => [table.title, group.categoryName, group.aQuantity, group.bQuantity, group.quantity]),
      [table.title, '汇总', table.aTotal, table.bTotal, table.total]
    ])
    const filePath = await downloadBackendTableExcel({ title: `${workDate.value}不良品报表`, headers: ['类型', '不良类别', 'A产线', 'B产线', '合计'], rows })
    await new Promise((resolve, reject) => {
      uni.openDocument({ filePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  } catch (error) {
    uni.showToast({ title: error.message || '不良品导出失败', icon: 'none' })
  } finally {
    exporting.value = false
    uni.hideLoading()
  }
}

function remaining(record) { return Math.max(0, Number(record.quantity || 0) - Number(record.written_off_quantity || 0)) }
function normalizeLine(value) { return String(value || '').trim().toUpperCase().replace(/^LINE[-_ ]?/, '').replace(/(?:产线|线)$/, '') }
function lineKey(item) {
  const linkedLine = item && item.line_id != null ? lines.value.find((line) => Number(line.id) === Number(item.line_id)) : null
  const values = [linkedLine && linkedLine.code, linkedLine && linkedLine.line_code, linkedLine && linkedLine.name, linkedLine && linkedLine.line_name, item && item.code, item && item.line_code, item && item.name, item && item.line_name].map(normalizeLine)
  const key = values.find((value) => value === 'A' || value === 'B' || value === 'L1' || value === 'L2')
  return key === 'L1' ? 'A' : key === 'L2' ? 'B' : key || ''
}
function normalizeCategory(value) { return standardReasons.includes(String(value || '').trim()) ? String(value).trim() : '其他' }
function lineName(id) { const item = lines.value.find((line) => Number(line.id) === Number(id)); return item ? item.name : '未知产线' }
function categoryName(id) { const item = categories.value.find((category) => category.id === id); return item ? item.name : '未知类别' }
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.refresh { color: #4d6bfe; font-size: 25rpx; padding: 12rpx; }
.date-filter { display: flex; align-items: center; gap: 12rpx; margin-bottom: 18rpx; padding: 18rpx 20rpx; border-radius: 12rpx; background: #fff; }
.date-label { color: #5f6b7a; font-size: 23rpx; }
.date-picker { min-width: 230rpx; height: 58rpx; line-height: 58rpx; padding: 0 16rpx; box-sizing: border-box; border-radius: 8rpx; background: #f5f6f8; color: #1f2329; font-size: 23rpx; }
.query-button { height: 58rpx; line-height: 58rpx; padding: 0 22rpx; border-radius: 8rpx; background: #1f2329; color: #fff; font-size: 22rpx; }
.query-button.disabled { opacity: .5; pointer-events: none; }
.section { background: #fff; border-radius: 12rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.section-note, .source-hint, .line-hint { color: #8c959f; font-size: 22rpx; }
.report-section { border: 1rpx solid #dfe4ea; }
.report-title-row { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.report-title { color: #1f2329; font-size: 28rpx; font-weight: 600; }
.report-export { flex: 0 0 auto; padding: 8rpx 12rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; color: #4d6bfe; font-size: 20rpx; white-space: nowrap; }
.report-export.disabled { opacity: .5; pointer-events: none; }
.report-summary { display: flex; flex-wrap: wrap; gap: 10rpx 18rpx; margin: 8rpx 0 16rpx; color: #86909c; font-size: 21rpx; }
.kind-heading { display: flex; align-items: center; min-height: 48rpx; }
.kind-bullet { width: 30rpx; color: #4e5969; font-size: 26rpx; }
.kind-title { color: #1f2329; font-size: 23rpx; font-weight: 600; }
.kind-total { margin-left: 10rpx; color: #86909c; font-size: 21rpx; }
.category-table { border: 1rpx solid #e5e6eb; border-radius: 8rpx; overflow: hidden; }
.category-row { display: grid; grid-template-columns: minmax(112rpx, 1.5fr) repeat(3, minmax(56rpx, 0.7fr)) minmax(72rpx, 0.8fr); align-items: center; min-height: 62rpx; border-bottom: 1rpx solid #f0f1f3; color: #4e5969; font-size: 21rpx; text-align: center; }
.category-row:last-child { border-bottom: 0; }
.category-row text { min-width: 0; padding: 8rpx 4rpx; }
.category-row .category-name { text-align: left; padding-left: 12rpx; }
.category-head, .category-total { background: #f7f8fa; color: #1f2329; font-weight: 600; }
.category-head { font-size: 19rpx; }
.category-row .record-action { justify-self: center; margin-left: 0; padding: 8rpx; font-size: 19rpx; }
.category-row .written { margin-left: 0; font-size: 18rpx; }
.table-empty { padding: 10rpx 0; color: #a0a6ae; font-size: 20rpx; text-align: center; }
.defect-section { margin-top: 12rpx; }
.line-hint { padding: 18rpx 0; }
.picker { height: 76rpx; line-height: 76rpx; border-radius: 10rpx; background: #f5f6f8; color: #4b535c; font-size: 26rpx; padding: 0 20rpx; box-sizing: border-box; margin-bottom: 16rpx; display: flex; justify-content: space-between; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.kind-tabs { display: flex; gap: 12rpx; }
.kind-tab { flex: 1; padding: 20rpx 12rpx; border-radius: 8rpx; background: #f1f3f5; color: #66707a; text-align: center; font-size: 25rpx; }
.kind-tab.active { background: #1f2329; color: #fff; }
.source-hint { margin: 16rpx 0 12rpx; }
.category-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12rpx; }
.category-button { min-height: 82rpx; display: flex; align-items: center; justify-content: center; border-radius: 8rpx; background: #edf1ff; color: #3c5ee8; font-size: 26rpx; }
.empty { color: #9aa0a6; font-size: 25rpx; padding: 20rpx 0; text-align: center; }
.record { display: flex; justify-content: space-between; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.record:last-child { border-bottom: 0; }
.record-main { min-width: 0; flex: 1; }
.record-title { color: #1f2329; font-size: 28rpx; font-weight: 600; }
.record-meta { color: #8c959f; font-size: 22rpx; margin-top: 7rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.record-action { margin-left: 16rpx; padding: 14rpx 16rpx; border-radius: 8rpx; background: #1f2329; color: #fff; font-size: 23rpx; white-space: nowrap; }
.written { margin-left: 16rpx; color: #8c959f; font-size: 23rpx; white-space: nowrap; }
</style>
