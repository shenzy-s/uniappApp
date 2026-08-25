<template>
  <uni-popup ref="popup" type="bottom">
    <view class="part-status-popup">
      <view class="part-status-head">
        <view>
          <text>{{ widgetTitle }}</text>
          <text>{{ widgetSubtitle }}</text>
        </view>
        <button @click="close">
          <uni-icons type="closeempty" size="22" color="#64748b" />
        </button>
      </view>

      <scroll-view scroll-y class="part-status-scroll">
        <view v-if="widgetStats.length" class="part-status-stats">
          <view v-for="stat in widgetStats" :key="stat.label">
            <text>{{ stat.label }}</text>
            <text>{{ stat.value }}</text>
          </view>
        </view>

        <view v-for="section in timelineSections" :key="section.key" class="part-status-section">
          <view class="part-status-section-head">
            <view>
              <text>{{ section.title }}</text>
              <text>{{ section.subtitle }}</text>
            </view>
            <text v-if="section.totalText">{{ section.totalText }}</text>
          </view>

          <view v-if="!section.rows.length" class="part-status-empty">{{ section.emptyText }}</view>
          <view v-else class="part-status-timeline">
            <view
              v-for="(row, index) in section.rows"
              :key="row.key"
              :class="['part-status-node', { 'is-delay': row.delayFlag === '是', 'is-current': row.current }]"
            >
              <view class="part-status-marker">{{ index + 1 }}</view>
              <view class="part-status-node-body">
                <button class="part-status-trigger" @click="toggleNode(row.key)">
                  <view class="part-status-summary">
                    <view class="part-status-primary">
                      <text>{{ displayText(row.stage, '流程节点') }}</text>
                      <text>{{ displayText(row.status, '暂无状态') }}</text>
                      <text v-if="row.current">当前</text>
                    </view>
                    <view class="part-status-identity">
                      <text v-if="row.documentNo">{{ documentLabel(row) }}：{{ row.documentNo }}</text>
                      <text v-if="row.time">{{ timeLabel(row) }}：{{ row.time }}</text>
                    </view>
                    <view v-if="row.supplierName || row.currentExpectedDate || row.delayFlag === '是'" class="part-status-meta">
                      <text v-if="row.supplierName">供应商：{{ row.supplierName }}</text>
                      <text v-if="row.currentExpectedDate">当前交期：{{ row.currentExpectedDate }}</text>
                      <text v-if="row.delayFlag === '是'" class="delay-tag">已延期</text>
                    </view>
                  </view>
                  <uni-icons :type="nodeExpanded(row.key) ? 'bottom' : 'right'" size="15" color="#64748b" />
                </button>

                <view v-if="nodeExpanded(row.key)" class="part-status-details">
                  <view v-for="field in detailFields(row)" :key="field.key" :class="{ wide: field.wide }">
                    <text>{{ field.label }}</text>
                    <text>{{ field.value }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref } from 'vue'

const popup = ref(null)
const selectedWidget = ref({})
const expandedNodes = ref({})

const DETAIL_FIELDS = [
  { key: 'stage', label: '阶段' },
  { key: 'documentType', label: '单据类型' },
  { key: 'documentNo', label: '单据号', wide: true },
  { key: 'status', label: '状态' },
  { key: 'quantity', label: '数量' },
  { key: 'time', label: '时间' },
  { key: 'module', label: '模块' },
  { key: 'supplierName', label: '供应商', wide: true },
  { key: 'requiredDeliveryDate', label: '要求交期' },
  { key: 'supplierPromisedDeliveryDate', label: '供应商承诺交期' },
  { key: 'currentExpectedDate', label: '当前有效交期' },
  { key: 'delayFlag', label: '是否延期' },
  { key: 'delayReason', label: '延期原因', wide: true },
  { key: 'logisticsNo', label: '物流单号' },
  { key: 'description', label: '说明', wide: true }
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

function moduleLabel(value) {
  const text = firstText(value)
  if (!text) return ''
  const labels = {
    warehouse_quality_inspection: '仓库质检',
    quality_inspection: '品质检验',
    quality_supplier_collaboration: '品质分发外部协同',
    supplier_return: '供应商退货',
    warehouse: '仓库',
    procurement: '采购',
    quality: '品质'
  }
  const key = text.toLowerCase().replace(/[-\s]+/g, '_')
  return labels[key] || text
}

function rowKey(row = {}, index = 0) {
  return [
    firstText(row.stage, row.stageCode, '节点'),
    firstText(row.documentNo, row.document_no, '无单据'),
    firstText(row.time, row.createdAt, '无时间'),
    index
  ].join('|')
}

function normalizeRow(row = {}, index = 0) {
  const source = record(row)
  const normalized = {
    key: rowKey(source, index),
    stage: firstText(source.stage),
    stageCode: firstText(source.stageCode, source.stage_code).toLowerCase(),
    documentType: firstText(source.documentType, source.document_type),
    documentNo: firstText(source.documentNo, source.document_no),
    status: firstText(source.status, source.statusLabel, source.status_label),
    quantity: firstText(source.quantity, source.qty),
    time: firstText(source.time, source.operationTime, source.operation_time, source.createdAt, source.created_at),
    module: moduleLabel(firstText(source.module, source.moduleName, source.module_name)),
    supplierName: firstText(source.supplierName, source.supplier_name),
    requiredDeliveryDate: firstText(source.requiredDeliveryDate, source.required_delivery_date),
    supplierPromisedDeliveryDate: firstText(source.supplierPromisedDeliveryDate, source.supplier_promised_delivery_date),
    currentExpectedDate: firstText(source.currentExpectedDate, source.current_expected_date),
    delayFlag: firstText(source.delayFlag, source.delay_flag) === '是' || source.delayFlag === true || source.delay_flag === true ? '是' : firstText(source.delayFlag, source.delay_flag),
    delayReason: firstText(source.delayReason, source.delay_reason),
    logisticsNo: firstText(source.logisticsNo, source.logistics_no),
    description: firstText(source.description, source.remark, source.note),
    nodeState: firstText(source.nodeState, source.node_state).toLowerCase()
  }
  normalized.current = normalized.nodeState === 'current'
  return normalized
}

function normalizeSection(section = {}, index = 0) {
  const source = record(section)
  const rows = normalizeList(source.rows).map(normalizeRow)
  return {
    key: firstText(source.key, source.title, `section-${index}`),
    title: firstText(source.title, '流程节点'),
    subtitle: firstText(source.subtitle, source.description, `${rows.length} 个节点`),
    totalText: source.total !== undefined && source.total !== null ? `${source.total}${firstText(source.unit)}` : '',
    emptyText: firstText(source.emptyText, source.empty_text, '暂无流程节点记录'),
    rows
  }
}

const widgetTitle = computed(() => displayText(selectedWidget.value.title, '零件状态详情'))
const widgetSubtitle = computed(() => displayText(selectedWidget.value.subtitle, '零件状态查询（只读）'))
const widgetStats = computed(() => normalizeList(selectedWidget.value.stats).map((item, index) => {
  const source = record(item)
  return {
    label: firstText(source.label, source.name, source.key, `字段 ${index + 1}`),
    value: displayText(firstText(source.value, source.text, source.content))
  }
}).filter((item) => item.label).slice(0, 8))
const timelineSections = computed(() => normalizeList(selectedWidget.value.sections).map(normalizeSection))

function preferredExpandedKeys(sections = []) {
  const rows = sections.flatMap((section) => section.rows)
  const current = rows.filter((row) => row.current || row.nodeState === 'pending').map((row) => row.key)
  if (current.length) return current
  const latest = rows[rows.length - 1]
  return latest ? [latest.key] : []
}

function open(widget = {}) {
  selectedWidget.value = record(widget)
  const sections = normalizeList(selectedWidget.value.sections).map(normalizeSection)
  expandedNodes.value = Object.fromEntries(preferredExpandedKeys(sections).map((key) => [key, true]))
  popup.value?.open()
}

function close() {
  popup.value?.close()
}

function toggleNode(key) {
  expandedNodes.value = { ...expandedNodes.value, [key]: !expandedNodes.value[key] }
}

function nodeExpanded(key) {
  return expandedNodes.value[key] === true
}

function detailFields(row = {}) {
  return DETAIL_FIELDS.map((field) => {
    const value = field.key === 'delayFlag' && row.delayFlag !== '是'
      ? firstText(row.delayFlag, '否')
      : firstText(row[field.key])
    return value ? { ...field, value } : null
  }).filter(Boolean)
}

function documentLabel(row = {}) {
  const code = firstText(row.stageCode)
  const labels = {
    design: '设计上传文件名',
    design_upload: '设计上传文件名',
    request: '采购申请单号',
    order: '采购下单号',
    supplier: '采购订单号',
    delivery: '发货单号',
    arrival: '发货单号',
    inbound: '入库单号',
    quality: '质检单号',
    inventory: '库存记录号',
    exception: '异常关联单号'
  }
  return labels[code] || '业务单号'
}

function timeLabel(row = {}) {
  const code = firstText(row.stageCode)
  if (['delivery', 'replacement_delivery'].includes(code)) return '发货时间'
  if (['arrival', 'replacement_arrival'].includes(code)) return '确认时间'
  if (code === 'supplier_return') return '退货时间'
  if (['exception', 'supplier_negotiation'].includes(code)) return '进入时间'
  return row.nodeState === 'completed' ? '完成时间' : '进入时间'
}

defineExpose({ open, close })
</script>

<style scoped>
.part-status-popup {
  height: 82vh;
  padding: 24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f4f7fb;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.part-status-head {
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #dbe4ef;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}

.part-status-head > view {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 4rpx;
}

.part-status-head text:first-child {
  font-size: 30rpx;
  font-weight: 900;
  color: #0f172a;
}

.part-status-head text:last-child {
  font-size: 22rpx;
  color: #64748b;
}

.part-status-head button {
  flex: 0 0 56rpx;
  width: 56rpx;
  height: 56rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.part-status-head button::after,
.part-status-trigger::after {
  border: 0;
}

.part-status-scroll {
  flex: 1;
  min-height: 0;
  padding: 18rpx 0;
}

.part-status-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
  margin-bottom: 16rpx;
}

.part-status-stats view {
  min-width: 0;
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: grid;
  gap: 5rpx;
}

.part-status-stats text:first-child {
  font-size: 19rpx;
  color: #64748b;
}

.part-status-stats text:last-child {
  font-size: 23rpx;
  font-weight: 900;
  color: #0f172a;
  word-break: break-all;
}

.part-status-section {
  overflow: hidden;
  border: 1rpx solid #dbe4ef;
  border-radius: 14rpx;
  background: #fff;
}

.part-status-section-head {
  padding: 16rpx 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.part-status-section-head > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}

.part-status-section-head text:first-child {
  font-size: 25rpx;
  font-weight: 900;
  color: #0f172a;
}

.part-status-section-head text:last-child {
  font-size: 20rpx;
  color: #64748b;
}

.part-status-empty {
  padding: 28rpx;
  color: #64748b;
  font-size: 23rpx;
  text-align: center;
}

.part-status-timeline {
  display: grid;
  gap: 14rpx;
  padding: 16rpx;
}

.part-status-node {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}

.part-status-marker {
  flex: 0 0 42rpx;
  width: 42rpx;
  height: 42rpx;
  margin-top: 12rpx;
  border-radius: 50%;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 20rpx;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}

.part-status-node.is-current .part-status-marker {
  background: #dcfce7;
  color: #15803d;
}

.part-status-node.is-delay .part-status-marker {
  background: #fee2e2;
  color: #dc2626;
}

.part-status-node-body {
  min-width: 0;
  flex: 1;
  border: 1rpx solid #dbe4ef;
  border-radius: 13rpx;
  background: #fff;
}

.part-status-trigger {
  width: 100%;
  margin: 0;
  padding: 15rpx;
  border: 0;
  background: transparent;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.part-status-summary {
  min-width: 0;
  display: grid;
  gap: 8rpx;
}

.part-status-primary,
.part-status-identity,
.part-status-meta {
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
}

.part-status-primary text:first-child {
  max-width: 220rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 24rpx;
  font-weight: 900;
  color: #0f172a;
}

.part-status-primary text:nth-child(2) {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 18rpx;
  font-weight: 800;
}

.part-status-primary text:nth-child(3) {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #dcfce7;
  color: #15803d;
  font-size: 18rpx;
  font-weight: 800;
}

.part-status-identity text,
.part-status-meta text {
  max-width: 100%;
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.45;
  word-break: break-all;
}

.part-status-meta .delay-tag {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #fee2e2;
  color: #dc2626;
  font-weight: 900;
}

.part-status-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rpx;
  padding: 1rpx;
  border-top: 1rpx solid #e2e8f0;
  background: #e2e8f0;
}

.part-status-details view {
  min-width: 0;
  padding: 12rpx;
  background: #f8fafc;
  display: grid;
  gap: 5rpx;
}

.part-status-details view.wide {
  grid-column: 1 / -1;
}

.part-status-details text:first-child {
  color: #64748b;
  font-size: 18rpx;
}

.part-status-details text:last-child {
  color: #0f172a;
  font-size: 21rpx;
  font-weight: 800;
  word-break: break-all;
}
</style>
