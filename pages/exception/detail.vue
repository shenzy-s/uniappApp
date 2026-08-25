<template>
  <workbench-reminder />
  <z-paging
    ref="paging"
    v-model="pagingRows"
    class="page"
    bg-color="var(--app-bg)"
    :fixed="false"
    :auto="false"
    :refresher-enabled="true"
    :show-refresher-when-reload="true"
    :show-loading-more-when-reload="false"
    :loading-more-enabled="false"
    :hide-empty-view="true"
    @query="queryDetail"
  >
    <view class="card hero-card">
      <view class="hero-head">
        <view :class="['tag', `tag-${record.level || 'normal'}`]">
          <text class="tag-text">{{ levelLabel(record.level) }}</text>
        </view>
        <view :class="['tag', `status-tag-${record.status || 'open'}`]">
          <text class="tag-text">{{ statusLabel(record.status) }}</text>
        </view>
      </view>
      <text class="hero-title">{{ typeLabel(record.type) }}</text>
      <text class="hero-subtitle">异常编号 #{{ record.displayNo || record.id || '-' }}</text>
      <view v-if="record.issueTags.length || record.sourceTags.length" class="evidence-tags">
        <text v-for="tag in record.issueTags" :key="`issue-${tag}`" class="evidence-tag issue">{{ tag }}</text>
        <text v-for="tag in record.sourceTags" :key="`source-${tag}`" class="evidence-tag source">{{ tag }}</text>
      </view>
    </view>

    <view class="page-body">
      <loading v-if="loading" text="加载异常详情中..." />

      <view v-else>
        <view class="card section-card">
          <text class="section-title">来源与对象</text>
          <view class="info-list">
            <view class="info-item"><text class="info-label">编号</text><text class="info-value">{{ record.displayNo || record.id || '-' }}</text></view>
            <view class="info-item"><text class="info-label">异常来源</text><text class="info-value">{{ sourceTypeLabel(record.sourceType) }}</text></view>
            <view class="info-item"><text class="info-label">来源模块</text><text class="info-value">{{ record.sourceModule || '-' }}</text></view>
            <view class="info-item"><text class="info-label">源单</text><text class="info-value">{{ formatSourceDoc(record) }}</text></view>
            <view class="info-item"><text class="info-label">异常对象</text><text class="info-value">{{ formatExceptionObject(record) }}</text></view>
            <view class="info-item"><text class="info-label">项目号</text><text class="info-value">{{ record.projectNo || '-' }}</text></view>
            <view class="info-item"><text class="info-label">模具号</text><text class="info-value">{{ record.moldNo || '-' }}</text></view>
            <view class="info-item"><text class="info-label">零件</text><text class="info-value">{{ formatPartIdDisplay(record.partId) }}</text></view>
            <view class="info-item"><text class="info-label">源单明细</text><text class="info-value">{{ record.relatedDocLineId || '-' }}</text></view>
            <view v-if="record.workId" class="info-item"><text class="info-label">关联工单</text><text class="info-value">{{ record.workId }}</text></view>
            <view v-if="record.purchaseOrderId" class="info-item"><text class="info-label">采购单 ID</text><text class="info-value">{{ record.purchaseOrderId }}</text></view>
            <view v-if="record.purchaseOrderDetailId" class="info-item"><text class="info-label">采购明细 ID</text><text class="info-value">{{ record.purchaseOrderDetailId }}</text></view>
            <view v-if="record.counterpartyName || record.counterpartyType" class="info-item"><text class="info-label">责任伙伴</text><text class="info-value">{{ counterpartyText(record) }}</text></view>
            <view v-if="record.repairOrderId" class="info-item action-info-item">
              <view><text class="info-label">品质处理单</text><text class="info-value left">{{ record.repairOrderNo || `#${record.repairOrderId}` }}</text></view>
              <button class="inline-action" @click="openQualityRepair">进入处理</button>
            </view>
          </view>
        </view>

        <view class="card section-card">
          <text class="section-title">异常信息</text>
          <view class="info-list">
            <view class="info-item"><text class="info-label">异常类型</text><text class="info-value">{{ typeLabel(record.type) }}</text></view>
            <view class="info-item"><text class="info-label">严重程度</text><text class="info-value">{{ levelLabel(record.level) }}</text></view>
            <view class="info-item"><text class="info-label">当前状态</text><text class="info-value">{{ statusLabel(record.status) }}</text></view>
            <view class="info-item"><text class="info-label">影响数量</text><text class="info-value">{{ formatAffectedQty(record) }}</text></view>
            <view class="info-item"><text class="info-label">影响资源/工序</text><text class="info-value">{{ record.affectedResource || '-' }}</text></view>
            <view class="info-item"><text class="info-label">处理类型</text><text class="info-value">{{ handleTypeLabel(record.handleType) }}</text></view>
            <view class="info-item"><text class="info-label">预估工时</text><text class="info-value">{{ formatHours(record.estHours) }}</text></view>
            <view class="info-item info-item-column"><text class="info-label">异常描述</text><text class="info-value">{{ record.description || '-' }}</text></view>
          </view>
        </view>

        <view v-if="hasSettlementFacts(record)" class="card section-card">
          <text class="section-title">处理结论与结算</text>
          <view class="info-list">
            <view v-if="record.handlingResult" class="info-item info-item-column"><text class="info-label">处理结果</text><text class="info-value">{{ record.handlingResult }}</text></view>
            <view v-if="hasValue(record.impactAmount)" class="info-item"><text class="info-label">影响金额</text><text class="info-value">{{ formatMoney(record.impactAmount) }}</text></view>
            <view v-if="hasValue(record.deductionRequired)" class="info-item"><text class="info-label">是否扣款</text><text class="info-value">{{ boolLabel(record.deductionRequired) }}</text></view>
            <view v-if="hasValue(record.deductionAmount)" class="info-item"><text class="info-label">扣款金额</text><text class="info-value">{{ formatMoney(record.deductionAmount) }}</text></view>
            <view v-if="record.settlementImpactType" class="info-item"><text class="info-label">结算影响</text><text class="info-value">{{ settlementImpactText(record.settlementImpactType) }}</text></view>
            <view v-if="record.settlementImpactStatus" class="info-item"><text class="info-label">结算状态</text><text class="info-value">{{ settlementStatusText(record.settlementImpactStatus) }}</text></view>
            <view v-if="hasValue(record.settlementAmount)" class="info-item"><text class="info-label">结算金额</text><text class="info-value">{{ formatMoney(record.settlementAmount) }}</text></view>
            <view v-if="hasValue(record.settlementTaxIncluded)" class="info-item"><text class="info-label">含税口径</text><text class="info-value">{{ Number(record.settlementTaxIncluded) === 1 ? `含税 ${formatPercent(record.settlementTaxRate)}` : '未税' }}</text></view>
            <view v-if="record.settlementRemark" class="info-item info-item-column"><text class="info-label">结算备注</text><text class="info-value">{{ record.settlementRemark }}</text></view>
          </view>
        </view>

        <view v-if="record.attachmentList.length" class="card section-card">
          <text class="section-title">异常附件</text>
          <view class="attachment-list">
            <button v-for="(item, index) in record.attachmentList" :key="`${item.url}-${index}`" class="attachment-row" @click="openAttachment(item)">
              <uni-icons type="paperclip" size="18" color="#2f7df6" />
              <text>{{ item.name || `附件 ${index + 1}` }}</text>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
          </view>
        </view>

        <view class="card section-card">
          <text class="section-title">责任与处理</text>
          <view class="info-list">
            <view class="info-item"><text class="info-label">责任部门</text><text class="info-value">{{ record.ownerDept || '-' }}</text></view>
            <view class="info-item"><text class="info-label">责任人</text><text class="info-value">{{ record.ownerUser || '-' }}</text></view>
            <view class="info-item"><text class="info-label">是否整修</text><text class="info-value">{{ boolLabel(record.needRepair) }}</text></view>
            <view class="info-item"><text class="info-label">是否修模改模</text><text class="info-value">{{ boolLabel(record.needRemold) }}</text></view>
            <view class="info-item"><text class="info-label">是否排产</text><text class="info-value">{{ boolLabel(record.needPlan) }}</text></view>
            <view class="info-item"><text class="info-label">处理人</text><text class="info-value">{{ record.handler || '-' }}</text></view>
            <view class="info-item info-item-column"><text class="info-label">处理说明</text><text class="info-value">{{ record.resolution || '-' }}</text></view>
          </view>
        </view>

        <view v-if="record.machineFaultDetail" class="card section-card">
          <text class="section-title">机台故障明细</text>
          <view class="info-list">
            <view class="info-item">
              <text class="info-label">故障设备</text>
              <text class="info-value">{{ record.machineFaultDetail.resourceName || record.machineFaultDetail.resourceId || '-' }}</text>
            </view>
            <view class="info-item"><text class="info-label">故障开始</text><text class="info-value">{{ formatDateTime(record.machineFaultDetail.faultStartTime) }}</text></view>
            <view class="info-item"><text class="info-label">故障结束</text><text class="info-value">{{ formatDateTime(record.machineFaultDetail.faultEndTime) }}</text></view>
            <view class="info-item"><text class="info-label">停机时长</text><text class="info-value">{{ record.machineFaultDetail.downtimeMinutes ?? '-' }} 分钟</text></view>
            <view v-if="record.machineFaultDetail.remark" class="info-item"><text class="info-label">故障备注</text><text class="info-value">{{ record.machineFaultDetail.remark }}</text></view>
          </view>
        </view>

        <view v-if="record.autoProcessingSummary" class="card section-card">
          <text class="section-title">生产工单重排节点</text>
          <view class="flow-list">
            <view v-for="node in record.autoFlowNodes" :key="node.key" :class="['flow-node', `flow-node-${node.state || 'pending'}`]">
              <view class="flow-dot"></view>
              <text class="flow-label">{{ node.label }}</text>
            </view>
          </view>
          <view class="flow-summary">
            <text class="flow-summary-title">{{ record.autoProcessingSummary.label || '-' }}</text>
            <text class="flow-summary-text">{{ record.autoProcessingSummary.summary || '-' }}</text>
            <text class="flow-summary-next">{{ record.autoProcessingSummary.nextStep || '-' }}</text>
          </view>
        </view>

        <view class="card section-card">
          <text class="section-title">处理时间线</text>
          <view class="timeline">
            <template v-if="record.history.length">
              <view v-for="(item, index) in record.history" :key="historyKey(item, index)" class="timeline-item">
                <view :class="['timeline-dot', timelineDotClass(item, index)]"></view>
                <view class="timeline-content">
                  <text class="timeline-label">{{ item.eventName || item.actionLabel || item.statusLabel || '异常处理' }}</text>
                  <text v-if="item.description || item.content" class="timeline-description">{{ item.description || item.content }}</text>
                  <text class="timeline-time">{{ [item.operator, formatDateTime(item.eventTime || item.createdAt)].filter((value) => value && value !== '-').join(' · ') || '-' }}</text>
                </view>
              </view>
            </template>
            <view v-else class="timeline-item">
              <view class="timeline-dot timeline-dot-primary"></view>
              <view class="timeline-content">
                <text class="timeline-label">上报异常</text>
                <text class="timeline-time">{{ formatDateTime(record.createdAt) }}</text>
              </view>
            </view>
            <view v-if="!record.history.length && record.status !== 'open'" class="timeline-item">
              <view class="timeline-dot timeline-dot-warning"></view>
              <view class="timeline-content">
                <text class="timeline-label">{{ record.status === 'closed' ? '处理完成' : '进入处理' }}</text>
                <text class="timeline-time">{{ formatDateTime(record.lastmodified) }}</text>
              </view>
            </view>
            <view v-if="!record.history.length && record.closedAt" class="timeline-item">
              <view class="timeline-dot timeline-dot-success"></view>
              <view class="timeline-content">
                <text class="timeline-label">异常关闭</text>
                <text class="timeline-time">{{ formatDateTime(record.closedAt) }}</text>
              </view>
            </view>
          </view>
          <view class="info-list time-info-list">
            <view class="info-item"><text class="info-label">上报时间</text><text class="info-value">{{ formatDateTime(record.createdAt) }}</text></view>
            <view class="info-item"><text class="info-label">关闭时间</text><text class="info-value">{{ formatDateTime(record.closedAt) }}</text></view>
          </view>
        </view>

        <view class="bottom-space"></view>
      </view>
    </view>
  </z-paging>
</template>

<script setup>
import { nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import Loading from '../../components/loading/loading.vue'
import { exceptionApi } from './api/quality/exception'
import { authGuard } from './router/guard'
import { useToast } from './hooks/useToast'
import { BASE_URL, STORAGE_KEY_TOKEN } from './constants/app'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../utils/repairNavigation'

const toast = useToast()
const paging = ref(null)
const pagingRows = ref([])
const loading = ref(false)
const detailId = ref('')
const record = reactive(createEmptyRecord())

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
  { label: '其他异常', value: 'other_issue' }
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

function createEmptyRecord() {
  return {
    id: '',
    displayNo: '',
    sourceType: '',
    sourceModule: '',
    type: '',
    level: 'normal',
    projectNo: '',
    moldNo: '',
    drawingNo: '',
    drawingVersion: '',
    relatedDocType: '',
    relatedDocNo: '',
    relatedDocId: undefined,
    relatedDocLineId: undefined,
    affectedQty: '',
    unit: '件',
    batchNo: '',
    objectType: '',
    objectNo: '',
    ownerDept: '',
    ownerUser: '',
    counterpartyType: '',
    counterpartyId: undefined,
    counterpartyName: '',
    subStatus: '',
    needRepair: undefined,
    needRemold: undefined,
    needPlan: undefined,
    workOrderId: undefined,
    workId: '',
    partId: '',
    purchaseOrderId: undefined,
    purchaseOrderDetailId: undefined,
    repairOrderId: undefined,
    repairOrderNo: '',
    currentNode: '',
    affectedResource: '',
    description: '',
    estHours: '',
    handleType: 'manual_followup',
    status: 'open',
    handler: '',
    resolution: '',
    handlingResult: '',
    impactAmount: undefined,
    deductionRequired: undefined,
    deductionAmount: undefined,
    settlementImpactType: '',
    settlementImpactStatus: '',
    settlementAmount: undefined,
    settlementTaxIncluded: undefined,
    settlementTaxRate: undefined,
    settlementRemark: '',
    archiveStatus: '',
    attachments: '',
    attachmentList: [],
    issueTags: [],
    sourceTags: [],
    history: [],
    createdAt: '',
    closedAt: '',
    lastmodified: '',
    machineFaultDetail: null,
    autoProcessingSummary: null,
    autoFlowNodes: []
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

function arrayValue(value) {
  return Array.isArray(value) ? value : []
}

function extractFileName(value) {
  const normalized = String(value || '').split('?')[0].replace(/\\/g, '/')
  const name = normalized.slice(normalized.lastIndexOf('/') + 1)
  try {
    return decodeURIComponent(name)
  } catch (error) {
    return name
  }
}

function parseAttachmentList(value) {
  if (!value) return []
  let source = value
  if (typeof value === 'string' && /^[\[{]/.test(value.trim())) {
    try {
      source = JSON.parse(value)
    } catch (error) {
      source = value
    }
  }
  const rows = Array.isArray(source) ? source : (typeof source === 'object' ? [source] : String(source).split(','))
  return rows.map((item) => {
    if (!item) return null
    if (typeof item === 'object') {
      const url = item.url || item.fileUrl || item.file_url || item.fileName || item.file_name || ''
      const name = item.name || item.fileName || item.file_name || extractFileName(url)
      return url ? { name, url } : null
    }
    const url = String(item).trim()
    return url ? { name: extractFileName(url), url } : null
  }).filter(Boolean)
}

function normalizeRow(row) {
  return {
    id: row.id,
    displayNo: row.displayNo ?? row.display_no ?? row.id,
    sourceType: row.sourceType ?? row.source_type ?? 'manual',
    sourceModule: row.sourceModule ?? row.source_module ?? '',
    type: row.type || '',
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
    counterpartyType: row.counterpartyType ?? row.counterparty_type ?? '',
    counterpartyId: row.counterpartyId ?? row.counterparty_id,
    counterpartyName: row.counterpartyName ?? row.counterparty_name ?? '',
    subStatus: row.subStatus ?? row.sub_status ?? '',
    needRepair: row.needRepair ?? row.need_repair,
    needRemold: row.needRemold ?? row.need_remold,
    needPlan: row.needPlan ?? row.need_plan,
    workOrderId: row.workOrderId ?? row.work_order_id,
    workId: row.workId ?? row.work_id ?? '',
    partId: row.partNo ?? row.part_no ?? row.partId ?? row.part_id ?? '',
    purchaseOrderId: row.purchaseOrderId ?? row.purchase_order_id,
    purchaseOrderDetailId: row.purchaseOrderDetailId ?? row.purchase_order_detail_id,
    repairOrderId: row.repairOrderId ?? row.repair_order_id,
    repairOrderNo: row.repairOrderNo ?? row.repair_order_no ?? row.repairNo ?? row.repair_no ?? '',
    currentNode: row.currentNode ?? row.current_node ?? '',
    affectedResource: row.affectedResource ?? row.affected_resource ?? '',
    description: row.description || '',
    estHours: row.estHours ?? row.est_hours,
    handleType: row.handleType ?? row.handle_type ?? 'manual_followup',
    status: row.status || 'open',
    handler: row.handler || '',
    resolution: row.resolution || '',
    handlingResult: row.handlingResult ?? row.handling_result ?? '',
    impactAmount: row.impactAmount ?? row.impact_amount,
    deductionRequired: row.deductionRequired ?? row.deduction_required,
    deductionAmount: row.deductionAmount ?? row.deduction_amount,
    settlementImpactType: row.settlementImpactType ?? row.settlement_impact_type ?? '',
    settlementImpactStatus: row.settlementImpactStatus ?? row.settlement_impact_status ?? '',
    settlementAmount: row.settlementAmount ?? row.settlement_amount,
    settlementTaxIncluded: row.settlementTaxIncluded ?? row.settlement_tax_included,
    settlementTaxRate: row.settlementTaxRate ?? row.settlement_tax_rate,
    settlementRemark: row.settlementRemark ?? row.settlement_remark ?? '',
    archiveStatus: row.archiveStatus ?? row.archive_status ?? '',
    attachments: row.attachments ?? '',
    attachmentList: parseAttachmentList(row.attachments),
    issueTags: arrayValue(row.issueTags ?? row.issue_tags),
    sourceTags: arrayValue(row.sourceTags ?? row.source_tags),
    history: arrayValue(row.history).map((item) => ({
      id: item.id,
      eventType: item.eventType ?? item.event_type ?? '',
      eventName: item.eventName ?? item.event_name ?? '',
      actionLabel: item.actionLabel ?? item.action_label ?? '',
      statusLabel: item.statusLabel ?? item.status_label ?? '',
      description: item.description ?? '',
      content: item.content ?? '',
      operator: item.operator ?? item.operatorName ?? item.operator_name ?? '',
      eventTime: item.eventTime ?? item.event_time,
      createdAt: item.createdAt ?? item.created_at
    })),
    createdAt: row.createdAt ?? row.created_at,
    closedAt: row.closedAt ?? row.closed_at,
    lastmodified: row.lastmodified,
    machineFaultDetail: normalizeMachineFaultDetail(row.machineFaultDetail ?? row.machine_fault_detail),
    autoProcessingSummary: row.autoProcessingSummary ?? row.auto_processing_summary ?? null,
    autoFlowNodes: row.autoFlowNodes ?? row.auto_flow_nodes ?? []
  }
}

function typeLabel(value) {
  return typeOptions.find((item) => item.value === value)?.label || value || '-'
}

function levelLabel(value) {
  return levelOptions.find((item) => item.value === value)?.label || value || '-'
}

function statusLabel(value) {
  return statusOptions.find((item) => item.value === value)?.label || value || '-'
}

function sourceTypeLabel(value) {
  return sourceTypeOptions.find((item) => item.value === value)?.label || value || '-'
}

function relatedDocTypeLabel(value) {
  return relatedDocTypeOptions.find((item) => item.value === value)?.label || ''
}

function handleTypeLabel(value) {
  return handleTypeOptions.find((item) => item.value === value)?.label || value || '-'
}

function cleanText(value) {
  return String(value ?? '').trim()
}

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
  const parts = [row.projectNo, row.moldNo, formatPartIdDisplay(row.partId) === '-' ? '' : formatPartIdDisplay(row.partId)].filter(Boolean)
  return parts.join(' / ') || row.objectNo || row.affectedResource || '-'
}

function formatAffectedQty(row = {}) {
  const value = row.affectedQty
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  const text = Number.isFinite(number) ? String(Number(number.toFixed(3))) : String(value)
  return `${text}${row.unit || ''}`
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== ''
}

function formatMoney(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? `¥${parsed.toFixed(2)}` : '-'
}

function formatPercent(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? `${parsed}%` : '-'
}

function counterpartyText(row = {}) {
  const type = { supplier: '供应商', processor: '加工方' }[row.counterpartyType] || row.counterpartyType
  return [row.counterpartyName, type].filter(Boolean).join(' / ') || '-'
}

function settlementImpactText(value) {
  return { deduction: '扣款', compensation: '补款', none: '无金额调整' }[value] || value || '-'
}

function settlementStatusText(value) {
  return {
    pending: '待处理',
    pending_internal_conclusion: '待内部结论',
    confirmed: '已确认',
    archived: '已归档',
    no_impact: '无结算影响'
  }[value] || value || '-'
}

function hasSettlementFacts(row = {}) {
  return [
    row.handlingResult,
    row.impactAmount,
    row.deductionRequired,
    row.deductionAmount,
    row.settlementImpactType,
    row.settlementImpactStatus,
    row.settlementAmount,
    row.settlementRemark
  ].some(hasValue)
}

function historyKey(item = {}, index) {
  return item.id || `${item.eventType || 'history'}-${item.eventTime || item.createdAt || index}`
}

function timelineDotClass(item = {}, index = 0) {
  const value = `${item.eventType || ''} ${item.statusLabel || ''}`.toLowerCase()
  if (/close|archive|finish|完成|关闭|归档/.test(value)) return 'timeline-dot-success'
  if (index === 0) return 'timeline-dot-primary'
  return 'timeline-dot-warning'
}

function openQualityRepair() {
  if (!record.repairOrderId) return
  const target = resolveRepairMobilePath({
    flowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairId: record.repairOrderId,
    repairNo: record.repairOrderNo,
    exceptionId: record.id,
    autoOpen: 1,
    from: 'exception-detail'
  })
  uni.navigateTo({ url: target.url })
}

function absoluteAttachmentUrl(value) {
  const url = String(value || '').trim()
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return `${String(BASE_URL || '').replace(/\/$/, '')}/${url.replace(/^\//, '')}`
}

function isImageAttachment(item = {}) {
  return /\.(png|jpe?g|gif|bmp|webp)(\?|$)/i.test(item.name || item.url || '')
}

async function openAttachment(item = {}) {
  const url = absoluteAttachmentUrl(item.url)
  if (!url) return
  uni.showLoading({ title: '打开附件...', mask: true })
  try {
    const result = await new Promise((resolve, reject) => {
      uni.downloadFile({
        url,
        header: { Authorization: `Bearer ${uni.getStorageSync(STORAGE_KEY_TOKEN) || ''}` },
        success: (response) => response.statusCode === 200 ? resolve(response) : reject(new Error(`附件下载失败(${response.statusCode})`)),
        fail: reject
      })
    })
    const filePath = result.tempFilePath || result.filePath
    if (isImageAttachment(item)) {
      uni.previewImage({ current: filePath, urls: [filePath] })
    } else {
      uni.openDocument({ filePath, showMenu: true, fail: () => toast.showErrorToast('当前设备无法预览该附件') })
    }
  } catch (error) {
    toast.showErrorToast(error?.message || error?.errMsg || '附件打开失败')
  } finally {
    uni.hideLoading()
  }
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
  return `${Number(value).toFixed(1)} 小时`
}

async function loadDetail(id, completePaging = false, showPageLoading = true) {
  if (showPageLoading) loading.value = true
  try {
    const response = await exceptionApi.get(id)
    Object.assign(record, createEmptyRecord(), normalizeRow(response.data || response || {}))
    if (completePaging) {
      pagingRows.value = [record.id || id]
      paging.value?.complete?.(pagingRows.value)
    }
  } catch (error) {
    toast.showErrorToast(error.message || '加载异常详情失败')
    if (completePaging) paging.value?.complete?.(false)
  } finally {
    if (showPageLoading) loading.value = false
  }
}

async function queryDetail() {
  if (!detailId.value) {
    pagingRows.value = record.id ? [record.id] : []
    paging.value?.complete?.(pagingRows.value)
    return
  }
  await loadDetail(detailId.value, true, !record.id)
}

function reloadDetail() {
  if (paging.value?.reload) {
    paging.value.reload(true)
    return
  }
  queryDetail()
}

onLoad(async (options) => {
  const ok = await authGuard(['production:exception:list', 'exception:list'])
  if (!ok) {
    return
  }

  if (options?.id) {
    detailId.value = String(options.id)
    await nextTick()
    reloadDetail()
    return
  }

  if (options?.data) {
    try {
      const parsed = JSON.parse(decodeURIComponent(options.data))
      Object.assign(record, createEmptyRecord(), normalizeRow(parsed))
      detailId.value = String(record.id || '')
      pagingRows.value = record.id ? [record.id] : []
      await nextTick()
      paging.value?.complete?.(pagingRows.value)
    } catch (error) {
      toast.showErrorToast('异常详情解析失败')
    }
  }
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background: var(--app-bg); }
.page-head,.card { margin: 0 24rpx 20rpx; }
.page-head { padding: 12rpx 6rpx 4rpx; }
.page-title { display: block; font-size: 38rpx; font-weight: 700; color: var(--app-text); }
.page-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-muted); }
.card { background: var(--app-surface); border-radius: 28rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); }
.hero-card { margin-top: 20rpx; }
.hero-card,.section-card { padding: 28rpx 24rpx; }
.hero-head { display: flex; justify-content: space-between; align-items: center; }
.hero-title { display: block; margin-top: 18rpx; font-size: 32rpx; font-weight: 700; color: var(--app-text); }
.hero-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; color: var(--app-text-muted); }
.evidence-tags { margin-top: 16rpx; display: flex; flex-wrap: wrap; gap: 10rpx; }
.evidence-tag { padding: 6rpx 12rpx; border-radius: 8rpx; font-size: 21rpx; }
.evidence-tag.issue { color: #b42318; background: #fff1f0; }
.evidence-tag.source { color: #24594d; background: #e8f5ef; }
.section-title { display: block; margin-bottom: 20rpx; font-size: 30rpx; font-weight: 700; color: var(--app-text); }
.page-body { min-height: 60vh; }

.timeline-item {
  position: relative;
  display: flex;
  gap: 20rpx;
  padding-bottom: 28rpx;
}

.timeline-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 13rpx;
  top: 28rpx;
  bottom: 0;
  width: 2rpx;
  background: var(--app-border);
}

.timeline-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.timeline-dot-primary {
  background: var(--app-primary);
}

.timeline-dot-warning {
  background: var(--app-warning);
}

.timeline-dot-success {
  background: var(--app-success);
}

.timeline-content {
  flex: 1;
}

.timeline-label {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--app-text);
}

.timeline-time {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.timeline-description { display: block; margin-top: 7rpx; color: var(--app-text-secondary); font-size: 23rpx; line-height: 1.55; overflow-wrap: anywhere; }

.info-list { display: flex; flex-direction: column; gap: 12rpx; }
.info-item { display: flex; justify-content: space-between; gap: 20rpx; padding: 18rpx 20rpx; border-radius: 18rpx; background: var(--app-surface-soft); }
.info-item-column { flex-direction: column; align-items: stretch; }
.info-label { flex: none; font-size: 22rpx; color: var(--app-text-muted); }
.info-value { flex: 1; font-size: 24rpx; line-height: 1.6; color: var(--app-text); text-align: right; word-break: break-all; }
.info-item-column .info-value { margin-top: 8rpx; text-align: left; }
.info-value.left { margin-top: 6rpx; text-align: left; }
.action-info-item { align-items: center; }
.action-info-item > view { min-width: 0; flex: 1; }
.inline-action { width: auto; min-height: 54rpx; margin: 0; padding: 0 16rpx; border: 2rpx solid #93c5fd; border-radius: 8rpx; background: #eff6ff; color: #1d4ed8; font-size: 22rpx; }
.inline-action::after { border: 0; }
.remark-text { display: block; font-size: 26rpx; line-height: 1.8; color: var(--app-text-secondary); }
.attachment-list { display: grid; gap: 12rpx; }
.attachment-row { width: 100%; min-width: 0; min-height: 70rpx; margin: 0; padding: 12rpx 16rpx; border: 2rpx solid var(--app-border); border-radius: 8rpx; background: var(--app-surface-soft); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12rpx; color: var(--app-text); font-size: 23rpx; text-align: left; }
.attachment-row text { min-width: 0; overflow-wrap: anywhere; word-break: break-word; }
.attachment-row::after { border: 0; }

.time-info-list {
  margin-top: 12rpx;
}

.flow-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.flow-node {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 16rpx;
  border-radius: 999rpx;
  background: var(--app-surface-soft);
}

.flow-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--app-text-muted);
}

.flow-node-done .flow-dot,
.flow-node-success .flow-dot {
  background: var(--app-success);
}

.flow-node-active .flow-dot,
.flow-node-processing .flow-dot {
  background: var(--app-primary);
}

.flow-node-error .flow-dot,
.flow-node-failed .flow-dot {
  background: var(--app-danger);
}

.flow-label {
  font-size: 23rpx;
  color: var(--app-text-secondary);
}

.flow-summary {
  margin-top: 18rpx;
  padding: 20rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
}

.flow-summary-title,
.flow-summary-text,
.flow-summary-next {
  display: block;
}

.flow-summary-title {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--app-text);
}

.flow-summary-text,
.flow-summary-next {
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--app-text-secondary);
}

.bottom-space {
  height: 40rpx;
}

.tag {
  min-width: 92rpx;
  min-height: 46rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tag-urgent,
.status-tag-open {
  background: var(--app-danger-soft);
}

.tag-important,
.status-tag-processing {
  background: var(--app-warning-soft);
}

.tag-normal,
.status-tag-closed {
  background: var(--app-success-soft);
}

.tag-text {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
}


/* #ifdef APP-PLUS */
.timeline-item {
  gap: 0;
}

.timeline-item > * + * {
  margin-left: 20rpx;
}

.info-list {
  gap: 0;
}

.info-list > * + * {
  margin-top: 12rpx;
}

.info-item {
  gap: 0;
}

.info-item > * + * {
  margin-left: 20rpx;
}
.evidence-tags,
.attachment-list,
.attachment-row {
  gap: 0;
}
.evidence-tags > * + * { margin-left: 10rpx; }
.attachment-list > * + * { margin-top: 12rpx; }
.attachment-row > * + * { margin-left: 12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
