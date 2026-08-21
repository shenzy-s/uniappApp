<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="1"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      :loading-more-enabled="false"
      @query="queryDetail"
    >
      <view v-for="item in pagingRows" :key="item.id" class="detail-wrap">
        <view v-if="loading && !loaded" class="state-card">
          <text class="state-title">正在加载电子工单...</text>
        </view>

        <view v-else-if="loaded && !workOrder.id" class="state-card">
          <uni-icons type="folder-add" size="30" color="#94a3b8" />
          <text class="state-title">未找到电子工单</text>
          <button class="ghost-btn state-btn" @click="goBack">返回</button>
        </view>

        <template v-else>
          <view class="header-card">
            <view class="header-top">
              <view class="header-main">
                <text class="kicker">生产流转工作台</text>
                <text class="order-no">{{ displayText(workOrder.orderNo, '生产流转单') }}</text>
                <text class="subtitle">{{ displayText(workOrder.moldNo) }} / {{ displayText(workOrder.partNo) }} / {{ displayText(workOrder.partName) }}</text>
              </view>
              <view :class="statusClass">
                <view class="status-dot"></view>
                <text>{{ displayText(orderStatusText) }}</text>
              </view>
            </view>
            <view class="action-row">
              <button class="primary-mini" @click="goWorkOrderReport">工单开工</button>
              <button class="ghost-mini" @click="goProcedureReport">工序报工</button>
              <button class="warning-mini" @click="goException">异常处理</button>
            </view>
          </view>

          <view v-if="alertText" :class="alertClass">
            <text>{{ alertText }}</text>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-label">计划</text>
              <text class="metric-value">{{ formatNumber(workOrder.planQuantity) }}</text>
            </view>
            <view class="metric-item">
              <text class="metric-label">完成</text>
              <text class="metric-value">{{ formatNumber(workOrder.completedQuantity) }}</text>
            </view>
            <view class="metric-item">
              <text class="metric-label">合格</text>
              <text class="metric-value">{{ formatNumber(workOrder.qualifiedQuantity) }}</text>
            </view>
            <view class="metric-item">
              <text class="metric-label">待完成</text>
              <text class="metric-value">{{ formatNumber(remainingQuantity) }}</text>
            </view>
            <view class="metric-item wide">
              <text class="metric-label">要求完成</text>
              <text class="metric-value">{{ formatDateTime(workOrder.requiredEndTime) }}</text>
            </view>
          </view>

          <view class="tab-card">
            <view class="tabs">
              <view
                v-for="tab in tabs"
                :key="tab.key"
                :class="activeTab === tab.key ? 'tab-item active' : 'tab-item'"
                @click="activeTab = tab.key"
              >
                <text>{{ tab.name }}</text>
              </view>
            </view>
          </view>

          <template v-if="activeTab === 'execute'">
            <view class="section-card">
              <view class="section-head">
                <text class="section-title">工序流转</text>
                <button class="primary-mini" @click="goProcedureReport">工序报工</button>
              </view>

              <scroll-view v-if="operationGroups.length" class="route-scroll" scroll-x>
                <view class="route-flow">
                  <view
                    v-for="(group, index) in operationGroups"
                    :key="group.key"
                    :class="[
                      'route-node',
                      activeOperationGroupKey === group.key ? 'active' : '',
                      index === operationGroups.length - 1 ? 'last' : '',
                    ]"
                    @click="activeOperationGroupKey = group.key"
                  >
                    <text class="route-index">{{ index + 1 }}</text>
                    <view class="route-copy">
                      <text class="route-name">{{ displayText(group.name, '未命名工序') }}</text>
                      <text class="route-desc">{{ group.rows.length }} 面</text>
                    </view>
                  </view>
                  <view class="route-end"></view>
                </view>
              </scroll-view>
              <view v-else class="empty-box">
                <text>当前工单暂无工序流转数据</text>
              </view>

              <view v-if="activeOperationGroup" class="summary-grid">
                <view class="summary-item">
                  <text class="summary-label">工序编号</text>
                  <text class="summary-value">{{ displayText(activeOperationGroup.operationNo) }}</text>
                </view>
                <view class="summary-item">
                  <text class="summary-label">总计划工时</text>
                  <text class="summary-value">{{ formatNumber(activeOperationGroup.planHours) }}</text>
                </view>
                <view class="summary-item">
                  <text class="summary-label">已完成面别</text>
                  <text class="summary-value">{{ activeOperationGroup.completedCount }} / {{ activeOperationGroup.rows.length }}</text>
                </view>
                <view class="summary-item">
                  <text class="summary-label">机代码</text>
                  <text class="summary-value">{{ displayText(activeOperationGroup.programStatus) }}</text>
                </view>
              </view>

              <scroll-view v-if="activeOperationRows.length" class="table-scroll" scroll-x>
                <view class="data-table operation-table">
                  <view class="table-row table-head">
                    <text>面别</text>
                    <text>计划工时</text>
                    <text>预留工时</text>
                    <text>设备</text>
                    <text>人员</text>
                    <text>完成</text>
                    <text>合格</text>
                    <text>状态</text>
                    <text>机代码</text>
                    <text>备注</text>
                  </view>
                  <view v-for="row in activeOperationRows" :key="row.__key" class="table-row">
                    <text>{{ displayText(row.faceName || row.faceCode, '无面别') }}</text>
                    <text>{{ formatNumber(row.planHours) }}</text>
                    <text>{{ formatNumber(row.reserveHours) }}</text>
                    <text>{{ displayText(row.record?.equipmentName) }}</text>
                    <text>{{ displayText(row.record?.operatorName) }}</text>
                    <text>{{ formatNumber(row.record?.actualQuantity) }}</text>
                    <text>{{ formatNumber(row.record?.qualifiedQuantity) }}</text>
                    <view class="table-cell status-cell-wrap">
                      <view :class="['operation-status-tag', operationStatusClass(row)]">
                        <text>{{ operationStatusLabel(row) }}</text>
                      </view>
                    </view>
                    <text>{{ displayText(row.programStatus) }}</text>
                    <text>{{ displayText(row.workContent) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <view class="section-card">
              <text class="section-title">工单确认</text>
              <view class="info-grid">
                <view class="info-item"><text>工单号</text><text>{{ displayText(workOrder.orderNo) }}</text></view>
                <view class="info-item"><text>项目号</text><text>{{ displayText(workOrder.projectNo) }}</text></view>
                <view class="info-item"><text>排产状态</text><text>{{ displayText(workOrder.scheduleStatusLabel) }}</text></view>
                <view class="info-item"><text>模具名称</text><text>{{ displayText(workOrder.moldName || workOrder.moldNo) }}</text></view>
                <view class="info-item"><text>零件名称</text><text>{{ displayText(workOrder.partName || workOrder.partNo) }}</text></view>
                <view class="info-item"><text>工艺路线</text><text>{{ displayText(workOrder.processName) }}</text></view>
                <view class="info-item"><text>计划工时</text><text>{{ formatNumber(workOrder.planHours) }}</text></view>
                <view class="info-item"><text>预留工时</text><text>{{ formatNumber(workOrder.reserveHours) }}</text></view>
                <view class="info-item"><text>更新时间</text><text>{{ formatDateTime(scanData.refreshedAt) }}</text></view>
              </view>
            </view>
          </template>

          <view v-else-if="activeTab === 'material'" class="section-card">
            <view class="section-head">
              <text class="section-title">物料确认</text>
              <view class="material-actions">
                <button
                  v-for="item in materialActionOptions"
                  :key="item.value"
                  class="ghost-mini material-action-btn"
                  :disabled="!canMaterialAction"
                  @click="openMaterialActionDialog(item.value)"
                >
                  {{ item.label }}
                </button>
              </view>
            </view>
            <view class="summary-grid material-summary">
              <view class="summary-item"><text class="summary-label">需求</text><text class="summary-value">{{ formatNumber(materialSummary.required) }}</text></view>
              <view class="summary-item"><text class="summary-label">预占</text><text class="summary-value">{{ formatNumber(materialSummary.reserved) }}</text></view>
              <view class="summary-item"><text class="summary-label">已领</text><text class="summary-value">{{ formatNumber(materialSummary.issued) }}</text></view>
              <view class="summary-item"><text class="summary-label">可退</text><text class="summary-value">{{ formatNumber(materialSummary.returnable) }}</text></view>
            </view>
            <view v-if="!materialRows.length" class="empty-box"><text>当前工单暂无物料数据</text></view>
            <view v-for="item in materialRows" :key="item.id || item.materialNo" class="list-card">
              <text class="list-title">{{ displayText(item.materialName || item.materialNo) }}</text>
              <text class="list-subtitle">{{ displayText(item.specification) }}</text>
              <text class="list-meta">需求 {{ formatNumber(item.requiredQuantity) }} / 预占 {{ formatNumber(item.reservedQuantity) }} / 已领 {{ formatNumber(item.issuedQuantity) }}</text>
              <text class="list-meta">批次库位 {{ [item.batchNo, item.warehouse].filter(Boolean).join(' / ') || '-' }}</text>
            </view>
          </view>

          <view v-else-if="activeTab === 'tech'" class="section-card">
            <view class="section-head">
              <text class="section-title">工艺与NC</text>
              <text class="section-count">{{ ncAttachments.length }} 个附件</text>
            </view>
            <view v-if="!ncAttachments.length" class="empty-box"><text>当前工单暂无NC程序单附件</text></view>
            <view v-for="item in ncAttachments" :key="item.fileName" class="list-card">
              <text class="list-title">{{ displayText(item.fileName) }}</text>
              <text class="list-meta">覆盖面 {{ formatFaceCodes(item.faceCodes) }} / 程序数 {{ formatNumber(item.programCount) }}</text>
            </view>
          </view>

          <view v-else class="section-card">
            <text class="section-title">记录异常</text>
            <view v-if="!scheduleRecordRows.length && !exceptionRecordRows.length" class="empty-box"><text>暂无现场报工或异常记录</text></view>
            <view v-for="item in scheduleRecordRows" :key="`report-${item.id}`" class="list-card">
              <text class="list-title">{{ displayText(item.reportTypeLabel || item.reportType, '报工记录') }}</text>
              <text class="list-meta">{{ formatDateTime(item.reportTime) }} / {{ displayText(item.operationName) }}</text>
              <text class="list-meta">完成 {{ formatNumber(item.actualQuantity) }} / 合格 {{ formatNumber(item.qualifiedQuantity) }}</text>
            </view>
            <view v-for="item in exceptionRecordRows" :key="`exception-${item.id}`" class="list-card warning-list">
              <text class="list-title">{{ displayText(item.typeLabel || item.type, '异常记录') }}</text>
              <text class="list-meta">{{ formatDateTime(item.eventTime) }} / {{ displayText(item.statusLabel || item.status) }}</text>
              <text class="list-meta">{{ displayText(item.description || item.remark) }}</text>
            </view>
          </view>
        </template>
      </view>
      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="materialActionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">物料处理</text>
            <text class="popup-subtitle">{{ materialActionLabel(currentMaterialActionType) }} / {{ displayText(workOrder.orderNo) }}</text>
          </view>
          <button class="popup-close" @click="closeMaterialActionDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="action-type-grid">
          <button
            v-for="item in materialActionOptions"
            :key="item.value"
            :class="currentMaterialActionType === item.value ? 'type-btn active' : 'type-btn'"
            @click="switchMaterialActionType(item.value)"
          >
            {{ item.label }}
          </button>
        </view>

        <view class="popup-field">
          <text class="field-label">统一备注</text>
          <uni-easyinput
            v-model="materialActionForm.remark"
            type="textarea"
            :input-border="true"
            placeholder="选填"
          />
        </view>

        <view v-if="!materialActionLines.length" class="empty-box popup-empty">
          <text>当前没有可{{ materialActionLabel(currentMaterialActionType) }}的物料记录</text>
        </view>
        <view v-for="item in materialActionLines" :key="item.reservationId" class="material-line-card">
          <view class="line-head">
            <view class="line-main">
              <text class="line-title">{{ displayText(item.materialName || item.materialNo) }}</text>
              <text class="line-subtitle">{{ displayText(item.materialNo) }} / {{ displayText(item.specification) }}</text>
            </view>
            <text class="line-limit">可操作 {{ formatNumber(item.availableQuantity) }}</text>
          </view>
          <text class="line-meta">批次仓库 {{ [item.batchNo, item.warehouse].filter(Boolean).join(' / ') || '-' }}</text>
          <view class="line-control">
            <text class="field-label">本次数量</text>
            <uni-number-box
              v-model="item.actionQuantity"
              :min="0"
              :max="Number(item.availableQuantity || 0)"
              :step="1"
            />
          </view>
          <view class="popup-field compact">
            <text class="field-label">行备注</text>
            <uni-easyinput v-model="item.remark" :input-border="true" placeholder="选填" />
          </view>
        </view>

        <view class="popup-actions">
          <button class="ghost-btn popup-action" :disabled="materialActionSubmitting" @click="closeMaterialActionDialog">取消</button>
          <button class="primary-mini popup-action primary-action" :disabled="materialActionSubmitting || !materialActionLines.length" @click="submitMaterialAction">
            {{ materialActionSubmitting ? '提交中...' : '确定' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="procedureReportPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">工序报工</text>
            <text class="popup-subtitle">{{ displayText(activeOperationGroup?.name, '选择工序面别') }}</text>
          </view>
          <button class="popup-close" @click="closeProcedureReportDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="!procedureReportRows.length" class="empty-box popup-empty">
          <text>当前工序缺少可报工面别</text>
        </view>
        <view v-for="row in procedureReportRows" :key="row.__key" class="procedure-face-card" @click="selectProcedureReportRow(row)">
          <view class="procedure-face-main">
            <text class="procedure-face-title">{{ displayText(row.faceName || row.faceCode || row.faceDetail, '无面别') }}</text>
            <text class="procedure-face-subtitle">{{ displayText(row.operationName || row.operationNo, '未命名工序') }}</text>
          </view>
          <view :class="['operation-status-tag', operationStatusClass(row)]">
            <text>{{ operationStatusLabel(row) }}</text>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="abnormalActionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">异常处理</text>
            <text class="popup-subtitle">{{ displayText(workOrder.orderNo) }} / {{ displayText(workOrder.partName || workOrder.partNo) }}</text>
          </view>
          <button class="popup-close" @click="closeAbnormalActionDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="abnormal-action-list">
          <button
            v-for="item in abnormalActionOptions"
            :key="item.value"
            :class="[
              'abnormal-action-card',
              currentAbnormalActionType === item.value ? 'active' : '',
              item.disabled ? 'disabled' : '',
            ]"
            :disabled="item.disabled"
            @click="selectAbnormalAction(item)"
          >
            <view class="abnormal-action-main">
              <text class="abnormal-action-title">{{ item.label }}</text>
              <text class="abnormal-action-hint">{{ item.hint }}</text>
            </view>
            <text class="abnormal-action-desc">{{ item.desc }}</text>
          </button>
        </view>

        <view v-if="currentAbnormalActionType === 'reschedule'" class="popup-field">
          <text class="field-label">重排原因</text>
          <uni-easyinput
            v-model="abnormalActionForm.requestReason"
            type="textarea"
            :input-border="true"
            placeholder="请填写重排原因"
          />
        </view>

        <view class="popup-actions">
          <button class="ghost-btn popup-action" :disabled="abnormalActionSubmitting" @click="closeAbnormalActionDialog">取消</button>
          <button class="warning-mini popup-action abnormal-confirm" :disabled="abnormalActionSubmitting || !currentAbnormalActionType" @click="submitAbnormalAction">
            {{ abnormalActionSubmitting ? '处理中...' : '确定' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="repairFlowPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel repair-flow-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">整修进度</text>
            <text class="popup-subtitle">{{ linkedRepairOrderNo }}</text>
          </view>
          <button class="popup-close" @click="closeRepairFlowDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="repairFlowLoading" class="empty-box popup-empty">
          <text>正在加载整修进度...</text>
        </view>
        <template v-else>
          <view class="repair-summary-card">
            <text class="repair-no">{{ displayText(repairOrderDetail.repairNo || repairOrderDetail.repair_no || linkedRepairOrderNo) }}</text>
            <text class="repair-meta">{{ displayText(repairOrderDetail.currentNode || repairOrderDetail.current_node, '当前节点未返回') }} / {{ displayText(repairOrderDetail.statusLabel || repairOrderDetail.status_label || repairOrderDetail.status) }}</text>
            <text class="repair-meta">责任 {{ displayText(repairOrderDetail.responsibleDeptName || repairOrderDetail.responsible_dept_name) }} / {{ displayText(repairOrderDetail.responsibleUserName || repairOrderDetail.responsible_user_name) }}</text>
          </view>

          <view v-if="!repairActionRows.length" class="empty-box popup-empty">
            <text>暂无整修流程记录</text>
          </view>
          <view v-for="(item, index) in repairActionRows" :key="item.id || index" class="repair-step-card">
            <view class="repair-step-index">{{ index + 1 }}</view>
            <view class="repair-step-main">
              <text class="repair-step-title">{{ displayText(item.actionLabel || item.action_label || item.actionCode || item.action_code, '流程记录') }}</text>
              <text class="repair-step-desc">{{ displayText(item.actionContent || item.action_content || item.comment || item.remark) }}</text>
              <text class="repair-step-time">{{ formatDateTime(item.createdAt || item.created_at || item.actionTime || item.action_time) }}</text>
            </view>
          </view>
        </template>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { workOrderApi } from './api/work/workOrder'
import { workReportApi } from './api/work/workReport'
import { useToast } from './hooks/useToast'
import { normalizeOrderRow, saveSelectedOrder } from '../work-report/shared'
import { authGuard } from './router/guard'
import { WORK_ORDER_SCAN_ACCESS_PERMISSIONS } from './constants/workReport'

const toast = useToast()
const loading = ref(true)
const loaded = ref(false)
const workOrderId = ref('')
const scanData = ref({})
const activeTab = ref('execute')
const activeOperationGroupKey = ref('')
const paging = ref(null)
const pagingRows = ref([{ id: 'detail' }])
const materialActionPopup = ref(null)
const procedureReportPopup = ref(null)
const abnormalActionPopup = ref(null)
const repairFlowPopup = ref(null)
const currentMaterialActionType = ref('issue')
const currentAbnormalActionType = ref('')
const materialActionSubmitting = ref(false)
const abnormalActionSubmitting = ref(false)
const repairFlowLoading = ref(false)
const materialActionLines = ref([])
const repairFlowDetail = ref({})
const materialActionForm = reactive({
  remark: '',
})
const abnormalActionForm = reactive({
  requestReason: '',
})

const tabs = [
  { key: 'execute', name: '现场执行' },
  { key: 'material', name: '物料确认' },
  { key: 'tech', name: '工艺与NC' },
  { key: 'record', name: '记录异常' },
]

const materialActionOptions = [
  { label: '领料', value: 'issue' },
  { label: '退料', value: 'return' },
  { label: '补料', value: 'supplement' },
  { label: '损耗', value: 'loss' },
]

const materialActionLabelMap = materialActionOptions.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

const workOrder = computed(() => scanData.value.workOrder || {})
const operationRows = computed(() => Array.isArray(scanData.value.operationRows) ? scanData.value.operationRows : [])
const materialRows = computed(() => Array.isArray(scanData.value.materialRows) ? scanData.value.materialRows : [])
const ncAttachments = computed(() => Array.isArray(scanData.value.ncAttachments) ? scanData.value.ncAttachments : [])
const scheduleRecordRows = computed(() => Array.isArray(scanData.value.scheduleRecordRows) ? scanData.value.scheduleRecordRows : [])
const exceptionRecordRows = computed(() => Array.isArray(scanData.value.exceptionRecordRows) ? scanData.value.exceptionRecordRows : [])
const remainingQuantity = computed(() => Math.max(Number(workOrder.value.planQuantity || 0) - Number(workOrder.value.completedQuantity || 0), 0))
const canMaterialAction = computed(() => !workOrder.value.archivedAt && Number(workOrder.value.status) !== 4)
const linkedRepairOrderId = computed(() => Number(workOrder.value.repairOrderId ?? workOrder.value.repair_order_id ?? 0))
const linkedRepairOrderNo = computed(() => displayText(workOrder.value.repairOrderNo || workOrder.value.repair_order_no))
const hasLinkedRepairOrder = computed(() => Boolean(linkedRepairOrderId.value))
const repairOrderDetail = computed(() => repairFlowDetail.value.repairOrder || repairFlowDetail.value.repair_order || {})
const repairActionRows = computed(() => {
  const rows = repairFlowDetail.value.actions || repairFlowDetail.value.actionRows || repairFlowDetail.value.action_rows || []
  return Array.isArray(rows) ? rows : []
})
const canReschedule = computed(() => !workOrder.value.archivedAt && ![3, 4].includes(Number(workOrder.value.status)))
const canRepair = computed(() => {
  const status = Number(workOrder.value.status)
  return !workOrder.value.archivedAt && status !== 2 && Boolean(workOrder.value.moldId) && Boolean(workOrder.value.partId)
})
const abnormalActionOptions = computed(() => [
  {
    label: '申请重排',
    value: 'reschedule',
    disabled: !canReschedule.value,
    hint: '工单计划调整',
    desc: canReschedule.value ? '需确认' : '不可申请',
  },
  {
    label: '发起整修',
    value: 'repair',
    disabled: !canRepair.value,
    hint: '零件异常处理',
    desc: canRepair.value ? '可创建' : '信息不足',
  },
  {
    label: '整修进度',
    value: 'repairProgress',
    disabled: !hasLinkedRepairOrder.value,
    hint: hasLinkedRepairOrder.value ? linkedRepairOrderNo.value : '暂无关联单',
    desc: hasLinkedRepairOrder.value ? '查看' : '未关联',
  },
])
const alertText = computed(() => {
  if (Number(workOrder.value.rescheduleRequestStatus || 0) === 1) return '当前工单已申请重排，等待排产处理。'
  if (Number(workOrder.value.rescheduleRequestStatus || 0) === 2) return '当前工单重排申请已处理，请以最新排产结果执行。'
  if (hasLinkedRepairOrder.value) return `当前工单关联整修单：${linkedRepairOrderNo.value}`
  if (Number(workOrder.value.abnormalStatus || 0) > 0) return '当前工单存在异常状态，请先确认处理要求。'
  return ''
})
const alertClass = computed(() => (hasLinkedRepairOrder.value || Number(workOrder.value.abnormalStatus || 0) > 0) ? 'alert-card danger' : 'alert-card warning')
const orderStatusText = computed(() => displayText(workOrder.value.statusLabel, workOrderStatusLabel(workOrder.value.status)))
const statusClass = computed(() => {
  return `status-pill ${statusToneClass(workOrder.value.status, orderStatusText.value)}`
})
const materialSummary = computed(() =>
  materialRows.value.reduce((result, item) => {
    result.required += Number(item.requiredQuantity || 0)
    result.reserved += Number(item.reservedQuantity || 0)
    result.issued += Number(item.issuedQuantity || 0)
    result.returnable += Number(item.issuedBalance || 0)
    return result
  }, { required: 0, reserved: 0, issued: 0, returnable: 0 })
)

const operationRecordMap = computed(() => {
  const map = new Map()
  scheduleRecordRows.value.forEach((item) => {
    operationRecordKeys(item).forEach((key) => {
      if (key) map.set(key, item)
    })
  })
  return map
})
const operationExecutionRows = computed(() =>
  operationRows.value.map((item, index) => {
    const record = operationRouteKeys(item).map((key) => operationRecordMap.value.get(key)).find(Boolean) || null
    return {
      ...item,
      __key: item.index || `${item.operationNo || item.operationName || 'operation'}-${item.faceName || item.faceCode || index}`,
      record,
    }
  })
)
const operationGroups = computed(() => {
  const groupMap = new Map()
  operationExecutionRows.value.forEach((row) => {
    const key = String(row.operationNo || row.operationName || '未命名工序').trim()
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        name: row.operationName || row.operationNo || '未命名工序',
        operationNo: row.operationNo || '',
        rows: [],
        planHours: 0,
        completedCount: 0,
        programStatus: row.programStatus || '',
      })
    }
    const group = groupMap.get(key)
    group.rows.push(row)
    group.planHours += Number(row.planHours || 0)
    if (operationStatusLabel(row) === '已完成') group.completedCount += 1
    if (!group.programStatus && row.programStatus) group.programStatus = row.programStatus
  })
  return Array.from(groupMap.values())
})
const activeOperationGroup = computed(() => operationGroups.value.find((group) => group.key === activeOperationGroupKey.value) || operationGroups.value[0] || null)
const activeOperationRows = computed(() => activeOperationGroup.value?.rows || [])
const procedureReportRows = computed(() => {
  const rows = activeOperationRows.value.length ? activeOperationRows.value : operationExecutionRows.value
  return rows.filter((row) => row && (operationReference(row) || row.operationName || row.operationNo))
})

watch(operationGroups, (groups) => {
  if (!groups.length) {
    activeOperationGroupKey.value = ''
    return
  }
  if (!groups.some((group) => group.key === activeOperationGroupKey.value)) {
    activeOperationGroupKey.value = groups[0].key
  }
}, { immediate: true })

function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function workOrderStatusLabel(status) {
  return ({
    0: '待开工',
    1: '进行中',
    2: '暂停',
    3: '已完成',
    4: '已关闭',
    5: '待质检',
  })[Number(status)] || '未设置'
}

function statusToneClass(status, label = '') {
  const value = Number(status)
  const text = String(label || '').trim()
  if (value === 3 || text.includes('完成') || text.includes('已质检')) return 'success'
  if (value === 1 || text.includes('进行') || text.includes('执行')) return 'primary'
  if (value === 5 || text.includes('质检') || text.includes('排产') || text.includes('待领料')) return 'warning'
  if (value === 2 || text.includes('暂停') || text.includes('派回')) return 'orange'
  if (value === 4 || text.includes('关闭') || text.includes('取消')) return 'muted'
  return 'info'
}

function operationStatusClass(row = {}) {
  const label = operationStatusLabel(row)
  const status = row.record?.status || row.record?.operationStatus || row.record?.operation_status || ''
  return `status-${statusToneClass(status, label)}`
}

function operationKeyText(value) {
  return value == null ? '' : String(value).trim().toLowerCase()
}

function operationFaceKeys(row = {}) {
  const face = operationKeyText(row.faceName || row.faceCode || row.faceDetail)
  if (!face) return []
  return [row.operationDisplayName, row.operationName, row.operationNo]
    .map(operationKeyText)
    .filter(Boolean)
    .map((operation) => `${operation}-${face}`)
}

function operationFallbackKeys(row = {}) {
  return [row.operationDisplayName, row.operationName, row.operationNo, row.index].map(operationKeyText).filter(Boolean)
}

function operationRecordKeys(row = {}) {
  const faceKeys = operationFaceKeys(row)
  return faceKeys.length ? faceKeys : operationFallbackKeys(row)
}

function operationRouteKeys(row = {}) {
  return [...operationFaceKeys(row), ...operationFallbackKeys(row)].filter(Boolean)
}

function operationStatusLabel(row = {}) {
  const explicitStatusLabel = String(row.record?.statusLabel || row.record?.status_label || '').trim()
  if (explicitStatusLabel) return explicitStatusLabel
  const explicitStatus = String(row.record?.status || row.record?.operationStatus || row.record?.operation_status || '').trim().toLowerCase()
  const statusMap = {
    completed: '已完成',
    pending_quality: '待质检',
    running: '进行中',
    paused: '暂停',
    scheduled: '未开始',
    not_started: '未开始',
    sendback: '已派回',
    canceled: '已取消',
    outsourced: '已委外',
  }
  if (statusMap[explicitStatus]) return statusMap[explicitStatus]
  const reportType = String(row.record?.reportType || row.record?.reportTypeLabel || '').toLowerCase()
  if (reportType === 'quality') return '已完成'
  if (String(row.record?.reportTypeLabel || '').includes('完成') || reportType === 'complete') return '待质检'
  if (row.record?.reportTime || Number(row.record?.actualQuantity || 0) > 0 || row.record?.operatorName) return '进行中'
  return '未开始'
}

function formatNumber(value) {
  if (value === undefined || value === null || value === '') return '-'
  const next = Number(value)
  if (Number.isNaN(next)) return value
  return Number.isInteger(next) ? String(next) : next.toFixed(3).replace(/\.?0+$/, '')
}

function formatDateTime(value) {
  const text = displayText(value, '')
  if (!text) return '-'
  return text.replace('T', ' ').replace(/\.\d+.*$/, '').slice(0, 19)
}

function formatFaceCodes(value) {
  return Array.isArray(value) ? value.filter(Boolean).join('、') || '-' : displayText(value)
}

function materialActionLabel(actionType) {
  return materialActionLabelMap[actionType] || actionType || '物料动作'
}

function materialActionAvailableQuantity(row = {}, actionType = currentMaterialActionType.value) {
  if (['issue', 'supplement'].includes(actionType)) {
    return Number(row.issueCapacity ?? 0)
  }
  return Number(row.issuedBalance ?? 0)
}

function normalizeActionQuantity(value, maxValue) {
  const quantity = Number(value || 0)
  if (!Number.isFinite(quantity) || quantity <= 0) return 0
  const maxQuantity = Number(maxValue || 0)
  return Number(Math.min(quantity, maxQuantity).toFixed(3))
}

function refreshMaterialActionLines() {
  materialActionLines.value = materialRows.value
    .map((item) => {
      const availableQuantity = materialActionAvailableQuantity(item, currentMaterialActionType.value)
      return {
        reservationId: Number(item.reservationId || item.id || 0),
        materialNo: item.materialNo,
        materialName: item.materialName,
        specification: item.specification,
        batchNo: item.batchNo,
        warehouse: item.warehouse,
        availableQuantity,
        actionQuantity: availableQuantity > 0 ? Number(availableQuantity.toFixed(3)) : 0,
        remark: '',
      }
    })
    .filter((item) => item.reservationId && item.availableQuantity > 0)
}

function openMaterialActionDialog(actionType) {
  if (!canMaterialAction.value) {
    toast.showToast('当前工单不可登记物料动作')
    return
  }
  if (!workOrder.value.id) {
    toast.showToast('未获取到工单ID')
    return
  }
  currentMaterialActionType.value = String(actionType || 'issue')
  materialActionForm.remark = ''
  refreshMaterialActionLines()
  materialActionPopup.value?.open?.('bottom')
}

function closeMaterialActionDialog() {
  materialActionPopup.value?.close?.()
}

function switchMaterialActionType(actionType) {
  currentMaterialActionType.value = String(actionType || 'issue')
  refreshMaterialActionLines()
}

async function submitMaterialAction() {
  if (!workOrder.value.id) {
    toast.showToast('未获取到工单ID')
    return
  }
  const items = materialActionLines.value
    .map((item) => ({
      reservationId: item.reservationId,
      quantity: normalizeActionQuantity(item.actionQuantity, item.availableQuantity),
      remark: displayText(item.remark, '') || undefined,
    }))
    .filter((item) => item.quantity > 0)
  if (!items.length) {
    toast.showToast('请至少填写一条物料动作数量')
    return
  }

  materialActionSubmitting.value = true
  try {
    await workOrderApi.submitMaterialAction({
      orderId: workOrder.value.id,
      actionType: currentMaterialActionType.value,
      remark: displayText(materialActionForm.remark, '') || undefined,
      items,
    })
    toast.showSuccessToast(`${materialActionLabel(currentMaterialActionType.value)}登记成功`)
    closeMaterialActionDialog()
    await loadDetail()
  } catch (error) {
    toast.showErrorToast(error?.message || `${materialActionLabel(currentMaterialActionType.value)}登记失败`)
  } finally {
    materialActionSubmitting.value = false
  }
}

function firstEnabledAbnormalActionType() {
  const item = abnormalActionOptions.value.find((option) => !option.disabled)
  return item?.value || ''
}

function openAbnormalActionDialog() {
  if (!workOrder.value.id) {
    toast.showToast('未获取到工单ID')
    return
  }
  currentAbnormalActionType.value = firstEnabledAbnormalActionType()
  abnormalActionForm.requestReason = ''
  abnormalActionPopup.value?.open?.('bottom')
}

function closeAbnormalActionDialog() {
  abnormalActionPopup.value?.close?.()
}

function closeRepairFlowDialog() {
  repairFlowPopup.value?.close?.()
}

function selectAbnormalAction(item) {
  if (!item || item.disabled) {
    toast.showToast(item?.desc || '当前动作不可用')
    return
  }
  currentAbnormalActionType.value = item.value
}

async function submitRescheduleAction() {
  const requestReason = displayText(abnormalActionForm.requestReason, '')
  if (!requestReason.trim()) {
    toast.showToast('请填写重排原因')
    return false
  }
  await workOrderApi.submitRescheduleRequest({
    orderId: workOrder.value.id,
    requestReason: requestReason.trim(),
  })
  toast.showSuccessToast('重排申请已提交')
  return true
}

async function submitRepairAction() {
  await workOrderApi.createRepairFromWorkOrder({
    orderId: workOrder.value.id,
    abnormalStage: 3,
    abnormalType: '扫码整修',
    abnormalDesc: workOrder.value.orderNo ? `由工单 ${workOrder.value.orderNo} 发起的零件级整修单` : '由工单扫码页发起的零件级整修单',
    priority: 1,
    repairLevel: 1,
    remark: '二维码工作台发起整修',
  })
  toast.showSuccessToast('整修单已发起')
  return true
}

async function submitAbnormalAction() {
  const actionType = currentAbnormalActionType.value
  if (!actionType) {
    toast.showToast('当前没有可执行的异常处理动作')
    return
  }
  if (actionType === 'repairProgress') {
    closeAbnormalActionDialog()
    await openRepairFlowDialog()
    return
  }
  if (actionType === 'reschedule') {
    abnormalActionSubmitting.value = true
    try {
      const ok = await submitRescheduleAction()
      if (!ok) return
      closeAbnormalActionDialog()
      await loadDetail()
    } catch (error) {
      toast.showErrorToast(error?.message || '提交重排申请失败')
    } finally {
      abnormalActionSubmitting.value = false
    }
    return
  }

  abnormalActionSubmitting.value = true
  try {
    const ok = await submitRepairAction()
    if (!ok) return
    closeAbnormalActionDialog()
    await loadDetail()
  } catch (error) {
    toast.showErrorToast(error?.message || '异常处理失败')
  } finally {
    abnormalActionSubmitting.value = false
  }
}

async function openRepairFlowDialog() {
  if (!workOrder.value.id || !linkedRepairOrderId.value) {
    toast.showToast('当前工单暂未关联整修单')
    return
  }
  repairFlowDetail.value = {}
  repairFlowPopup.value?.open?.('bottom')
  repairFlowLoading.value = true
  try {
    const res = await workOrderApi.getScanRepairFlow(workOrder.value.id, linkedRepairOrderId.value)
    repairFlowDetail.value = res?.data || {}
  } catch (error) {
    toast.showErrorToast(error?.message || '加载整修进度失败')
  } finally {
    repairFlowLoading.value = false
  }
}

function firstReportableOperation() {
  return activeOperationRows.value[0] ||
    operationExecutionRows.value[0] ||
    activeOperationRows.value.find((row) => operationReference(row)) ||
    operationExecutionRows.value.find((row) => operationReference(row)) ||
    null
}

function operationReference(row = {}) {
  return displayText(
    row.reference ||
      row.actionReference ||
      row.action_reference ||
      row.orderRef ||
      row.order_ref ||
      row.orderReference ||
      row.order_reference,
    ''
  )
}

function buildSelectedReportOrder(row = {}) {
  return {
    ...row,
    reference: operationReference(row),
    gongdanId: displayText(workOrder.value.orderNo, ''),
    projectCode: displayText(workOrder.value.projectNo, ''),
    moldCode: displayText(workOrder.value.moldNo || workOrder.value.moldName, ''),
    partCode: displayText(workOrder.value.partNo || row.partCode || row.part_code, ''),
    processName: displayText(row.operationName || row.processName || row.process_name, ''),
    faceDetail: displayText(row.faceName || row.faceCode || row.faceDetail || row.face_detail, ''),
    scheduledResource: displayText(row.record?.equipmentName || row.scheduledResource || row.scheduled_resource, ''),
    operationplanStatus: displayText(row.operationplanStatus || row.operationplan_status, ''),
    operationStatus: displayText(row.record?.operationStatus || row.record?.operation_status || row.operationStatus || row.operation_status, ''),
    planHours: row.planHours ?? row.plan_hours ?? '',
    quantity: workOrder.value.planQuantity ?? '',
    quantityCompleted: workOrder.value.completedQuantity ?? '',
    startTime: row.startTime ?? row.start_time ?? '',
    endTime: row.endTime ?? row.end_time ?? '',
    progress: row.progress ?? row.record?.progress ?? 0,
  }
}

function sameText(left, right) {
  const leftText = displayText(left, '').toLowerCase()
  const rightText = displayText(right, '').toLowerCase()
  return leftText && rightText && leftText === rightText
}

function matchReportOrder(row, candidates = []) {
  const operationName = row.operationName || row.processName || row.process_name
  const faceName = row.faceName || row.faceCode || row.faceDetail || row.face_detail
  return candidates.find((item) => {
    const candidateOperation = item.operationName || item.operation_name || item.processName || item.process_name
    const candidateFace = item.faceDetail || item.face_detail || item.faceName || item.face_name || item.faceCode || item.face_code
    if (!sameText(operationName, candidateOperation)) return false
    if (!displayText(faceName, '')) return true
    return sameText(faceName, candidateFace)
  }) || candidates.find((item) => {
    const candidateOperation = item.operationName || item.operation_name || item.processName || item.process_name
    return sameText(operationName, candidateOperation)
  })
}

async function resolveReportOrder(row = {}) {
  if (operationReference(row)) return buildSelectedReportOrder(row)
  const orderNo = displayText(workOrder.value.orderNo, '')
  if (!orderNo) return null
  const res = await workReportApi.listDashboardOrders({
    filter: 'all',
    page: 1,
    page_size: 1000,
    q: orderNo,
  })
  const candidates = Array.isArray(res?.data?.rows) ? res.data.rows : []
  const matched = matchReportOrder(row, candidates)
  return matched ? normalizeOrderRow(matched) : null
}

function openProcedureReportDialog() {
  if (!procedureReportRows.value.length) {
    toast.showToast('当前工序缺少报工节点，已打开工序报工列表')
    uni.navigateTo({ url: '/pages/work-report/index' })
    return
  }
  if (procedureReportRows.value.length === 1) {
    selectProcedureReportRow(procedureReportRows.value[0])
    return
  }
  procedureReportPopup.value?.open?.('bottom')
}

function closeProcedureReportDialog() {
  procedureReportPopup.value?.close?.()
}

async function selectProcedureReportRow(row) {
  closeProcedureReportDialog()
  try {
    const reportOrder = await resolveReportOrder(row)
    if (!reportOrder?.reference) {
      toast.showToast('未匹配到该工序报工节点，已打开工序报工列表')
      uni.navigateTo({ url: '/pages/work-report/index' })
      return
    }
    saveSelectedOrder(reportOrder)
    uni.navigateTo({ url: '/pages/work-report/order-detail' })
  } catch (error) {
    toast.showErrorToast(error?.message || '定位工序报工失败')
  }
}

function completePaging(success = true) {
  const rows = pagingRows.value.length > 0 ? pagingRows.value : [{ id: 'detail' }]
  pagingRows.value = rows
  if (!paging.value) return
  if (!success && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError()
    return
  }
  if (typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(rows, true)
    return
  }
  paging.value.complete?.(rows)
}

async function queryDetail() {
  await loadDetail({ fromPaging: true })
}

async function loadDetail(options = {}) {
  const fromPaging = Boolean(options.fromPaging)
  if (!workOrderId.value) {
    toast.showToast('二维码中的工单ID无效')
    loaded.value = true
    loading.value = false
    if (fromPaging) completePaging(true)
    return
  }
  loading.value = true
  let success = false
  try {
    const res = await workOrderApi.getScanDetail(workOrderId.value)
    scanData.value = res?.data || {}
    loaded.value = true
    success = true
  } catch (error) {
    toast.showErrorToast(error?.message || '加载电子工单失败')
    loaded.value = true
  } finally {
    loading.value = false
    if (fromPaging) completePaging(success)
  }
}

async function refreshDetail() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  await loadDetail()
}

function goBack() {
  uni.navigateBack()
}

function goWorkOrderReport() {
  uni.navigateTo({ url: `/pages/work-order-report/detail?id=${encodeURIComponent(workOrderId.value)}` })
}

async function goProcedureReport() {
  openProcedureReportDialog()
}

function goException() {
  openAbnormalActionDialog()
}

onLoad(async (options = {}) => {
  const ok = await authGuard(WORK_ORDER_SCAN_ACCESS_PERMISSIONS)
  if (!ok) return
  workOrderId.value = options.id ? String(options.id) : ''
  nextTick(() => {
    refreshDetail()
  })
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.detail-wrap { width:100%; box-sizing:border-box; padding:20rpx 24rpx 20rpx; }
.page-bottom-space { height:16rpx; }
.header-card, .section-card, .tab-card, .metric-item, .state-card { background:#fff; border:2rpx solid #e5eaf2; border-radius:14rpx; box-shadow:0 8rpx 22rpx rgba(15,23,42,.05); }
.header-card { padding:24rpx; }
.header-top, .section-head, .action-row { display:flex; align-items:center; }
.header-top, .section-head { justify-content:space-between; gap:16rpx; }
.header-main { flex:1; min-width:0; }
.kicker { display:block; font-size:22rpx; color:#47617f; }
.order-no { display:block; margin-top:4rpx; font-size:38rpx; line-height:1.2; font-weight:800; color:#10233f; }
.subtitle { display:block; margin-top:8rpx; font-size:24rpx; color:#334155; line-height:1.35; }
.status-pill { flex-shrink:0; min-height:44rpx; padding:0 16rpx; border-radius:999rpx; background:#64748b; display:flex; align-items:center; gap:8rpx; box-shadow:0 8rpx 16rpx rgba(15,23,42,.12); }
.status-pill text { color:#fff; font-size:22rpx; font-weight:800; line-height:1; white-space:nowrap; }
.status-dot { width:10rpx; height:10rpx; border-radius:999rpx; background:rgba(255,255,255,.92); box-shadow:0 0 0 4rpx rgba(255,255,255,.18); }
.status-pill.primary { background:#2f7df6; }
.status-pill.success { background:#18a058; }
.status-pill.warning { background:#f59e0b; }
.status-pill.orange { background:#ea580c; }
.status-pill.info { background:#64748b; }
.status-pill.muted { background:#94a3b8; }
.action-row { justify-content:flex-end; flex-wrap:wrap; gap:12rpx; margin-top:18rpx; }
.primary-mini, .ghost-mini, .warning-mini, .ghost-btn { height:52rpx; min-height:0; padding:0 18rpx; border-radius:8rpx; font-size:22rpx; font-weight:800; }
.primary-mini { background:#2f7df6; color:#fff; }
.ghost-mini { background:#f8fbff; color:#2f7df6; border:2rpx solid #bfdbfe; }
.warning-mini { background:#fff7ed; color:#c2410c; border:2rpx solid #fed7aa; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.alert-card { margin-top:18rpx; padding:18rpx; border-radius:12rpx; font-size:24rpx; line-height:1.45; }
.alert-card.warning { background:#fffbeb; border:2rpx solid #fde68a; color:#92400e; }
.alert-card.danger { background:#fef2f2; border:2rpx solid #fecaca; color:#b91c1c; }
.metric-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12rpx; margin-top:18rpx; }
.metric-item { min-height:112rpx; padding:18rpx; box-shadow:none; }
.metric-item.wide { grid-column:span 2; }
.metric-label, .summary-label { display:block; font-size:22rpx; color:#64748b; }
.metric-value, .summary-value { display:block; margin-top:8rpx; font-size:30rpx; line-height:1.25; font-weight:800; color:#0f172a; word-break:break-all; }
.tab-card { margin-top:18rpx; padding:0 12rpx; box-shadow:none; }
.tabs { display:flex; align-items:center; overflow:hidden; }
.tab-item { flex:1; min-width:0; height:78rpx; display:flex; align-items:center; justify-content:center; border-bottom:4rpx solid transparent; }
.tab-item text { font-size:24rpx; font-weight:800; color:#334155; }
.tab-item.active { border-bottom-color:#2f7df6; }
.tab-item.active text { color:#2f7df6; }
.section-card { margin-top:18rpx; padding:22rpx; box-shadow:none; }
.section-title { display:block; font-size:28rpx; line-height:1.25; font-weight:800; color:#0f172a; }
.section-count { font-size:22rpx; color:#64748b; }
.material-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:10rpx; }
.material-action-btn { min-width:82rpx; padding:0 12rpx; }
.route-scroll { width:100%; margin-top:20rpx; white-space:nowrap; }
.route-flow { display:flex; align-items:center; min-width:max-content; padding-bottom:2rpx; }
.route-node { min-width:190rpx; height:88rpx; padding:0 18rpx; border-radius:8rpx; border:2rpx solid #dbe3ee; display:flex; align-items:center; margin-right:34rpx; position:relative; background:#fff; }
.route-node::after { content:''; position:absolute; right:-25rpx; width:18rpx; height:2rpx; background:#94a3b8; }
.route-node.last::after { display:none; }
.route-node.active { background:#2f7df6; border-color:#2f7df6; }
.route-node.active .route-index { background:#fff; color:#2f7df6; }
.route-node.active .route-name, .route-node.active .route-desc { color:#fff; }
.route-index { flex-shrink:0; width:42rpx; height:42rpx; border-radius:999rpx; background:#eaf2ff; color:#2f7df6; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:800; }
.route-copy { min-width:0; margin-left:12rpx; }
.route-name { display:block; max-width:130rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:24rpx; font-weight:800; color:#0f172a; }
.route-desc { display:block; margin-top:4rpx; font-size:21rpx; color:#64748b; }
.route-end { width:1rpx; flex-shrink:0; }
.summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border:2rpx solid #e5eaf2; border-radius:10rpx; overflow:hidden; margin-top:20rpx; }
.summary-item { min-height:94rpx; padding:16rpx; background:#fff; border-right:2rpx solid #e5eaf2; border-bottom:2rpx solid #e5eaf2; }
.summary-item:nth-child(2n) { border-right:none; }
.summary-item:nth-last-child(-n+2) { border-bottom:none; }
.table-scroll { width:100%; margin-top:20rpx; }
.data-table { min-width:1500rpx; border-left:2rpx solid #e5eaf2; border-top:2rpx solid #e5eaf2; }
.table-row { display:grid; grid-template-columns:120rpx 130rpx 130rpx 170rpx 150rpx 110rpx 110rpx 130rpx 150rpx 240rpx; }
.table-row > text, .table-row > .table-cell { min-height:62rpx; padding:14rpx 10rpx; border-right:2rpx solid #e5eaf2; border-bottom:2rpx solid #e5eaf2; font-size:22rpx; color:#334155; text-align:center; box-sizing:border-box; }
.table-head > text { background:#f8fafc; font-weight:800; color:#0f172a; }
.status-cell-wrap { display:flex; align-items:center; justify-content:center; }
.operation-status-tag { min-width:76rpx; height:38rpx; padding:0 14rpx; border:2rpx solid transparent; border-radius:999rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; white-space:nowrap; }
.operation-status-tag text { font-size:21rpx; line-height:1; font-weight:800; }
.operation-status-tag.status-primary { background:#eaf2ff; border-color:#bfdbfe; color:#2f7df6; }
.operation-status-tag.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.operation-status-tag.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.operation-status-tag.status-orange { background:#fff7ed; border-color:#fed7aa; color:#ea580c; }
.operation-status-tag.status-muted, .operation-status-tag.status-info { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.info-grid { margin-top:18rpx; border:2rpx solid #e5eaf2; border-radius:10rpx; overflow:hidden; }
.info-item { display:grid; grid-template-columns:180rpx minmax(0,1fr); border-bottom:2rpx solid #e5eaf2; }
.info-item:last-child { border-bottom:none; }
.info-item text { padding:16rpx; font-size:23rpx; line-height:1.35; }
.info-item text:first-child { background:#f8fafc; font-weight:800; color:#475569; }
.info-item text:last-child { color:#0f172a; word-break:break-all; }
.empty-box { min-height:120rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.state-card { min-height:360rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24rpx; }
.state-title { margin-top:12rpx; font-size:28rpx; font-weight:800; color:#334155; }
.state-btn { margin-top:20rpx; min-width:160rpx; }
.list-card { margin-top:16rpx; padding:18rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #e5eaf2; }
.list-card.warning-list { background:#fff7ed; border-color:#fed7aa; }
.list-title { display:block; font-size:26rpx; font-weight:800; color:#0f172a; }
.list-subtitle, .list-meta { display:block; margin-top:8rpx; font-size:22rpx; line-height:1.4; color:#64748b; }
.popup-panel { max-height:86vh; box-sizing:border-box; padding:28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom)); overflow-y:auto; border-radius:24rpx 24rpx 0 0; background:#fff; }
.popup-head, .popup-actions, .line-head, .line-control { display:flex; align-items:center; }
.popup-head { justify-content:space-between; gap:16rpx; }
.popup-title { display:block; font-size:32rpx; font-weight:800; color:#0f172a; }
.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; color:#64748b; }
.popup-close { flex-shrink:0; width:64rpx; height:64rpx; margin:0; padding:0; border:0; border-radius:14rpx; display:flex; align-items:center; justify-content:center; background:#f8fafc; }
.action-type-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10rpx; margin-top:22rpx; }
.type-btn { height:62rpx; margin:0; padding:0 8rpx; border-radius:10rpx; border:2rpx solid #dbe3ee; background:#f8fafc; color:#334155; font-size:24rpx; font-weight:800; }
.type-btn.active { border-color:#2f7df6; background:#eaf2ff; color:#2f7df6; }
.abnormal-action-list { margin-top:22rpx; display:grid; grid-template-columns:1fr; gap:14rpx; }
.abnormal-action-card { min-height:104rpx; margin:0; padding:18rpx 20rpx; border-radius:14rpx; border:2rpx solid #e5eaf2; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; text-align:left; }
.abnormal-action-card.active { border-color:#f59e0b; background:#fff7ed; }
.abnormal-action-card.disabled { opacity:.48; }
.abnormal-action-main { flex:1; min-width:0; padding-right:18rpx; }
.abnormal-action-title { display:block; font-size:28rpx; line-height:1.25; font-weight:800; color:#0f172a; }
.abnormal-action-card.active .abnormal-action-title { color:#c2410c; }
.abnormal-action-hint { display:block; margin-top:8rpx; font-size:22rpx; line-height:1.35; color:#7c8898; word-break:break-all; }
.abnormal-action-desc { flex-shrink:0; max-width:160rpx; padding:8rpx 14rpx; border-radius:999rpx; background:#eef2f7; color:#64748b; font-size:21rpx; line-height:1.2; font-weight:800; text-align:center; }
.abnormal-action-card.active .abnormal-action-desc { background:#fed7aa; color:#c2410c; }
.abnormal-confirm { color:#c2410c; border-color:#fed7aa; }
.repair-flow-panel { max-height:82vh; }
.repair-summary-card { margin-top:22rpx; padding:20rpx; border-radius:14rpx; border:2rpx solid #dbeafe; background:#eff6ff; }
.repair-no { display:block; font-size:30rpx; line-height:1.25; font-weight:800; color:#0f172a; word-break:break-all; }
.repair-meta { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.4; color:#475569; word-break:break-all; }
.repair-step-card { position:relative; margin-top:16rpx; padding:18rpx 18rpx 18rpx 74rpx; border-radius:14rpx; border:2rpx solid #e5eaf2; background:#fff; }
.repair-step-index { position:absolute; left:18rpx; top:20rpx; width:34rpx; height:34rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#2f7df6; color:#fff; font-size:20rpx; font-weight:800; }
.repair-step-title { display:block; font-size:25rpx; line-height:1.3; font-weight:800; color:#0f172a; }
.repair-step-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#475569; word-break:break-all; }
.repair-step-time { display:block; margin-top:8rpx; font-size:21rpx; color:#94a3b8; }
.popup-field { margin-top:20rpx; }
.popup-field.compact { margin-top:14rpx; }
.field-label { display:block; margin-bottom:10rpx; font-size:23rpx; font-weight:700; color:#475569; }
.popup-empty { margin-top:18rpx; border:2rpx dashed #dbe3ee; border-radius:12rpx; }
.procedure-face-card { margin-top:18rpx; padding:18rpx; border-radius:14rpx; border:2rpx solid #e5eaf2; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.procedure-face-card:active { border-color:#2f7df6; background:#eaf2ff; }
.procedure-face-main { flex:1; min-width:0; }
.procedure-face-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#10233f; word-break:break-all; }
.procedure-face-subtitle { display:block; margin-top:6rpx; font-size:23rpx; line-height:1.4; color:#64748b; word-break:break-all; }
.material-line-card { margin-top:18rpx; padding:18rpx; border-radius:14rpx; border:2rpx solid #e5eaf2; background:#f8fafc; }
.line-head { justify-content:space-between; gap:14rpx; }
.line-main { flex:1; min-width:0; }
.line-title { display:block; font-size:26rpx; font-weight:800; color:#0f172a; word-break:break-all; }
.line-subtitle, .line-meta { display:block; margin-top:8rpx; font-size:22rpx; line-height:1.4; color:#64748b; word-break:break-all; }
.line-limit { flex-shrink:0; max-width:210rpx; padding:8rpx 12rpx; border-radius:999rpx; background:#eaf2ff; color:#2f7df6; font-size:21rpx; font-weight:800; }
.line-control { justify-content:space-between; gap:16rpx; margin-top:16rpx; }
.line-control .field-label { margin-bottom:0; }
.popup-actions { gap:14rpx; margin-top:24rpx; }
.popup-action { flex:1; min-width:0; height:76rpx; display:flex; align-items:center; justify-content:center; }
.primary-action { color:#fff; font-size:26rpx; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.header-top, .section-head, .action-row, .material-actions, .popup-head, .popup-actions, .line-head, .line-control, .status-pill { gap:0; }
.header-top > * + *, .section-head > * + *, .action-row > * + *, .material-actions > * + *, .popup-head > * + *, .popup-actions > * + *, .line-head > * + *, .line-control > * + *, .status-pill > * + * { margin-left:12rpx; }
.status-pill > * + * { margin-left:8rpx; }
.action-type-grid { gap:0; }
.action-type-grid > *:not(:nth-child(4n + 1)) { margin-left:10rpx; }
.abnormal-action-list { gap:0; }
.abnormal-action-list > * + * { margin-top:14rpx; }
.abnormal-action-card { gap:0; }
.abnormal-action-card > * + * { margin-left:18rpx; }
/* #endif */

/* #ifdef APP-PLUS */
/* App端弹窗内gap支持不稳定，统一用margin补齐弹窗间距。 */
.popup-panel,.sheet,.selector-sheet,.detail-panel,.form-panel,.filter-panel,.option-panel { box-sizing:border-box; }
.popup-head,.sheet-head,.selector-head,.panel-head,.detail-card-head,.line-head,.line-control,.option-row,.picker-query,.inventory-query,.overview-card { gap:0; }
.popup-head > * + *,.sheet-head > * + *,.selector-head > * + *,.panel-head > * + *,.detail-card-head > * + *,.line-head > * + *,.line-control > * + *,.option-row > * + *,.picker-query > * + *,.inventory-query > * + *,.overview-card > * + * { margin-left:14rpx; }
.popup-head > view,.sheet-head > view,.selector-head > view,.panel-head > view { flex:1; min-width:0; }
.popup-close,.sheet-close { flex-shrink:0; }
.field-grid,.filter-field-grid,.detail-grid,.detail-line-grid,.two-col,.query-grid,.form-grid,.choice-grid,.popup-stats,.preview-detail-grid,.message-notice-grid,.notice-mini-grid { display:flex; flex-wrap:wrap; gap:0; }
.field-grid > view,.filter-field-grid > view,.detail-grid > view,.detail-line-grid > view,.two-col > view,.query-grid > view,.form-grid > view,.choice-grid > view,.popup-stats > view,.preview-detail-grid > view,.message-notice-grid > view,.notice-mini-grid > view { width:48%; margin-right:4%; margin-bottom:14rpx; box-sizing:border-box; }
.field-grid > view:nth-child(2n),.filter-field-grid > view:nth-child(2n),.detail-grid > view:nth-child(2n),.detail-line-grid > view:nth-child(2n),.two-col > view:nth-child(2n),.query-grid > view:nth-child(2n),.form-grid > view:nth-child(2n),.choice-grid > view:nth-child(2n),.popup-stats > view:nth-child(2n),.preview-detail-grid > view:nth-child(2n),.message-notice-grid > view:nth-child(2n),.notice-mini-grid > view:nth-child(2n) { margin-right:0; }
.field-grid > .wide,.filter-field-grid > .wide,.detail-grid > .wide,.detail-line-grid > .wide,.two-col > .wide,.query-grid > .wide,.form-grid > .wide,.choice-grid > .wide,.detail-item.wide,.field-block.wide { width:100%; margin-right:0; }
.field-block,.detail-item,.filter-field,.query-field { min-width:0; }
.filter-actions,.form-actions,.confirm-actions,.popup-actions,.sheet-actions,.bottom-actions,.detail-actions,.notice-actions,.approval-actions { gap:0; }
.filter-actions > * + *,.form-actions > * + *,.confirm-actions > * + *,.popup-actions > * + *,.sheet-actions > * + *,.bottom-actions > * + *,.detail-actions > * + *,.notice-actions > * + *,.approval-actions > * + * { margin-left:14rpx; }
.selector-search,.picker-search { margin-top:16rpx; }
.selector-list > view + view,.picker-list > view + view,.option-list > view + view,.line-list > view + view,.detail-list > view + view,.notice-list > view + view,.chain-list > view + view,.flow-list > view + view { margin-top:12rpx; }
.selector-item,.picker-option,.option-card,.line-item,.detail-line,.notice-card,.chain-node,.chain-ledger,.flow-card { gap:0; }
.selector-item > * + *,.picker-option > * + *,.option-card > * + *,.line-item > * + *,.detail-line > * + *,.notice-card > * + *,.chain-node > * + *,.chain-ledger > * + *,.flow-card > * + * { margin-left:12rpx; }
.tag-row,.material-meta,.message-meta,.notice-meta { gap:0; }
.tag-row > *,.material-meta > *,.message-meta > *,.notice-meta > * { margin-right:10rpx; margin-bottom:10rpx; }
/* #endif */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
