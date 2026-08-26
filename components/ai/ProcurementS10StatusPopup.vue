<template>
  <uni-popup ref="popup" type="bottom">
    <view class="s10-status-popup">
      <view class="s10-status-head">
        <view>
          <text>{{ widgetTitle }}</text>
          <text>{{ widgetSubtitle }}</text>
        </view>
        <button class="s10-status-close" @click="close">
          <uni-icons type="closeempty" size="22" color="#64748b" />
        </button>
      </view>

      <scroll-view scroll-y class="s10-status-scroll">
        <view v-if="widgetStats.length" class="s10-status-stats">
          <view v-for="stat in widgetStats" :key="stat.label">
            <text>{{ stat.label }}</text>
            <text>{{ stat.value }}</text>
          </view>
        </view>

        <view v-for="section in normalizedSections" :key="section.key" class="s10-section">
          <view class="s10-section-head">
            <view>
              <text>{{ section.title }}</text>
              <text>{{ section.subtitle }}</text>
            </view>
            <text v-if="section.totalText">{{ section.totalText }}</text>
          </view>

          <view v-if="!section.rows.length" class="s10-empty">{{ section.emptyText }}</view>
          <scroll-view v-else scroll-x class="s10-table-scroll">
            <view class="s10-table" :style="{ minWidth: tableMinWidth(section) }">
              <view class="s10-table-row s10-table-head" :style="{ gridTemplateColumns: gridColumns(section) }">
                <text v-for="column in section.columns" :key="column.key">{{ column.label }}</text>
              </view>
              <view
                v-for="row in section.rows"
                :key="row.key"
                class="s10-table-row"
                :style="{ gridTemplateColumns: gridColumns(section) }"
              >
                <view v-for="column in section.columns" :key="column.key" class="s10-cell">
                  <text>{{ cellText(row.source, column.key) }}</text>
                  <text v-if="column.index === 0 && row.childText" class="s10-child-text">
                    {{ row.childText }}
                  </text>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
      </scroll-view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref } from 'vue'

const popup = ref(null)
const selectedWidget = ref({})

const FALLBACK_COLUMNS = [
  { key: 'requestNo', label: '采购申请号' },
  { key: 'groupNo', label: '拆单组' },
  { key: 'orderNo', label: '采购订单' },
  { key: 'supplierName', label: '供应商' },
  { key: 'currentStageCode', label: '当前阶段' },
  { key: 'currentExpectedDate', label: '当前有效交期' },
  { key: 'unissuedStatus', label: '未下单状态' },
  { key: 'delayFlag', label: '是否延期' },
  { key: 'source', label: '风险来源' },
  { key: 'processStatusLabel', label: '处理状态' }
]

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (value === undefined || value === null || value === '') return []
  return [value]
}

function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text && !['-', '—', 'null', 'undefined'].includes(text.toLowerCase())) return text
  }
  return ''
}

function displayText(value, fallback = '-') {
  return firstText(value) || fallback
}

function normalizeColumn(column = {}, index = 0) {
  const source = record(column)
  const key = firstText(source.key, source.prop, source.field, source.name, index === 0 ? 'name' : `field_${index}`)
  return {
    key,
    index,
    label: firstText(source.label, source.title, source.name, key)
  }
}

function inferColumns(rows = []) {
  const keys = new Set(rows.flatMap((row) => Object.keys(record(row))))
  const prioritized = FALLBACK_COLUMNS.filter((column) => keys.has(column.key))
  if (prioritized.length) return prioritized.map(normalizeColumn)
  const first = record(rows[0])
  return Object.keys(first)
    .filter((key) => !['children'].includes(key))
    .slice(0, 6)
    .map((key, index) => normalizeColumn({ key, label: key }, index))
}

function childSummary(children = []) {
  return normalizeList(children)
    .map((child) => {
      const row = record(child)
      return [
        firstText(row.materialNo, row.partNo, row.name, row.materialName),
        firstText(row.deliveryQty, row.quantity, row.qty),
        firstText(row.receivedQty)
      ].filter(Boolean).join(' / ')
    })
    .filter(Boolean)
    .slice(0, 3)
    .join('；')
}

function normalizeRow(row = {}, index = 0) {
  const source = record(row)
  return {
    key: [
      firstText(source.id, source.requestNo, source.groupNo, source.orderNo, source.deliveryNo),
      index
    ].join('|'),
    source,
    childText: childSummary(source.children)
  }
}

function normalizeSection(section = {}, index = 0) {
  const source = record(section)
  const rows = normalizeList(source.rows).map(normalizeRow)
  const columns = normalizeList(source.columns).map(normalizeColumn)
  return {
    key: firstText(source.id, source.key, source.title, `section-${index}`),
    title: firstText(source.title, source.name, '采购明细'),
    subtitle: firstText(source.subtitle, source.description, source.desc),
    totalText: source.total !== undefined && source.total !== null
      ? `${source.total}${firstText(source.unit)}`
      : '',
    emptyText: firstText(source.emptyText, source.empty_text, '暂无明细'),
    columns: columns.length ? columns : inferColumns(rows.map((row) => row.source)),
    rows
  }
}

const widgetTitle = computed(() => displayText(selectedWidget.value.title, '采购进度明细'))
const widgetSubtitle = computed(() => displayText(selectedWidget.value.subtitle, '当前项目'))
const widgetStats = computed(() => normalizeList(selectedWidget.value.stats).map((stat, index) => {
  const item = record(stat)
  return {
    label: firstText(item.label, item.name, item.key, `字段 ${index + 1}`),
    value: displayText(firstText(item.value, item.text, item.content))
  }
}).filter((item) => item.label).slice(0, 8))
const normalizedSections = computed(() => normalizeList(selectedWidget.value.sections).map(normalizeSection))

function gridColumns(section = {}) {
  const count = Math.max(section.columns?.length || 0, 2)
  return section.columns?.map((column, index) => (
    index === 0 ? 'minmax(260rpx, 1.25fr)' : 'minmax(190rpx, 1fr)'
  )).join(' ') || `repeat(${count}, minmax(190rpx, 1fr))`
}

function tableMinWidth(section = {}) {
  const count = Math.max(section.columns?.length || 0, 2)
  return `${280 + Math.max(count - 1, 1) * 200}rpx`
}

function cellText(row = {}, key = '') {
  return displayText(record(row)[key])
}

function open(widget = {}) {
  selectedWidget.value = record(widget)
  popup.value?.open('bottom')
}

function close() {
  popup.value?.close()
}

defineExpose({ open, close })
</script>

<style scoped>
.s10-status-popup {
  height: 82vh;
  padding: 22rpx 22rpx calc(22rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f8fafc;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.s10-status-head {
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #dbe4ef;
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.s10-status-head > view {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 5rpx;
}
.s10-status-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
}
.s10-status-head text:last-child {
  color: #64748b;
  font-size: 22rpx;
}
.s10-status-close {
  width: 56rpx;
  height: 56rpx;
  min-height: 56rpx;
  flex: 0 0 56rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  box-sizing: border-box;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  overflow: visible;
}
.s10-status-close::after {
  border: 0;
}
.s10-status-close :deep(.uni-icons) {
  display: block;
  width: 22px;
  height: 22px;
  line-height: 22px;
}
.s10-status-scroll {
  min-height: 0;
  flex: 1;
  padding-top: 18rpx;
}
.s10-status-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-bottom: 18rpx;
}
.s10-status-stats view {
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: grid;
  gap: 5rpx;
}
.s10-status-stats text:first-child {
  color: #64748b;
  font-size: 20rpx;
}
.s10-status-stats text:last-child {
  color: #0f172a;
  font-size: 28rpx;
  font-weight: 900;
}
.s10-section {
  margin-bottom: 18rpx;
  overflow: hidden;
  border: 1rpx solid #dbe4ef;
  border-radius: 14rpx;
  background: #fff;
}
.s10-section-head {
  padding: 16rpx 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.s10-section-head > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.s10-section-head text:first-child {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
}
.s10-section-head text:last-child,
.s10-section-head > text {
  color: #64748b;
  font-size: 20rpx;
}
.s10-empty {
  padding: 24rpx;
  color: #64748b;
  font-size: 22rpx;
}
.s10-table-scroll {
  width: 100%;
}
.s10-table {
  padding-bottom: 8rpx;
}
.s10-table-row {
  display: grid;
  border-bottom: 1rpx solid #e2e8f0;
}
.s10-table-row:last-child {
  border-bottom: 0;
}
.s10-table-head {
  background: #f8fafc;
}
.s10-table-head text,
.s10-cell {
  min-width: 0;
  padding: 14rpx 16rpx;
  box-sizing: border-box;
}
.s10-table-head text {
  color: #64748b;
  font-size: 20rpx;
  font-weight: 900;
}
.s10-cell {
  display: grid;
  gap: 4rpx;
}
.s10-cell text:first-child {
  color: #0f172a;
  font-size: 21rpx;
  line-height: 1.45;
  word-break: break-all;
}
.s10-child-text {
  color: #64748b !important;
  font-size: 19rpx !important;
}
</style>
