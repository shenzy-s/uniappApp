<template>
  <view class="page" v-if="canAccess">
    <view class="head">
      <view>
        <view class="title">不良品采集</view>
        <view class="sub">线头记录来件不良品，线尾记录加工不良品</view>
      </view>
      <view class="refresh" @tap="loadData">刷新</view>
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

    <view v-if="isManagement" class="section">
      <view class="section-head"><view class="section-title">三条产线不良品汇总</view><view class="section-note">当前记录数量</view></view>
      <view class="summary-row summary-head"><text>产线</text><text>来件不良</text><text>加工不良</text></view>
      <view v-for="summary in lineSummaries" :key="summary.id" class="summary-row">
        <text>{{ summary.label }}</text><text>{{ summary.incoming }}</text><text>{{ summary.processing }}</text>
      </view>
    </view>

      <view v-for="table in defectTables" :key="table.kind" class="section defect-section">
        <view class="section-head">
          <view class="section-title">{{ table.title }} <text class="section-note">{{ table.total }} 件</text></view>
          <view v-if="isManagement && table.total > 0" class="record-action" @tap="writeOffAll(table.records)">全部销核</view>
        </view>
        <view class="record record-head"><text>产线</text><text>种类</text><text>数量</text><text>销核</text></view>
        <view v-if="!table.records.length" class="record record-empty"><text>暂无不良品记录</text></view>
        <view class="record" v-for="group in table.records" :key="group.key">
          <text class="record-cell">{{ group.lineName }}</text>
          <text class="record-cell">{{ group.categoryName }}</text>
          <text class="record-cell">{{ group.quantity }} 件</text>
          <view v-if="isManagement && group.quantity > 0" class="record-action" @tap="writeOff(group)">销核</view>
          <text v-else class="written">{{ group.totalQuantity ? '已销核' : '--' }}</text>
        </view>
        <view class="record record-total"><text>汇总</text><text></text><text>{{ table.total }} 件</text><view v-if="isManagement && table.total > 0" class="record-action" @tap="writeOffAll(table.records)">全部销核</view></view>
      </view>

    <view v-if="false" class="section">
      <view class="section-head"><view class="section-title">不良品记录</view><view class="section-note">未核销 {{ openCount }}</view></view>
      <view v-if="!visibleRecords.length" class="empty">暂无不良品记录</view>
      <view class="record" v-for="record in visibleRecords" :key="record.id">
        <view class="record-main">
          <view class="record-title">{{ categoryName(record.category_id) }}</view>
          <view class="record-meta">{{ lineName(record.line_id) }} · {{ kindName(record.kind) }} · {{ sourceName(record.source) }}</view>
          <view class="record-meta">登记 {{ record.quantity }} · 已核销 {{ record.written_off_quantity || 0 }} · {{ formatTime(record.recorded_at) }}</view>
        </view>
        <view v-if="isManagement && remaining(record) > 0" class="record-action" @tap="writeOff(record)">核销 {{ remaining(record) }}</view>
        <view v-else class="written">已核销</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendLines, getBackendDefectCategories, getBackendDefects, createBackendDefect, writeOffBackendDefect } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!user)
const isManagement = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const lines = ref([])
const categories = ref([])
const records = ref([])
const lineIndex = ref(0)
const kindIndex = ref(0)
const kindValues = ['incoming', 'processing']
const kindLabels = ['来件不良品', '加工不良品']
const sourceValues = ['line_head', 'line_tail']
const lineLabels = computed(() => lines.value.map((item) => item.code + ' ' + item.name))
const filteredCategories = computed(() => categories.value.filter((item) => item.kind === kindValues[kindIndex.value]))
const selectedLine = computed(() => lines.value[lineIndex.value] || null)
const selectedLineLabel = computed(() => lineLabels.value[lineIndex.value] || '未分配产线')
const visibleRecords = computed(() => isManagement.value
  ? records.value.filter((record) => record.kind === kindValues[kindIndex.value])
  : records.value)
const openCount = computed(() => visibleRecords.value.filter((record) => remaining(record) > 0).length)
const standardReasons = ['压伤', '划伤', '掉漆', '原材不良', '其他']
const defectTables = computed(() => ['processing', 'incoming'].map((kind) => {
  const title = kind === 'incoming' ? '来件不良品' : '加工不良品'
  const sourceRecords = records.value.filter((record) => record.kind === kind)
  const tableLines = isManagement.value ? lines.value : (selectedLine.value ? [selectedLine.value] : [])
  const names = [...new Set([
    ...standardReasons,
    ...categories.value.filter((category) => category.kind === kind).map((category) => category.name),
    ...sourceRecords.map((record) => record.category_name || categoryName(record.category_id))
  ])]
  const grouped = tableLines.flatMap((line) => names.map((name) => {
    const matching = sourceRecords.filter((record) => Number(record.line_id) === Number(line.id)
      && (record.category_name || categoryName(record.category_id)) === name)
    const quantity = matching.reduce((sum, record) => sum + remaining(record), 0)
    return {
      key: `${kind}-${line.id}-${name}`,
      lineId: line.id,
      lineName: line.name || line.code,
      categoryName: name,
      quantity,
      totalQuantity: matching.reduce((sum, record) => sum + Number(record.quantity || 0), 0),
      records: matching
    }
  }))
  return { kind, title, records: grouped, total: grouped.reduce((sum, group) => sum + group.quantity, 0) }
}))
const lineSummaries = computed(() => lines.value.map((line) => ({
  id: line.id,
  label: line.code + ' ' + line.name,
  incoming: records.value.filter((record) => Number(record.line_id) === Number(line.id) && record.kind === 'incoming').reduce((sum, record) => sum + remaining(record), 0),
  processing: records.value.filter((record) => Number(record.line_id) === Number(line.id) && record.kind === 'processing').reduce((sum, record) => sum + remaining(record), 0)
})))

onLoad((options = {}) => { if (options.kind === 'processing') kindIndex.value = 1 })
onShow(async () => { if (!canAccess.value) return uni.navigateBack(); await loadData() })

async function loadData() {
  const lineId = isManagement.value
    ? undefined
    : (selectedLine.value && selectedLine.value.id) || user.lineId || -1
  const results = await Promise.allSettled([
    getBackendLines(),
    getBackendDefectCategories(),
    getBackendDefects({ lineId, recordedDate: todayDate() })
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
}

function todayDate() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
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

function remaining(record) { return Math.max(0, Number(record.quantity || 0) - Number(record.written_off_quantity || 0)) }
function lineName(id) { const item = lines.value.find((line) => Number(line.id) === Number(id)); return item ? item.name : '未知产线' }
function categoryName(id) { const item = categories.value.find((category) => category.id === id); return item ? item.name : '未知类别' }
function kindName(value) { return value === 'incoming' ? '来件不良品' : '加工不良品' }
function sourceName(value) { return value === 'line_head' ? '线头' : '线尾' }
function formatTime(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '' }
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.refresh { color: #4d6bfe; font-size: 25rpx; padding: 12rpx; }
.section { background: #fff; border-radius: 12rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.section-note, .source-hint, .line-hint { color: #8c959f; font-size: 22rpx; }
.summary-row { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 12rpx; padding: 14rpx 0; border-bottom: 1rpx solid #f0f1f3; color: #4b535c; font-size: 23rpx; text-align: center; }
.summary-row text:first-child { text-align: left; }
.summary-head { color: #8c959f; font-size: 21rpx; }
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
.defect-section { overflow-x: auto; }
.defect-section .record { display: grid; grid-template-columns: 150rpx 220rpx 120rpx 130rpx; min-width: 650rpx; gap: 8rpx; justify-content: initial; }
.defect-section .record-cell, .defect-section .record-head text, .defect-section .record-total text { min-width: 0; overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.defect-section .record-head, .defect-section .record-total { background: #f7f8fa; font-size: 22rpx; font-weight: 600; }
.defect-section .record-empty { display: block; min-width: 650rpx; color: #8c959f; font-size: 23rpx; text-align: center; }
.defect-section .record-head text, .defect-section .record-total text { padding: 10rpx 4rpx; }
.defect-section .record-total { color: #1f2329; }
.record:last-child { border-bottom: 0; }
.record-main { min-width: 0; flex: 1; }
.record-title { color: #1f2329; font-size: 28rpx; font-weight: 600; }
.record-meta { color: #8c959f; font-size: 22rpx; margin-top: 7rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.record-action { margin-left: 16rpx; padding: 14rpx 16rpx; border-radius: 8rpx; background: #1f2329; color: #fff; font-size: 23rpx; white-space: nowrap; }
.written { margin-left: 16rpx; color: #8c959f; font-size: 23rpx; white-space: nowrap; }
</style>
