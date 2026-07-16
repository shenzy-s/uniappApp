<template>
  <view class="page">
    <workbench-reminder />

    <scroll-view class="page-scroll" scroll-y refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="refreshDetail">
      <loading v-if="loading && !record.id" text="加载异常详情中..." />

      <view v-else class="content">
        <view class="card hero-card">
          <view class="hero-head">
            <view :class="['tag', `tag-${record.level || 'normal'}`]"><text>{{ levelLabel(record.level) }}</text></view>
            <view :class="['tag', `status-tag-${record.status || 'open'}`]"><text>{{ statusLabel(record.status) }}</text></view>
          </view>
          <text class="hero-title">{{ typeLabel(record.type) }}</text>
          <text class="hero-subtitle">异常编号 #{{ displayText(record.displayNo || record.id) }}</text>
        </view>

        <view class="card section-card">
          <text class="section-title">基础信息</text>
          <view class="info-list">
            <info-row label="编号" :value="record.displayNo || record.id" />
            <info-row label="异常来源" :value="sourceTypeLabel(record.sourceType)" />
            <info-row label="来源模块" :value="record.sourceModule" />
            <info-row label="异常类型" :value="typeLabel(record.type)" />
            <info-row label="严重程度" :value="levelLabel(record.level)" />
            <info-row label="状态" :value="statusLabel(record.status)" />
            <info-row label="源单" :value="formatSourceDoc(record)" />
            <info-row label="异常对象" :value="formatExceptionObject(record)" />
            <info-row label="项目号" :value="record.projectNo" />
            <info-row label="模具号" :value="record.moldNo" />
            <info-row label="零件" :value="formatPartIdDisplay(record.partId)" />
            <info-row label="影响数量" :value="formatAffectedQty(record)" />
            <info-row label="责任方" :value="formatResponsibleParty(record)" />
            <info-row label="责任人" :value="record.ownerUser" />
            <info-row label="当前环节" :value="record.subStatus" />
            <info-row label="上报时间" :value="formatDateTime(record.createdAt)" />
          </view>
        </view>

        <view class="card section-card">
          <text class="section-title">处理与对账</text>
          <view class="info-list">
            <info-row label="源单明细" :value="record.relatedDocLineId" />
            <info-row v-if="record.workId" label="关联工单" :value="record.workId" />
            <info-row label="是否整修" :value="boolLabel(record.needRepair)" />
            <info-row label="是否修模改模" :value="boolLabel(record.needRemold)" />
            <info-row label="是否排产" :value="boolLabel(record.needPlan)" />
            <info-row label="影响资源/工序" :value="record.affectedResource" />
            <info-row label="异常描述" :value="record.description" column />
            <view class="info-item">
              <text class="info-label">异常附件</text>
              <text :class="attachmentList.length ? 'info-value link-value' : 'info-value'" @click="previewAttachments">
                {{ attachmentList.length ? `查看附件 ${attachmentList.length} 个` : '-' }}
              </text>
            </view>
            <info-row label="处理方式" :value="handleTypeLabel(record.handleType)" />
            <info-row label="预计工时" :value="formatHours(record.estHours)" />
            <info-row label="处理人" :value="record.handler" />
            <info-row label="处理说明" :value="record.resolution" column />
            <info-row label="对账影响" :value="settlementImpactTypeLabel(record.settlementImpactType)" />
            <info-row label="对账状态" :value="settlementImpactStatusLabel(record.settlementImpactStatus)" />
            <info-row label="影响金额" :value="formatMoney(record.settlementAmount)" />
            <info-row label="金额口径" :value="settlementTaxIncludedLabel(record.settlementTaxIncluded, record.settlementTaxRate)" />
            <info-row label="关闭时间" :value="formatDateTime(record.closedAt)" />
            <info-row label="对账备注" :value="record.settlementRemark" column />
          </view>
        </view>

        <view v-if="record.machineFaultDetail" class="card section-card">
          <text class="section-title">机台故障明细</text>
          <view class="info-list">
            <info-row label="故障设备" :value="record.machineFaultDetail.resourceName || record.machineFaultDetail.resourceId" />
            <info-row label="故障开始" :value="formatDateTime(record.machineFaultDetail.faultStartTime)" />
            <info-row label="故障结束" :value="formatDateTime(record.machineFaultDetail.faultEndTime)" />
            <info-row label="停机时长" :value="formatDowntime(record.machineFaultDetail.downtimeMinutes)" />
            <info-row v-if="record.machineFaultDetail.remark" label="故障备注" :value="record.machineFaultDetail.remark" column />
          </view>
        </view>

        <view v-if="record.autoProcessingSummary" class="card section-card">
          <text class="section-title">生产工单重排节点</text>
          <view class="flow-list">
            <view v-for="node in record.autoFlowNodes" :key="node.key || node.label" :class="['flow-node', `flow-node-${node.state || 'pending'}`]">
              <view class="flow-dot"></view>
              <text class="flow-label">{{ node.label }}</text>
            </view>
          </view>
          <view class="flow-summary">
            <text class="flow-summary-title">{{ displayText(record.autoProcessingSummary.label) }}</text>
            <text class="flow-summary-text">{{ displayText(record.autoProcessingSummary.summary) }}</text>
            <text class="flow-summary-next">{{ displayText(record.autoProcessingSummary.nextStep) }}</text>
          </view>
        </view>

        <view class="card section-card">
          <text class="section-title">处理时间线</text>
          <view class="timeline">
            <view v-for="item in detailTimeline" :key="item.key" class="timeline-item">
              <view :class="['timeline-dot', `timeline-dot-${item.type || 'primary'}`]"></view>
              <view class="timeline-content">
                <text class="timeline-label">{{ item.eventName }}</text>
                <text v-if="item.operator || item.statusLabel" class="timeline-meta">{{ [item.operator, item.statusLabel].filter(Boolean).join(' / ') }}</text>
                <text v-if="item.description" class="timeline-desc">{{ item.description }}</text>
                <text class="timeline-time">{{ formatDateTime(item.eventTime) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view class="bottom-space"></view>
      </view>
    </scroll-view>

    <view v-if="showActionBar" class="action-bar">
      <button v-if="record.status === 'open'" class="action-btn warning" @click="openActionPopup('process')">处理</button>
      <button v-if="record.status === 'processing'" class="action-btn success" @click="openActionPopup('close')">关闭</button>
      <button class="action-btn primary" @click="openSettlementPopup">对账结论</button>
    </view>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff" @maskClick="closeActionPopup">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">{{ actionMode === 'close' ? '关闭异常' : '处理异常' }}</text>
            <text class="sheet-subtitle">{{ `${typeLabel(record.type)} / ${statusLabel(record.status)}` }}</text>
          </view>
          <button class="sheet-close" @click="closeActionPopup"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block">
          <text class="field-label required">处理人</text>
          <input v-model="actionForm.handler" class="input" placeholder="请输入处理人" placeholder-class="placeholder" />
        </view>
        <view class="field-block">
          <text class="field-label required">{{ actionMode === 'close' ? '关闭说明' : '处理说明' }}</text>
          <textarea v-model="actionForm.resolution" class="textarea" :placeholder="actionMode === 'close' ? '请填写关闭结果、复检结论等' : '请填写处理安排、定位结论或当前进展'" placeholder-class="placeholder" />
        </view>
        <view class="sheet-footer">
          <button class="ghost-btn footer-btn" @click="closeActionPopup">取消</button>
          <button class="primary-btn footer-btn" :disabled="actionSaving" @click="submitAction">{{ actionSaving ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="settlementPopup" type="bottom" background-color="#ffffff" @maskClick="closeSettlementPopup">
      <view class="sheet large">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">内部处理结论</text>
            <text class="sheet-subtitle">用于形成对账调整项或确认无调整</text>
          </view>
          <button class="sheet-close" @click="closeSettlementPopup"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view class="sheet-scroll" scroll-y>
          <view class="field-block">
            <text class="field-label required">处理结论</text>
            <view class="option-row wrap">
              <button v-for="item in settlementActionOptions" :key="item.value" :class="settlementForm.conclusionAction === item.value ? 'option-btn active' : 'option-btn'" @click="settlementForm.conclusionAction = item.value">{{ item.label }}</button>
            </view>
          </view>
          <view class="field-block">
            <text class="field-label">最终金额</text>
            <input v-model="settlementForm.finalAmount" class="input" type="digit" placeholder="请输入最终金额" placeholder-class="placeholder" />
          </view>
          <view class="field-block">
            <text class="field-label">金额口径</text>
            <view class="option-row">
              <button :class="settlementForm.settlementTaxIncluded === 1 ? 'option-btn active' : 'option-btn'" @click="settlementForm.settlementTaxIncluded = 1">含税</button>
              <button :class="settlementForm.settlementTaxIncluded === 0 ? 'option-btn active' : 'option-btn'" @click="settlementForm.settlementTaxIncluded = 0">未税</button>
            </view>
          </view>
          <view v-if="settlementForm.settlementTaxIncluded === 0" class="field-block">
            <text class="field-label">税率(%)</text>
            <input v-model="settlementForm.settlementTaxRate" class="input" type="digit" placeholder="请输入税率" placeholder-class="placeholder" />
          </view>
          <view class="field-block">
            <text class="field-label required">结论说明</text>
            <textarea v-model="settlementForm.settlementRemark" class="textarea" placeholder="填写采购、品质、委外、财务或负责人确认后的处理结论" placeholder-class="placeholder" />
          </view>
          <view class="field-block">
            <text class="field-label">关闭异常</text>
            <view class="option-row">
              <button :class="settlementForm.closeException === 1 ? 'option-btn active' : 'option-btn'" @click="settlementForm.closeException = 1">是</button>
              <button :class="settlementForm.closeException === 0 ? 'option-btn active' : 'option-btn'" @click="settlementForm.closeException = 0">否</button>
            </view>
          </view>
        </scroll-view>
        <view class="sheet-footer">
          <button class="ghost-btn footer-btn" @click="closeSettlementPopup">取消</button>
          <button class="primary-btn footer-btn" :disabled="settlementSaving" @click="submitSettlementConclusion">{{ settlementSaving ? '保存中...' : '保存结论' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import Loading from '../../components/loading/loading.vue'
import { exceptionApi } from '../../api/quality/exception'
import { authGuard, hasAnyPermission } from '../../router/guard'
import { useToast } from '../../hooks/useToast'
import { BASE_URL } from '../../constants/app'

const InfoRow = defineComponent({
  name: 'InfoRow',
  props: {
    label: { type: String, default: '' },
    value: { type: [String, Number, Boolean], default: '' },
    column: { type: Boolean, default: false }
  },
  setup(props) {
    return () => h('view', { class: ['info-item', props.column ? 'info-item-column' : ''] }, [
      h('text', { class: 'info-label' }, props.label),
      h('text', { class: 'info-value' }, displayText(props.value))
    ])
  }
})

const toast = useToast()
const EXCEPTION_HANDLE_PERMISSIONS = ['production:exception:handle']
const loading = ref(false)
const refreshing = ref(false)
const actionPopup = ref(null)
const settlementPopup = ref(null)
const actionSaving = ref(false)
const settlementSaving = ref(false)
const actionMode = ref('process')
const detailId = ref('')
const record = reactive(createEmptyRecord())
const actionForm = reactive(createEmptyActionForm())
const settlementForm = reactive(createEmptySettlementForm())

const typeOptions = [
  { label: '图纸/版本变更', value: 'design_change' },
  { label: '资料缺失/不一致', value: 'design_data_issue' },
  { label: '采购延期', value: 'purchase_delay' },
  { label: '供应商异常', value: 'supplier_issue' },
  { label: '采购单据异常', value: 'purchase_doc_issue' },
  { label: '到货异常', value: 'delivery_exception' },
  { label: '仓库签收异常', value: 'warehouse_receipt' },
  { label: '入库/复核异常', value: 'warehouse_check_issue' },
  { label: '委外延期', value: 'outsourcing_delay' },
  { label: '委外质量异常', value: 'outsourcing_quality_issue' },
  { label: '委外单据异常', value: 'outsourcing_issue' },
  { label: '机台故障', value: 'machine_fault' },
  { label: '刀具异常', value: 'tool_broken' },
  { label: '刀具不兼容预警', value: 'tool_incompatible' },
  { label: '物料短缺', value: 'material_short' },
  { label: '内部质量异常', value: 'quality_issue' },
  { label: '工序延期', value: 'delay' },
  { label: '装配缺件/干涉', value: 'assembly_issue' },
  { label: '试模异常', value: 'trial_issue' },
  { label: '零件报废', value: 'scrap' },
  { label: '零件返修', value: 'rework' },
  { label: '人工跟进事项', value: 'manual_followup_issue' },
  { label: '其他异常', value: 'other_issue' },
  { label: '委外非据异常', value: 'outsourcing_doc_issue' }
]
const sourceTypeOptions = [
  { label: '设计/设变', value: 'design' },
  { label: '采购', value: 'purchase' },
  { label: '原材料', value: 'material' },
  { label: '五金件', value: 'hardware' },
  { label: '仓库', value: 'warehouse' },
  { label: '委外', value: 'outsourcing' },
  { label: '品质', value: 'quality' },
  { label: '加工', value: 'production' },
  { label: '装配', value: 'assembly' },
  { label: '试模', value: 'trial' },
  { label: '报废/返修', value: 'scrap_rework' },
  { label: '人工跟进', value: 'manual' }
]
const relatedDocTypeOptions = [
  { label: '采购单', value: 'purchase_order' },
  { label: '采购交付计划', value: 'purchase_delivery_plan' },
  { label: '送货单', value: 'supplier_delivery' },
  { label: '到货签收', value: 'arrival_confirm' },
  { label: '委外单', value: 'outsourcing_order' },
  { label: '委外批次', value: 'outsource_batch' },
  { label: '仓库单据', value: 'warehouse_doc' },
  { label: '零件库存', value: 'part_inventory' },
  { label: '生产工单', value: 'work_order' },
  { label: '报工记录', value: 'work_report' },
  { label: '整修单', value: 'repair_order' },
  { label: '设变单', value: 'design_change' },
  { label: '试模单', value: 'trial_order' },
  { label: '人工记录', value: 'manual_record' }
]
const levelOptions = [
  { label: '紧急', value: 'urgent' },
  { label: '重要', value: 'important' },
  { label: '一般', value: 'normal' }
]
const statusOptions = [
  { label: '待处理', value: 'open' },
  { label: '处理中', value: 'processing' },
  { label: '已关闭', value: 'closed' }
]
const handleTypeOptions = [
  { label: '人工跟进', value: 'manual_followup' },
  { label: '自动排产', value: 'auto_schedule' },
  { label: '工单重排', value: 'work_order_reschedule' }
]
const settlementActionOptions = [
  { label: '无对账调整', value: 'no_adjustment' },
  { label: '扣款', value: 'deduction' },
  { label: '赔付', value: 'compensation' },
  { label: '退货/返工', value: 'return' },
  { label: '人工调整', value: 'manual_adjustment' },
  { label: '扣款确认', value: 'settlement_confirm' }
]

const attachmentList = computed(() => parseAttachmentList(record.attachments))
const detailTimeline = computed(() => buildDetailTimeline(record))
const canHandleException = computed(() => hasAnyPermission(EXCEPTION_HANDLE_PERMISSIONS))
const showActionBar = computed(() => Boolean(record.id) && canHandleException.value)

function createEmptyActionForm() {
  return { handler: '', resolution: '' }
}
function createEmptySettlementForm() {
  return { conclusionAction: 'no_adjustment', finalAmount: '', settlementTaxIncluded: 1, settlementTaxRate: 13, settlementRemark: '', closeException: 0 }
}
function createEmptyRecord() {
  return {
    id: '', displayNo: '', sourceType: '', sourceModule: '', type: '', level: 'normal',
    projectNo: '', moldNo: '', drawingNo: '', drawingVersion: '', relatedDocType: '', relatedDocNo: '',
    relatedDocId: undefined, relatedDocLineId: undefined, affectedQty: '', unit: '件', batchNo: '',
    objectType: '', objectNo: '', ownerDept: '', ownerUser: '', subStatus: '', needRepair: undefined,
    needRemold: undefined, needPlan: undefined, workOrderId: undefined, workId: '', partId: '',
    affectedResource: '', description: '', attachments: '', estHours: '', handleType: 'manual_followup',
    status: 'open', handler: '', resolution: '', settlementImpactType: '', settlementImpactStatus: '',
    settlementAmount: undefined, settlementTaxIncluded: undefined, settlementTaxRate: undefined,
    settlementRemark: '', createdAt: '', closedAt: '', lastmodified: '', updatedAt: '',
    machineFaultDetail: null, autoProcessingSummary: null, autoFlowNodes: []
  }
}
function normalizeMachineFaultDetail(detail) {
  if (!detail) return null
  return {
    id: detail.id,
    exceptionId: detail.exceptionId ?? detail.exception_id,
    resourceId: detail.resourceId ?? detail.resource_id ?? '',
    resourceName: detail.resourceName ?? detail.resource_name ?? '',
    faultStartTime: detail.faultStartTime ?? detail.fault_start_time ?? '',
    faultEndTime: detail.faultEndTime ?? detail.fault_end_time ?? '',
    downtimeMinutes: detail.downtimeMinutes ?? detail.downtime_minutes,
    remark: detail.remark || ''
  }
}
function normalizeRow(row = {}) {
  return {
    id: row.id,
    displayNo: row.displayNo ?? row.display_no ?? row.id,
    sourceType: row.sourceType ?? row.source_type ?? 'manual',
    sourceModule: row.sourceModule ?? row.source_module ?? '',
    type: row.type || row.exceptionType || row.exception_type || '',
    level: row.level || 'normal',
    projectNo: row.projectNo ?? row.project_no ?? '',
    moldNo: row.moldNo ?? row.mold_no ?? '',
    drawingNo: row.drawingNo ?? row.drawing_no ?? '',
    drawingVersion: row.drawingVersion ?? row.drawing_version ?? '',
    relatedDocType: row.relatedDocType ?? row.related_doc_type ?? '',
    relatedDocNo: row.relatedDocNo ?? row.related_doc_no ?? '',
    relatedDocId: row.relatedDocId ?? row.related_doc_id,
    relatedDocLineId: row.relatedDocLineId ?? row.related_doc_line_id,
    affectedQty: row.affectedQty ?? row.affected_qty,
    unit: row.unit ?? '件',
    batchNo: row.batchNo ?? row.batch_no ?? '',
    objectType: row.objectType ?? row.object_type ?? '',
    objectNo: row.objectNo ?? row.object_no ?? '',
    ownerDept: row.ownerDept ?? row.owner_dept ?? '',
    ownerUser: row.ownerUser ?? row.owner_user ?? '',
    subStatus: row.subStatus ?? row.sub_status ?? '',
    needRepair: row.needRepair ?? row.need_repair,
    needRemold: row.needRemold ?? row.need_remold,
    needPlan: row.needPlan ?? row.need_plan,
    workOrderId: row.workOrderId ?? row.work_order_id,
    workId: row.workId ?? row.work_id ?? '',
    partId: row.partNo ?? row.part_no ?? row.partId ?? row.part_id ?? '',
    affectedResource: row.affectedResource ?? row.affected_resource ?? '',
    description: row.description || '',
    attachments: row.attachments ?? row.attachmentList ?? row.attachment_list ?? '',
    estHours: row.estHours ?? row.est_hours,
    handleType: row.handleType ?? row.handle_type ?? 'manual_followup',
    status: row.status || 'open',
    handler: row.handler || '',
    resolution: row.resolution || '',
    settlementImpactType: row.settlementImpactType ?? row.settlement_impact_type ?? '',
    settlementImpactStatus: row.settlementImpactStatus ?? row.settlement_impact_status ?? '',
    settlementAmount: row.settlementAmount ?? row.settlement_amount,
    settlementTaxIncluded: row.settlementTaxIncluded ?? row.settlement_tax_included,
    settlementTaxRate: row.settlementTaxRate ?? row.settlement_tax_rate,
    settlementRemark: row.settlementRemark ?? row.settlement_remark ?? '',
    createdAt: row.createdAt ?? row.created_at,
    closedAt: row.closedAt ?? row.closed_at,
    lastmodified: row.lastmodified,
    updatedAt: row.updatedAt ?? row.updated_at,
    machineFaultDetail: normalizeMachineFaultDetail(row.machineFaultDetail ?? row.machine_fault_detail),
    autoProcessingSummary: row.autoProcessingSummary ?? row.auto_processing_summary ?? null,
    autoFlowNodes: row.autoFlowNodes ?? row.auto_flow_nodes ?? []
  }
}
function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}
function cleanText(value) {
  return String(value ?? '').trim()
}
function optionLabel(options, value, fallback = '-') {
  return options.find((item) => item.value === value)?.label || value || fallback
}
function typeLabel(value) { return optionLabel(typeOptions, value) }
function levelLabel(value) { return optionLabel(levelOptions, value) }
function statusLabel(value) { return optionLabel(statusOptions, value) }
function sourceTypeLabel(value) { return optionLabel(sourceTypeOptions, value) }
function relatedDocTypeLabel(value) { return optionLabel(relatedDocTypeOptions, value, '') }
function handleTypeLabel(value) { return optionLabel(handleTypeOptions, value) }
function formatSourceDoc(row = {}) {
  const docType = relatedDocTypeLabel(row.relatedDocType)
  const docNo = cleanText(row.relatedDocNo)
  if (docType && docNo) return `${docType} ${docNo}`
  if (docNo) return docNo
  return row.sourceModule || '-'
}
function formatPartIdDisplay(value) {
  const normalized = cleanText(value)
  if (!normalized) return '-'
  const match = normalized.match(/^(.+[-.]P\d+)-(.+)$/i)
  if (match) return match[2]
  const segments = normalized.split('-').filter(Boolean)
  if (segments.length >= 2) return segments.slice(-2).join('-')
  return normalized
}
function formatExceptionObject(row = {}) {
  const partText = formatPartIdDisplay(row.partId)
  const parts = [row.projectNo, row.moldNo, partText === '-' ? '' : partText].filter(Boolean)
  return parts.join(' / ') || row.objectNo || row.affectedResource || '-'
}
function formatAffectedQty(row = {}) {
  const value = row.affectedQty
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  const text = Number.isFinite(number) ? String(Number(number.toFixed(3))) : String(value)
  return `${text}${row.unit || ''}`
}
function formatResponsibleParty(row = {}) {
  return [row.ownerDept, row.ownerUser].map(cleanText).filter(Boolean).join(' / ') || '-'
}
function boolLabel(value) {
  if (value === 1 || value === true || value === '1') return '是'
  if (value === 0 || value === false || value === '0') return '否'
  return '未判断'
}
function formatDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (current) => String(current).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
function formatHours(value) {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  return Number.isFinite(number) ? `${Number(number.toFixed(2))} h` : String(value)
}
function formatDowntime(value) {
  if (value === null || value === undefined || value === '') return '-'
  return `${value} 分钟`
}
function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : String(value)
}
function settlementImpactTypeLabel(value) {
  const map = { none: '无', no_adjustment: '无对账调整', deduction: '扣款', deduct: '扣款', compensation: '赔付', compensate: '赔付', return: '退货/返工', manual_adjustment: '人工调整', settlement_confirm: '扣款确认', add: '加款', adjust: '调整', pending: '待确认' }
  return map[value] || value || '-'
}
function settlementImpactStatusLabel(value) {
  const map = { pending: '待处理', confirmed: '已确认', settled: '已入账', ignored: '不影响', closed: '已关闭', settlement_confirmed: '扣款已确认', confirmed_to_reconcile: '已确认进对账' }
  return map[value] || value || '-'
}
function settlementTaxIncludedLabel(included, rate) {
  if (included === null || included === undefined || included === '') return '-'
  const includedText = boolLabel(included) === '是' ? '含税' : '未税'
  const number = Number(rate)
  if (Number.isFinite(number) && number > 0) return `${includedText} / 税率 ${Number(number.toFixed(4))}`
  return includedText
}
function parseAttachmentList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.map(normalizeAttachment).filter((item) => item.url)
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return []
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed.map(normalizeAttachment).filter((item) => item.url)
      if (parsed && typeof parsed === 'object') return [normalizeAttachment(parsed)].filter((item) => item.url)
    } catch (error) {
      return text.split(',').map((url) => normalizeAttachment({ url: url.trim() })).filter((item) => item.url)
    }
  }
  if (typeof value === 'object') return [normalizeAttachment(value)].filter((item) => item.url)
  return []
}
function normalizeAttachment(item = {}) {
  const url = item.url || item.path || item.fileUrl || item.file_url || ''
  return { name: item.name || item.fileName || item.file_name || extractFileName(url), url }
}
function extractFileName(url = '') {
  const cleanUrl = String(url || '').split('?')[0]
  return decodeURIComponent(cleanUrl.split('/').filter(Boolean).pop() || '')
}
function absoluteUrl(url = '') {
  if (!url) return ''
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('file:')) return url
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const suffix = url.startsWith('/') ? url : `/${url}`
  return `${base}${suffix}`
}
function isImageUrl(url = '') {
  return /\.(png|jpe?g|gif|bmp|webp)$/i.test(String(url).split('?')[0])
}
function previewAttachments() {
  if (!attachmentList.value.length) return
  const images = attachmentList.value.map((item) => absoluteUrl(item.url)).filter(isImageUrl)
  if (images.length) {
    uni.previewImage({ current: images[0], urls: images })
    return
  }
  const first = attachmentList.value[0]
  uni.showModal({ title: first.name || '附件', content: first.url || '-', showCancel: false })
}
function buildDetailTimeline(row = {}) {
  const events = []
  if (row.createdAt) {
    events.push({ key: 'created', eventName: '异常建立', operator: row.ownerUser || '系统', statusLabel: statusLabel(row.status), description: row.description, eventTime: row.createdAt, type: 'primary' })
  }
  if (row.status && row.status !== 'open') {
    events.push({ key: 'processing', eventName: row.status === 'closed' ? '异常处理' : '进入处理', operator: row.handler, statusLabel: statusLabel(row.status), description: row.resolution, eventTime: row.updatedAt || row.lastmodified || row.closedAt || row.createdAt, type: row.status === 'closed' ? 'warning' : 'primary' })
  }
  if (row.closedAt) {
    events.push({ key: 'closed', eventName: '异常关闭', operator: row.handler, statusLabel: '已关闭', description: row.settlementRemark || row.resolution, eventTime: row.closedAt, type: 'success' })
  }
  return events.length ? events : [{ key: 'empty', eventName: '暂无时间线', eventTime: '', type: 'muted' }]
}
async function loadDetail(id, showPageLoading = true) {
  if (!id) return
  if (showPageLoading) loading.value = true
  try {
    const response = await exceptionApi.get(id)
    Object.assign(record, createEmptyRecord(), normalizeRow(response.data || response || {}))
  } catch (error) {
    toast.showErrorToast(error.message || '加载异常详情失败')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}
async function refreshDetail() {
  refreshing.value = true
  await loadDetail(detailId.value, false)
}
function resetActionForm(mode = actionMode.value) {
  Object.assign(actionForm, createEmptyActionForm())
  if (record.handler) actionForm.handler = record.handler
  if (record.resolution && mode !== 'close') actionForm.resolution = record.resolution
  if (mode === 'close' && !actionForm.resolution) actionForm.resolution = record.resolution || '已处理完成'
}
function openActionPopup(mode = 'process') {
  if (!canHandleException.value) return toast.showToast('当前账号无异常处理权限')
  actionMode.value = mode
  resetActionForm(mode)
  actionPopup.value?.open?.()
}
function closeActionPopup() {
  actionPopup.value?.close?.()
}
async function submitAction() {
  if (!record.id) return
  if (!canHandleException.value) return toast.showToast('当前账号无异常处理权限')
  if (!cleanText(actionForm.handler)) return toast.showToast('请输入处理人')
  if (!cleanText(actionForm.resolution)) return toast.showToast(actionMode.value === 'close' ? '请输入关闭说明' : '请输入处理说明')
  actionSaving.value = true
  try {
    await exceptionApi.update({ id: record.id, action: actionMode.value, handler: cleanText(actionForm.handler), resolution: cleanText(actionForm.resolution) })
    toast.showSuccessToast(actionMode.value === 'close' ? '异常已关闭' : '异常处理已更新')
    closeActionPopup()
    await loadDetail(record.id, false)
  } catch (error) {
    toast.showErrorToast(error.message || '异常处理失败')
  } finally {
    actionSaving.value = false
  }
}
function resetSettlementForm() {
  Object.assign(settlementForm, createEmptySettlementForm())
  const action = cleanText(record.settlementImpactType)
  if (settlementActionOptions.some((item) => item.value === action)) settlementForm.conclusionAction = action
  if (record.settlementAmount !== undefined && record.settlementAmount !== null && record.settlementAmount !== '') settlementForm.finalAmount = String(record.settlementAmount)
  settlementForm.settlementTaxIncluded = Number(record.settlementTaxIncluded ?? 1) === 1 ? 1 : 0
  settlementForm.settlementTaxRate = Number(record.settlementTaxRate ?? 13)
  settlementForm.settlementRemark = record.settlementRemark || record.resolution || ''
  settlementForm.closeException = record.status === 'closed' ? 1 : 0
}
function openSettlementPopup() {
  if (!canHandleException.value) return toast.showToast('当前账号无异常处理权限')
  resetSettlementForm()
  settlementPopup.value?.open?.()
}
function closeSettlementPopup() {
  settlementPopup.value?.close?.()
}
function numberOrUndefined(value) {
  if (value === null || value === undefined || value === '') return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}
async function submitSettlementConclusion() {
  if (!record.id) return
  if (!canHandleException.value) return toast.showToast('当前账号无异常处理权限')
  if (!settlementForm.conclusionAction) return toast.showToast('请选择处理结论')
  if (!cleanText(settlementForm.settlementRemark)) return toast.showToast('请输入结论说明')
  settlementSaving.value = true
  try {
    await exceptionApi.submitSettlementConclusion(record.id, {
      conclusionAction: settlementForm.conclusionAction,
      finalAmount: numberOrUndefined(settlementForm.finalAmount),
      settlementTaxIncluded: settlementForm.settlementTaxIncluded,
      settlementTaxRate: numberOrUndefined(settlementForm.settlementTaxRate),
      settlementRemark: cleanText(settlementForm.settlementRemark),
      closeException: settlementForm.closeException ? 1 : 0
    })
    toast.showSuccessToast('对账结论已保存')
    closeSettlementPopup()
    await loadDetail(record.id, false)
  } catch (error) {
    toast.showErrorToast(error.message || '保存对账结论失败')
  } finally {
    settlementSaving.value = false
  }
}
onLoad(async (options) => {
  const ok = await authGuard(['production:exception:list', 'exception:list'])
  if (!ok) return
  if (options?.id) {
    detailId.value = String(options.id)
    await nextTick()
    await loadDetail(detailId.value)
    return
  }
  if (options?.data) {
    try {
      const parsed = JSON.parse(decodeURIComponent(options.data))
      Object.assign(record, createEmptyRecord(), normalizeRow(parsed))
      detailId.value = String(record.id || '')
    } catch (error) {
      toast.showErrorToast('异常详情解析失败')
    }
  }
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background: var(--app-bg); }
.page-scroll { height: 100%; }
.content { padding: 20rpx 0 0; }
.card { margin: 0 24rpx 20rpx; background: var(--app-surface); border-radius: 22rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); box-sizing: border-box; }
.hero-card,.section-card { padding: 28rpx 24rpx; }
.hero-head { display: flex; align-items: center; justify-content: space-between; }
.hero-title { display: block; margin-top: 18rpx; font-size: 34rpx; line-height: 1.35; font-weight: 900; color: var(--app-text); }
.hero-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; color: var(--app-text-muted); }
.section-title { display: block; margin-bottom: 20rpx; padding-left: 14rpx; border-left: 6rpx solid var(--app-primary); font-size: 30rpx; font-weight: 900; color: var(--app-text); }
.info-list { display: flex; flex-direction: column; gap: 12rpx; }
.info-item { display: flex; justify-content: space-between; gap: 20rpx; padding: 18rpx 20rpx; border-radius: 16rpx; background: var(--app-surface-soft); box-sizing: border-box; }
.info-item-column { flex-direction: column; align-items: stretch; }
.info-label { flex: none; font-size: 22rpx; line-height: 1.5; color: var(--app-text-muted); }
.info-value { flex: 1; font-size: 24rpx; line-height: 1.55; color: var(--app-text); text-align: right; word-break: break-all; }
.info-item-column .info-value { margin-top: 8rpx; text-align: left; }
.link-value { color: var(--app-primary); font-weight: 800; }
.tag { min-width: 96rpx; min-height: 46rpx; padding: 0 18rpx; border-radius: 999rpx; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
.tag text { font-size: 22rpx; font-weight: 800; color: var(--app-text-secondary); }
.tag-urgent,.status-tag-open { background: var(--app-danger-soft); }
.tag-important,.status-tag-processing { background: var(--app-warning-soft); }
.tag-normal,.status-tag-closed { background: var(--app-success-soft); }
.flow-list { display: flex; flex-wrap: wrap; gap: 12rpx; }
.flow-node { display: flex; align-items: center; gap: 8rpx; padding: 12rpx 16rpx; border-radius: 999rpx; background: var(--app-surface-soft); }
.flow-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: var(--app-text-muted); }
.flow-node-done .flow-dot,.flow-node-success .flow-dot { background: var(--app-success); }
.flow-node-active .flow-dot,.flow-node-processing .flow-dot { background: var(--app-primary); }
.flow-node-error .flow-dot,.flow-node-failed .flow-dot { background: var(--app-danger); }
.flow-label { font-size: 23rpx; color: var(--app-text-secondary); }
.flow-summary { margin-top: 18rpx; padding: 20rpx; border-radius: 18rpx; background: var(--app-surface-soft); }
.flow-summary-title,.flow-summary-text,.flow-summary-next { display: block; }
.flow-summary-title { font-size: 26rpx; font-weight: 800; color: var(--app-text); }
.flow-summary-text,.flow-summary-next { margin-top: 8rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-secondary); }
.timeline-item { position: relative; display: flex; gap: 20rpx; padding-bottom: 30rpx; }
.timeline-item:not(:last-child)::before { content: ''; position: absolute; left: 13rpx; top: 30rpx; bottom: 0; width: 2rpx; background: var(--app-border); }
.timeline-dot { width: 26rpx; height: 26rpx; border-radius: 50%; flex-shrink: 0; margin-top: 4rpx; background: var(--app-primary); }
.timeline-dot-warning { background: var(--app-warning); }
.timeline-dot-success { background: var(--app-success); }
.timeline-dot-muted { background: var(--app-text-muted); }
.timeline-content { flex: 1; min-width: 0; }
.timeline-label { display: block; font-size: 28rpx; font-weight: 900; color: var(--app-text); }
.timeline-meta,.timeline-desc,.timeline-time { display: block; margin-top: 8rpx; font-size: 24rpx; line-height: 1.55; color: var(--app-text-muted); }
.timeline-desc { color: var(--app-text-secondary); }
.bottom-space { height: 150rpx; }
.action-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; padding: 18rpx 24rpx; padding-bottom: calc(18rpx + env(safe-area-inset-bottom)); background: rgba(255,255,255,.96); border-top: 2rpx solid var(--app-border); display: flex; gap: 16rpx; box-sizing: border-box; }
.action-btn { flex: 1; height: 76rpx; margin: 0; padding: 0 18rpx; border: 0; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 26rpx; font-weight: 900; box-sizing: border-box; }
.action-btn.warning { background: var(--app-warning); }
.action-btn.success { background: var(--app-success); }
.action-btn.primary { background: var(--app-primary); }
.sheet { max-height: 82vh; padding: 26rpx 24rpx 0; border-radius: 28rpx 28rpx 0 0; background: #fff; box-sizing: border-box; }
.sheet.large { max-height: 88vh; }
.sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18rpx; padding-bottom: 18rpx; border-bottom: 2rpx solid var(--app-border); }
.sheet-main { flex: 1; min-width: 0; }
.sheet-title { display: block; font-size: 32rpx; line-height: 1.35; font-weight: 900; color: var(--app-text); }
.sheet-subtitle { display: block; margin-top: 6rpx; font-size: 23rpx; line-height: 1.45; color: var(--app-text-muted); }
.sheet-close { width: 60rpx; height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 16rpx; background: var(--app-surface-soft); display: flex; align-items: center; justify-content: center; }
.sheet-scroll { max-height: 58vh; }
.field-block { margin-top: 20rpx; }
.field-label { display: block; margin-bottom: 10rpx; font-size: 24rpx; font-weight: 800; color: var(--app-text-secondary); }
.field-label.required::after { content: '*'; margin-left: 6rpx; color: var(--app-danger); }
.input,.textarea { width: 100%; margin: 0; padding: 0 20rpx; border: 2rpx solid var(--app-border); border-radius: 16rpx; background: var(--app-surface-soft); color: var(--app-text); font-size: 26rpx; box-sizing: border-box; }
.input { height: 76rpx; line-height: 76rpx; }
.textarea { min-height: 160rpx; padding-top: 18rpx; line-height: 1.55; }
.placeholder { color: #94a3b8; }
.option-row { display: flex; gap: 12rpx; }
.option-row.wrap { flex-wrap: wrap; }
.option-btn { min-height: 64rpx; margin: 0; padding: 0 20rpx; border: 2rpx solid var(--app-border); border-radius: 16rpx; background: #fff; color: var(--app-text-secondary); font-size: 24rpx; font-weight: 800; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
.option-btn.active { border-color: var(--app-primary); background: var(--app-primary-soft); color: var(--app-primary); }
.sheet-footer { margin: 24rpx -24rpx 0; padding: 18rpx 24rpx; padding-bottom: calc(18rpx + env(safe-area-inset-bottom)); border-top: 2rpx solid var(--app-border); background: #fff; display: flex; gap: 16rpx; box-sizing: border-box; }
.footer-btn { flex: 1; height: 76rpx; margin: 0; padding: 0; border: 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 900; display: flex; align-items: center; justify-content: center; }
.ghost-btn { background: var(--app-surface-soft); color: var(--app-text-secondary); }
.primary-btn { background: var(--app-primary); color: #fff; }
.primary-btn[disabled] { opacity: .65; }

/* #ifdef APP-PLUS */
.info-list { gap: 0; }
.info-list > * + * { margin-top: 12rpx; }
.info-item { gap: 0; }
.info-item > * + * { margin-left: 20rpx; }
.timeline-item { gap: 0; }
.timeline-item > * + * { margin-left: 20rpx; }
.action-bar,.sheet-footer,.sheet-head,.option-row { gap: 0; }
.action-bar > * + *,.sheet-footer > * + *,.sheet-head > * + *,.option-row > * + * { margin-left: 16rpx; }
/* #endif */
</style>
