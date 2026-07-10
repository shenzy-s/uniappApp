<template>
  <view class="page">
    <view class="hero-panel">
      <view class="query-side">
        <view class="title-block">
          <text class="page-title">零件状态查询</text>
          <text class="page-subtitle">按模具号和零件号查看来源链路、数量分布和加工明细</text>
        </view>

        <view class="query-row">
          <view class="field required">
            <text class="field-label">模具号</text>
            <input v-model.trim="form.moldNo" class="field-input" placeholder="请输入模具号" confirm-type="next" />
          </view>
          <view class="field required">
            <text class="field-label">零件号</text>
            <input v-model.trim="form.partNo" class="field-input" placeholder="请输入零件号" confirm-type="next" />
          </view>
          <view class="field">
            <text class="field-label">项目号</text>
            <input v-model.trim="form.projectNo" class="field-input" placeholder="可选" confirm-type="search" @confirm="handleQuery" />
          </view>
          <view class="query-actions">
            <button class="primary-btn" :loading="loading" @click="handleQuery">查询</button>
            <button class="ghost-btn" :disabled="loading" @click="resetQuery">重置</button>
          </view>
        </view>
      </view>

      <view class="status-side">
        <view class="status-main">
          <text class="section-kicker">当前状态</text>
          <view class="status-line">
            <text :class="['status-pill', `tone-${statusTone(currentStatus.type)}`]">{{ currentStatus.label || '待查询' }}</text>
            <text class="status-desc">{{ currentStatus.description || '请输入模具号和零件号查询' }}</text>
          </view>
        </view>
        <view class="summary-grid">
          <view class="summary-item">
            <text>零件名称</text>
            <strong>{{ partInfo.partName || '-' }}</strong>
          </view>
          <view class="summary-item">
            <text>图号/版本</text>
            <strong>{{ drawingText }}</strong>
          </view>
          <view class="summary-item">
            <text>来源记录</text>
            <strong>{{ summary.sourceCount || 0 }}</strong>
          </view>
          <view class="summary-item">
            <text>总数量</text>
            <strong>{{ formatQty(quantitySummary.totalQty) }} {{ quantitySummary.unit || '件' }}</strong>
          </view>
        </view>
      </view>
    </view>

      <view class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">加工明细</text>
            <text class="panel-subtitle">来自排产与报工数据</text>
          </view>
          <view class="processing-summary">
            <text>{{ processingSummary.statusLabel || '待查询' }}</text>
            <strong>{{ processingSummary.progress ?? 0 }}%</strong>
            <text>{{ processingSummary.operationCount || 0 }} 道工序</text>
          </view>
        </view>

        <view v-if="processingPart" class="part-strip">
          <text>零件名称：{{ processingPart.partName || '-' }}</text>
          <text>材料：{{ processingPart.material || '-' }}</text>
          <text>规格：{{ processingPart.dimension || '-' }}</text>
          <text>工艺：{{ processingPart.processName || '-' }}</text>
        </view>

        <scroll-view scroll-x class="table-scroll">
          <view class="data-table processing-table">
            <view class="table-row table-head">
              <text>序号</text>
              <text>工单号</text>
              <text>工序</text>
              <text>面别</text>
              <text>机台</text>
              <text>计划时间</text>
              <text>实际时间</text>
              <text>状态</text>
              <text>进度</text>
              <text>委外</text>
              <text>最新报工</text>
            </view>
            <view v-for="(row, index) in processingOperations" :key="row.id || row.workOrderNo || index" class="table-row">
              <text>{{ row.sequence || index + 1 }}</text>
              <text>{{ row.workOrderNo || '-' }}</text>
              <text>{{ formatProcessName(row) }}</text>
              <text>{{ row.faceDetail || '-' }}</text>
              <text>{{ machineText(row) }}</text>
              <text>{{ formatRange(row.plannedStart, row.plannedEnd) }}</text>
              <text>{{ formatRange(row.actualStart, row.actualEnd) }}</text>
              <text>{{ row.statusLabel || row.status || '-' }}</text>
              <text>{{ row.progress ?? 0 }}%</text>
              <text>{{ row.isOutsourced ? '是' : '否' }}</text>
              <text>{{ formatTime(row.latestReportTime) }}</text>
            </view>
          </view>
        </scroll-view>
        <view v-if="!processingOperations.length" class="panel-empty">暂无加工明细</view>
      </view>

      <view class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">数量分布</text>
          </view>
          <text class="covered-text">已覆盖 {{ formatQty(quantitySummary.allocatedQty) }} / {{ formatQty(quantitySummary.totalQty) }} {{ quantitySummary.unit || '件' }}</text>
        </view>
        <view v-if="quantityBuckets.length" class="quantity-list">
          <view v-for="bucket in quantityBuckets" :key="bucket.key || bucket.label" class="quantity-row">
            <view class="quantity-head">
              <text :class="['bucket-tag', `tone-${statusTone(bucket.type)}`]">{{ bucket.label || '-' }}</text>
              <strong>{{ formatQty(bucket.qty) }} {{ bucket.unit || quantitySummary.unit || '件' }}</strong>
            </view>
            <view class="progress-track">
              <view class="progress-fill" :style="{ width: `${bucketPercent(bucket)}%` }" />
            </view>
            <view class="source-line">
              <text v-for="source in bucket.sources || []" :key="`${source.docNo || source.docTypeLabel}-${source.qty}`">
                {{ source.docNo || source.docTypeLabel || '-' }} · {{ source.statusLabel || '-' }}
              </text>
              <text v-if="!bucket.sources || !bucket.sources.length">-</text>
            </view>
          </view>
        </view>
        <view v-else class="panel-empty">暂无数量分布</view>
      </view>

      <view class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">流程节点</text>
          </view>
        </view>
        <view v-if="nodes.length" class="flow-list">
          <view v-for="node in nodes" :key="node.key || node.label" :class="['flow-node', `is-${node.state || 'pending'}`]">
            <view class="node-dot" />
            <view class="node-body">
              <text>{{ node.label || '-' }}</text>
              <text>{{ nodeText(node) }}</text>
            </view>
          </view>
        </view>
        <view v-else class="panel-empty">暂无流程节点</view>
      </view>

      <view class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">状态来源</text>
          </view>
          <button class="text-btn" :disabled="loading || !sourceRows.length" @click="handleQuery">刷新</button>
        </view>
        <scroll-view scroll-x class="table-scroll">
          <view class="data-table source-table">
            <view class="table-row table-head">
              <text>阶段</text>
              <text>单据类型</text>
              <text>单据号</text>
              <text>状态</text>
              <text>数量</text>
              <text>时间</text>
              <text>模块</text>
              <text>说明</text>
            </view>
            <view v-for="(row, index) in sourceRows" :key="`${row.docNo || index}-${row.eventTime || ''}`" class="table-row">
              <text>{{ row.sourceTypeLabel || '-' }}</text>
              <text>{{ row.docTypeLabel || '-' }}</text>
              <text>{{ row.docNo || '-' }}</text>
              <text>{{ row.statusLabel || '-' }}</text>
              <text>{{ formatQty(row.qty) }} {{ row.unit || '' }}</text>
              <text>{{ formatTime(row.eventTime) }}</text>
              <text>{{ row.module || '-' }}</text>
              <text>{{ row.remark || '-' }}</text>
            </view>
          </view>
        </scroll-view>
        <view v-if="!sourceRows.length" class="panel-empty">暂无来源记录</view>
      </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { partStatusApi } from '../../../api/partStatus/query'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const loading = ref(false)
const queried = ref(false)
const statusData = ref({})
const processingData = ref({})
const form = reactive({ moldNo: '', partNo: '', projectNo: '' })

const currentStatus = computed(() => statusData.value.currentStatus || {})
const partInfo = computed(() => statusData.value.part || {})
const summary = computed(() => statusData.value.summary || {})
const quantitySummary = computed(() => statusData.value.quantitySummary || {})
const quantityBuckets = computed(() => quantitySummary.value.buckets || [])
const nodes = computed(() => statusData.value.nodes || [])
const sourceRows = computed(() => statusData.value.sourceRows || [])
const processingSummary = computed(() => processingData.value.summary || {})
const processingOperations = computed(() => processingData.value.operations || [])
const processingPart = computed(() => processingData.value.part || null)
const drawingText = computed(() => {
  const drawingNo = partInfo.value.drawingNo || '-'
  const version = partInfo.value.drawingVersion ? ` / ${partInfo.value.drawingVersion}` : ''
  return `${drawingNo}${version}`
})

async function handleQuery() {
  if (!form.moldNo || !form.partNo) {
    toast.showToast('请先填写模具号和零件号')
    return
  }
  loading.value = true
  try {
    const params = {
      moldNo: form.moldNo,
      partNo: form.partNo,
      projectNo: form.projectNo || undefined,
    }
    const [statusResult, processingResult] = await Promise.all([
      partStatusApi.query(params),
      partStatusApi.processing(params),
    ])
    statusData.value = statusResult.data || {}
    processingData.value = processingResult.data || {}
    queried.value = true
  } catch (error) {
    toast.showErrorToast(error.message || '查询失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  form.moldNo = ''
  form.partNo = ''
  form.projectNo = ''
  statusData.value = {}
  processingData.value = {}
  queried.value = false
}

function formatQty(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number)) return '0'
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

function bucketPercent(bucket) {
  const total = Number(quantitySummary.value.totalQty || 0)
  const qty = Number(bucket?.qty || 0)
  if (!total || !Number.isFinite(total) || !Number.isFinite(qty)) return 0
  return Math.max(0, Math.min(100, Math.round((qty / total) * 100)))
}

function statusTone(type) {
  const value = String(type || '').toLowerCase()
  if (['success', 'primary', 'warning', 'danger', 'info'].includes(value)) return value
  return 'info'
}

function machineText(row = {}) {
  if (row.equipment) return row.equipment
  if (Array.isArray(row.resources) && row.resources.length) return row.resources.join(', ')
  return '-'
}

function formatProcessName(row = {}) {
  const raw = String(row.processName || row.operationName || '').trim()
  if (!raw) return '-'
  const normalized = raw.replace(/\s+/g, ' ')
  const prefixes = [row.partNo, `${form.moldNo}-${form.partNo}`, form.partNo]
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
  for (const prefix of prefixes) {
    if (normalized.toUpperCase().startsWith(prefix.toUpperCase())) {
      const stripped = normalized.slice(prefix.length).replace(/^[-/，,\s]+/, '').trim()
      return stripped || normalized
    }
  }
  const firstSpaceIndex = normalized.indexOf(' ')
  if (firstSpaceIndex > 0 && /^M[A-Za-z0-9_.-]+/i.test(normalized.slice(0, firstSpaceIndex))) {
    return normalized.slice(firstSpaceIndex + 1).trim() || normalized
  }
  return normalized
}

function nodeText(node = {}) {
  if (node.phaseStatus === 'pending') return '后续阶段接入'
  if (node.state === 'current') return '当前所在节点'
  if (node.evidenceCount) return `${node.evidenceCount} 条来源`
  return '暂无来源'
}

function formatTime(value) {
  if (!value) return '-'
  const text = String(value).trim()
  if (!text) return '-'
  const isoMatch = text.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}:\d{2})/)
  if (isoMatch) return `${isoMatch[1]} ${isoMatch[2]}`
  return text.replace('T', ' ').replace(/([+-]\d{2}:?\d{2}|Z)$/i, '').slice(0, 19)
}

function formatRange(start, end) {
  const startText = formatTime(start)
  const endText = formatTime(end)
  if (startText === '-' && endText === '-') return '-'
  if (startText === '-') return endText
  if (endText === '-') return startText
  return `${startText} ~ ${endText}`
}

onLoad((options) => {
  form.moldNo = String(options?.moldNo || '')
  form.partNo = String(options?.partNo || '')
  form.projectNo = String(options?.projectNo || '')
  if (form.moldNo && form.partNo) handleQuery()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 10px;
  background: #f4f7fb;
  color: #172033;
  font-size: 13px;
}

.hero-panel,
.panel {
  margin-bottom: 8px;
  border: 1px solid #dbe5f1;
  border-radius: 8px;
  background: #fff;
}

.hero-panel {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr);
  gap: 10px;
  padding: 10px;
}

.query-side,
.status-side {
  min-width: 0;
}

.title-block {
  margin-bottom: 10px;
}

.page-title {
  display: block;
  font-size: 18px;
  line-height: 24px;
  font-weight: 800;
  color: #0f172a;
}

.page-subtitle,
.panel-subtitle,
.status-desc,
.covered-text,
.source-line,
.node-body text:last-child,
.summary-item text {
  color: #64748b;
}

.page-subtitle,
.panel-subtitle {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  line-height: 17px;
}

.query-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  align-items: end;
}

.field-label {
  display: block;
  margin-bottom: 3px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 700;
  color: #334155;
}

.required .field-label::before {
  content: '* ';
  color: #ef4444;
}

.field-input {
  width: 100%;
  height: 32px;
  box-sizing: border-box;
  padding: 0 9px;
  border: 1px solid #d6e0ee;
  border-radius: 4px;
  background: #fff;
  font-size: 13px;
}

.query-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.primary-btn,
.ghost-btn,
.text-btn {
  height: 32px;
  margin: 0;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 13px;
  line-height: 32px;
}

.primary-btn {
  color: #fff;
  background: #2f7df6;
}

.ghost-btn {
  color: #334155;
  background: #f8fafc;
  border: 1px solid #dbe5f1;
}

.text-btn {
  color: #2563eb;
  background: transparent;
}

button::after {
  border: 0;
}

.section-kicker {
  display: block;
  margin-bottom: 7px;
  color: #64748b;
  font-size: 12px;
}

.status-line,
.panel-head,
.quantity-head,
.flow-node {
  display: flex;
  align-items: center;
}

.status-line {
  align-items: flex-start;
  gap: 8px;
}

.status-pill,
.bucket-tag {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
}

.tone-success { color: #15803d; background: #dcfce7; }
.tone-primary { color: #1d4ed8; background: #dbeafe; }
.tone-warning { color: #b45309; background: #fef3c7; }
.tone-danger { color: #b91c1c; background: #fee2e2; }
.tone-info { color: #475569; background: #e2e8f0; }

.status-desc {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;
}

.summary-item {
  min-width: 0;
  padding: 8px;
  border: 1px solid #e6edf6;
  border-radius: 5px;
  background: #f8fafc;
}

.summary-item text,
.summary-item strong {
  display: block;
}

.summary-item text {
  font-size: 11px;
}

.summary-item strong {
  margin-top: 4px;
  color: #0f172a;
  font-size: 14px;
  word-break: break-all;
}

.panel {
  padding: 10px;
}

.panel-head {
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.panel-title {
  display: block;
  color: #0f172a;
  font-size: 16px;
  line-height: 21px;
  font-weight: 800;
}

.processing-summary {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
  font-size: 12px;
}

.processing-summary strong {
  color: #2563eb;
  font-size: 18px;
}

.part-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 8px;
  padding: 8px;
  border-radius: 5px;
  background: #f8fafc;
  color: #475569;
  font-size: 12px;
}

.table-scroll {
  width: 100%;
}

.data-table {
  min-width: 900px;
  border-top: 1px solid #e6edf6;
  border-left: 1px solid #e6edf6;
}

.source-table {
  min-width: 760px;
}

.table-row {
  display: grid;
  min-height: 38px;
  border-bottom: 1px solid #e6edf6;
}

.processing-table .table-row {
  grid-template-columns: 50px 120px 95px 70px 75px 150px 150px 80px 60px 55px 95px;
}

.source-table .table-row {
  grid-template-columns: 95px 95px 130px 90px 75px 130px 80px 145px;
}

.table-row text {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 6px 8px;
  border-right: 1px solid #e6edf6;
  color: #334155;
  font-size: 12px;
  line-height: 17px;
  word-break: break-all;
}

.table-head {
  min-height: 34px;
  background: #f8fafc;
}

.table-head text {
  color: #1e3a5f;
  font-weight: 800;
}

.panel-empty {
  padding: 26px 10px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
}

.quantity-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quantity-row {
  padding: 9px;
  border: 1px solid #e6edf6;
  border-radius: 6px;
}

.quantity-head {
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 7px;
}

.quantity-head strong {
  color: #0f172a;
  font-size: 13px;
}

.progress-track {
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: #e2e8f0;
}

.progress-fill {
  height: 100%;
  border-radius: inherit;
  background: #2563eb;
}

.source-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 7px;
  font-size: 12px;
}

.flow-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.flow-node {
  gap: 8px;
  padding: 8px;
  border: 1px solid #e6edf6;
  border-radius: 6px;
  background: #fff;
}

.node-dot {
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #cbd5e1;
}

.flow-node.is-done .node-dot {
  background: #22c55e;
}

.flow-node.is-current .node-dot {
  background: #2563eb;
}

.node-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.node-body text:first-child {
  color: #0f172a;
  font-size: 13px;
  font-weight: 800;
}

.node-body text:last-child {
  font-size: 12px;
}

@media (max-width: 560px) {
  .page {
    padding: 8px;
  }

  .hero-panel {
    grid-template-columns: 1fr;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .flow-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
