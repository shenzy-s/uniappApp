<template>
  <uni-popup ref="popup" type="bottom">
    <view class="amount-tree-popup">
      <view class="amount-tree-head">
        <view>
          <text>{{ widgetTitle }}</text>
          <text>{{ widgetSubtitle }}</text>
        </view>
        <button @click="close">
          <uni-icons type="closeempty" size="22" color="#64748b" />
        </button>
      </view>

      <scroll-view scroll-y class="amount-tree-scroll">
        <view v-if="widgetStats.length" class="amount-tree-stats">
          <view v-for="stat in widgetStats" :key="stat.label">
            <text>{{ stat.label }}</text>
            <text>{{ stat.value }}</text>
          </view>
        </view>

        <view v-for="section in amountTreeSections" :key="section.key" class="amount-tree-section">
          <view class="amount-tree-section-head">
            <view>
              <text>{{ section.title }}</text>
              <text>{{ section.subtitle }}</text>
            </view>
            <text v-if="section.totalText">{{ section.totalText }}</text>
          </view>
          <view v-if="!section.rows.length" class="amount-tree-empty">{{ section.emptyText }}</view>
          <scroll-view v-else scroll-x class="amount-tree-table-scroll">
            <view class="amount-tree-table" :style="{ minWidth: amountTreeTableWidth(section) }">
              <view class="amount-tree-table-row amount-tree-table-head" :style="{ gridTemplateColumns: amountTreeGridColumns(section) }">
                <text v-for="column in section.columns" :key="column.key">{{ column.label }}</text>
              </view>
              <view
                v-for="row in section.visibleRows"
                :key="row.key"
                class="amount-tree-table-row"
                :class="`kind-${row.rowKind || 'item'}`"
                :style="{ gridTemplateColumns: amountTreeGridColumns(section) }"
              >
                <view
                  v-for="(column, columnIndex) in section.columns"
                  :key="column.key"
                  :class="columnIndex === 0 ? 'amount-tree-node-cell' : 'amount-tree-cell'"
                >
                  <button
                    v-if="columnIndex === 0"
                    class="amount-tree-node"
                    :style="{ paddingLeft: `${12 + row.depth * 28}rpx` }"
                    @click="toggleAmountTreeRow(row)"
                  >
                    <uni-icons
                      v-if="row.children.length"
                      :type="amountTreeRowExpanded(row) ? 'bottom' : 'right'"
                      size="13"
                      color="#64748b"
                    />
                    <text v-else class="amount-tree-leaf-dot"></text>
                    <text>{{ amountTreeCell(row.source, column.key) }}</text>
                  </button>
                  <text v-else>{{ amountTreeCell(row.source, column.key) }}</text>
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
const expandedRows = ref({})
const AMOUNT_TREE_FALLBACK_COLUMNS = [
  { key: 'node', label: '层级对象' },
  { key: 'supplierName', label: '供应商' },
  { key: 'supplierStatus', label: '接单状态' },
  { key: 'quantity', label: '数量' },
  { key: 'amount', label: '金额' },
  { key: 'amountSource', label: '金额来源' },
  { key: 'reconciliationStatus', label: '对账状态' },
  { key: 'reconciliationProgress', label: '对账进度' },
  { key: 'reconcileStatementNo', label: '对账单号' }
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
    if (text) return text
  }
  return ''
}

function displayText(value, fallback = '-') {
  const text = firstText(value)
  return text || fallback
}

function normalizeColumn(column = {}, index = 0) {
  const source = record(column)
  const key = firstText(source.key, source.prop, source.field, source.name, index === 0 ? 'node' : `field_${index}`)
  return {
    key,
    label: firstText(source.label, source.title, source.name, key)
  }
}

function inferColumns(rows = []) {
  const rowKeys = new Set(rows.flatMap((row) => Object.keys(record(row))))
  const prioritizedColumns = AMOUNT_TREE_FALLBACK_COLUMNS.filter((column) => rowKeys.has(column.key))
  if (prioritizedColumns.length) return prioritizedColumns
  const firstRow = record(rows[0])
  const keys = Object.keys(firstRow).filter((key) => !['children', 'rowKind', 'row_kind'].includes(key)).slice(0, 6)
  if (keys.length) return keys.map((key, index) => normalizeColumn({ key, label: index === 0 ? '层级对象' : key }, index))
  return AMOUNT_TREE_FALLBACK_COLUMNS.filter((column) => ['node', 'amount'].includes(column.key))
}

function amountTreeRowKind(row = {}) {
  return firstText(row.rowKind, row.row_kind, row.kind, row.type).toLowerCase()
}

function rowDefaultExpanded(row = {}) {
  return ['project', 'mold'].includes(amountTreeRowKind(row))
}

function normalizeAmountRow(row = {}, key = 'row', depth = 0) {
  const source = record(row)
  const children = normalizeList(source.children).map((child, index) => normalizeAmountRow(child, `${key}-${index}`, depth + 1))
  return {
    key,
    source,
    depth,
    rowKind: amountTreeRowKind(source),
    children
  }
}

function flattenRows(rows = [], result = []) {
  rows.forEach((row) => {
    result.push(row)
    if (row.children.length && amountTreeRowExpanded(row)) flattenRows(row.children, result)
  })
  return result
}

function normalizeSection(section = {}, index = 0) {
  const source = record(section)
  const rows = normalizeList(source.rows).map((row, rowIndex) => normalizeAmountRow(row, `section-${index}-${rowIndex}`))
  const columns = normalizeList(source.columns).map(normalizeColumn)
  return {
    key: firstText(source.id, source.key, source.title, `section-${index}`),
    title: firstText(source.title, source.name, '项目金额层级'),
    subtitle: firstText(source.subtitle, source.description, source.desc),
    totalText: firstText(source.total) ? `${source.total}${firstText(source.unit)}` : '',
    emptyText: firstText(source.emptyText, source.empty_text, '暂无金额明细'),
    columns: columns.length ? columns : inferColumns(rows.map((row) => row.source)),
    rows,
    visibleRows: flattenRows(rows)
  }
}

const widgetTitle = computed(() => firstText(selectedWidget.value.title, selectedWidget.value.label, '项目采购金额'))
const widgetSubtitle = computed(() => firstText(selectedWidget.value.subtitle, selectedWidget.value.description, selectedWidget.value.desc, '实时金额明细'))
const widgetStats = computed(() => normalizeList(selectedWidget.value.stats).map((stat, index) => {
  const item = record(stat)
  return {
    label: firstText(item.label, item.name, item.key, `字段 ${index + 1}`),
    value: displayText(firstText(item.value, item.text, item.content))
  }
}).filter((stat) => stat.label && stat.value))
const amountTreeSections = computed(() => normalizeList(selectedWidget.value.sections).map(normalizeSection).filter((section) => section.title))

function amountTreeGridColumns(section = {}) {
  const count = Math.max(section.columns?.length || 0, 2)
  return section.columns?.map((column, index) => index === 0 ? 'minmax(360rpx, 1.5fr)' : 'minmax(180rpx, 1fr)').join(' ') || `repeat(${count}, minmax(180rpx, 1fr))`
}

function amountTreeTableWidth(section = {}) {
  const count = Math.max(section.columns?.length || 0, 2)
  return `${360 + Math.max(count - 1, 1) * 190}rpx`
}

function shouldFormatMoney(key = '') {
  return /amount|price|金额|费用|money|total/i.test(String(key || ''))
}

function formatMoney(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const text = firstText(value)
  if (!/^-?\d+(\.\d+)?$/.test(text)) return text
  const numberValue = Number(text)
  return Number.isFinite(numberValue)
    ? `¥${numberValue.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : text
}

function amountTreeCell(row = {}, key = '') {
  const value = record(row)[key]
  return displayText(shouldFormatMoney(key) ? formatMoney(value) : value)
}

function amountTreeRowExpanded(row = {}) {
  if (!row.children?.length) return false
  if (Object.prototype.hasOwnProperty.call(expandedRows.value, row.key)) return expandedRows.value[row.key]
  return rowDefaultExpanded(row.source)
}

function toggleAmountTreeRow(row = {}) {
  if (!row.children?.length) return
  expandedRows.value = {
    ...expandedRows.value,
    [row.key]: !amountTreeRowExpanded(row)
  }
}

function open(widget = {}) {
  selectedWidget.value = record(widget)
  expandedRows.value = {}
  popup.value?.open('bottom')
}

function close() {
  popup.value?.close()
}

defineExpose({ open, close })
</script>

<style scoped>
.amount-tree-popup {
  height: 82vh;
  padding: 22rpx 22rpx calc(22rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f8fafc;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.amount-tree-head {
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #dbe4ef;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}
.amount-tree-head > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.amount-tree-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
}
.amount-tree-head text:last-child {
  color: #64748b;
  font-size: 22rpx;
}
.amount-tree-head button {
  flex: 0 0 56rpx;
  width: 56rpx;
  height: 56rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.amount-tree-head button::after {
  border: 0;
}
.amount-tree-scroll {
  flex: 1;
  min-height: 0;
  padding-top: 18rpx;
}
.amount-tree-stats {
  margin-bottom: 16rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.amount-tree-stats view {
  min-width: 0;
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  display: grid;
  gap: 5rpx;
}
.amount-tree-stats text:first-child {
  color: #64748b;
  font-size: 20rpx;
}
.amount-tree-stats text:last-child {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
  word-break: break-all;
}
.amount-tree-section {
  margin-bottom: 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  overflow: hidden;
}
.amount-tree-section-head {
  min-height: 72rpx;
  padding: 14rpx 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.amount-tree-section-head > view {
  min-width: 0;
  display: grid;
  gap: 3rpx;
}
.amount-tree-section-head > view text:first-child {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
}
.amount-tree-section-head > view text:last-child,
.amount-tree-section-head > text {
  color: #64748b;
  font-size: 20rpx;
}
.amount-tree-empty {
  padding: 24rpx;
  color: #64748b;
  font-size: 23rpx;
}
.amount-tree-table-scroll {
  width: 100%;
}
.amount-tree-table {
  width: max-content;
}
.amount-tree-table-row {
  display: grid;
  min-height: 62rpx;
}
.amount-tree-table-head {
  background: #eef2f7;
}
.amount-tree-table-head text,
.amount-tree-cell,
.amount-tree-node-cell {
  min-width: 0;
  padding: 12rpx;
  border-right: 1rpx solid #e2e8f0;
  border-bottom: 1rpx solid #e2e8f0;
  box-sizing: border-box;
  color: #334155;
  font-size: 22rpx;
  line-height: 1.35;
}
.amount-tree-table-head text {
  color: #64748b;
  font-weight: 900;
}
.amount-tree-node-cell {
  padding: 0;
}
.amount-tree-node {
  width: 100%;
  min-height: 62rpx;
  margin: 0;
  padding-top: 0;
  padding-right: 12rpx;
  padding-bottom: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8rpx;
  text-align: left;
  box-sizing: border-box;
}
.amount-tree-node::after {
  border: 0;
}
.amount-tree-node text:last-child {
  min-width: 0;
  overflow: hidden;
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.amount-tree-leaf-dot {
  flex: 0 0 12rpx;
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #cbd5e1;
}
.kind-project .amount-tree-node text:last-child,
.kind-mold .amount-tree-node text:last-child {
  font-weight: 900;
}
</style>
