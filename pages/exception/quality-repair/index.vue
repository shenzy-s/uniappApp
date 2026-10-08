<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="pendingRows"
      class="quality-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :loading-more-enabled="false"
      :hide-empty-view="true"
      @query="queryQualityRows"
      @scrolltolower="handleScrollToLower"
    >
      <view class="page-head">
        <view>
          <text class="page-title">品质异常处理</text>
          <text class="page-subtitle">与 Web 共用同一整修单、状态和操作接口</text>
        </view>
        <button class="head-btn app-refresh-button" :disabled="loading || submitting" @click="refreshPage"><uni-icons type="refreshempty" size="15" color="#ffffff" /><text>刷新</text></button>
      </view>

      <view v-if="!repairId" class="content">
        <view class="card section-head-card">
          <view>
            <text class="section-title">品质处理单</text>
            <text class="section-tip">与 Web 同口径展示全部可见品质处理记录</text>
          </view>
          <text class="count-pill">{{ qualityTotal }}</text>
        </view>
        <view class="card quality-filter-card">
          <view class="quality-filter-item">
            <text class="quality-filter-label">异常环节</text>
            <picker :range="abnormalStageFilterOptions" range-key="label" :value="filterOptionIndex(abnormalStageFilterOptions, qualityFilters.abnormalStage)" @change="selectAbnormalStageFilter">
              <view :class="['quality-filter-picker', qualityFilters.abnormalStage ? 'active' : '']">
                <text>{{ filterOptionLabel(abnormalStageFilterOptions, qualityFilters.abnormalStage, '请选择异常环节') }}</text>
                <text class="quality-filter-arrow">⌄</text>
              </view>
            </picker>
          </view>
          <view class="quality-filter-item">
            <text class="quality-filter-label">状态</text>
            <picker :range="statusFilterOptions" range-key="label" :value="filterOptionIndex(statusFilterOptions, qualityFilters.status)" @change="selectStatusFilter">
              <view :class="['quality-filter-picker', qualityFilters.status ? 'active' : '']">
                <text>{{ filterOptionLabel(statusFilterOptions, qualityFilters.status, '请选择状态') }}</text>
                <text class="quality-filter-arrow">⌄</text>
              </view>
            </picker>
          </view>
          <button v-if="qualityFilters.abnormalStage || qualityFilters.status" class="quality-filter-reset" @click="resetQualityFilters">重置</button>
        </view>
        <view v-if="loadError" class="state-card error"><text>{{ loadError }}</text><button @click="refreshPage">重新加载</button></view>
        <view v-else-if="!pendingRows.length && !loading" class="state-card"><text>当前没有可见的品质处理记录</text></view>
        <view v-else class="pending-list">
          <view v-for="item in pendingRows" :key="item.repairOrderId || item.id || `exception-${item.exceptionId}`" class="pending-card" @click="openPending(item)">
            <view class="pending-head">
              <text>{{ exceptionDisplayNo(item) }}</text>
              <text :class="['status-pill', `status-${repairStatusTag(item)}`]">{{ repairStatusLabel(item) }}</text>
            </view>
            <text class="pending-desc">{{ item.abnormalDesc || '未填写异常描述' }}</text>
            <text v-if="sourceFileText(item)" class="pending-detail">来源文件：{{ sourceFileText(item) }}</text>
            <text v-if="drawingChangeText(item)" class="pending-detail">图纸修改：{{ drawingChangeText(item) }}</text>
            <text v-if="exceptionFactText(item)" class="pending-detail">{{ exceptionFactText(item) }}</text>
            <text v-if="materialText(item)" class="pending-material">材质：{{ materialText(item) }}</text>
            <text v-if="objectSummaryText(item)" class="pending-meta">{{ objectSummaryText(item) }}</text>
            <view class="pending-info-grid">
              <view class="wide"><text>异常环节</text><text>{{ abnormalStageLabel(item.abnormalStage) }}</text></view>
              <view class="wide"><text>当前节点</text><text>{{ nodeLabel(item.currentNode || item.stage) }}</text></view>
              <view><text>责任部门</text><text>{{ item.responsibleDeptName || item.dispatchDeptLabel || '-' }}</text></view>
              <view><text>责任人</text><text>{{ item.responsibleUserName || '-' }}</text></view>
            </view>
          </view>
        </view>
      </view>

      <view v-else class="content">
        <view v-if="loading" class="state-card"><text>正在读取品质处理详情…</text></view>
        <view v-else-if="loadError" class="state-card error">
          <text>{{ loadError }}</text>
          <button @click="loadDetail">重新加载</button>
        </view>
        <template v-else>
          <view class="card hero-card">
            <view class="hero-head">
              <view class="hero-main">
                <text class="hero-no">{{ order.repairNo || `品质单 #${repairId}` }}</text>
                <text class="hero-exception">异常编号：{{ order.exceptionId ? `EX-${order.exceptionId}` : (exceptionId ? `EX-${exceptionId}` : '-') }}</text>
              </view>
              <text :class="['node-pill', isTerminal ? 'terminal' : '']">{{ nodeLabel(order.currentNode) }}</text>
            </view>
            <text class="hero-desc">{{ order.abnormalDesc || context.abnormalDesc || '未填写异常描述' }}</text>
            <view class="object-grid">
              <view><text>项目</text><text>{{ order.projectDisplay || '-' }}</text></view>
              <view><text>模具</text><text>{{ order.moldDisplay || '-' }}</text></view>
              <view><text>零件/工单</text><text>{{ order.partDisplay || '-' }}</text></view>
            </view>
            <view v-if="isUnknownNode" class="readonly-alert">未知节点“{{ order.currentNode || '空' }}”，移动端已进入只读模式，请联系管理员核对流程。</view>
            <view v-else-if="!flow.hasAllowedActions" class="readonly-alert">接口未返回允许操作清单，当前按只读模式展示。</view>
          </view>

          <view class="card">
            <text class="section-title">异常事实与来源</text>
            <view class="info-grid">
              <view class="info-item"><text>异常原因</text><text>{{ linkedException.description || linkedException.abnormalDesc || linkedException.abnormal_desc || order.abnormalDesc || '-' }}</text></view>
              <view class="info-item"><text>来源模块</text><text>{{ linkedException.sourceModule || linkedException.source_module || linkedException.sourceType || linkedException.source_type || '-' }}</text></view>
              <view class="info-item"><text>来源单据</text><text>{{ sourceDocumentText }}</text></view>
              <view class="info-item"><text>关联工单</text><text>{{ linkedException.workId || linkedException.work_id || linkedException.workOrderId || linkedException.work_order_id || '-' }}</text></view>
            </view>
          </view>

          <view class="card">
            <text class="section-title">流程进度</text>
            <text class="section-tip">当前节点与允许操作均来自服务端刷新结果</text>
            <view class="flow-track">
              <view v-for="step in flowSteps" :key="step.key" :class="['flow-step', step.state]">
                <view class="flow-dot">{{ step.state === 'done' ? '✓' : step.index }}</view>
                <view><text>{{ step.label }}</text><text>{{ step.note }}</text></view>
              </view>
            </view>
          </view>

          <view class="card">
            <text class="section-title">分发与责任</text>
            <view class="info-grid">
              <view class="info-item"><text>上报部门</text><text>{{ order.reporterDeptName || context.reporterDeptName || '-' }}</text></view>
              <view class="info-item"><text>上报人</text><text>{{ order.reporterUserName || context.reporterUserName || '-' }}</text></view>
              <view class="info-item"><text>执行方式</text><text>{{ executionModeLabel(order.dispatchPlan?.executionMode) }}</text></view>
              <view class="info-item"><text>责任部门</text><text>{{ order.responsibleDeptName || '-' }}</text></view>
            </view>
            <view v-if="order.dispatchAssignees.length" class="assignee-list">
              <view v-for="item in order.dispatchAssignees" :key="`${item.deptKey}-${item.userId}`" class="sub-card">
                <view class="sub-head"><text>{{ item.deptLabel || deptLabel(item.deptKey) }}</text><text>{{ item.userName || `用户${item.userId}` }}</text></view>
                <text class="sub-content">{{ item.solutionContent || '尚未提交解决方法' }}</text>
              </view>
            </view>
            <view v-if="order.supplierCollaboration" class="sub-card external-card">
              <view class="sub-head"><text>外部协同</text><text>{{ order.supplierCollaboration.supplierName || '-' }}</text></view>
              <text class="sub-content">{{ order.supplierCollaboration.orderNo || '-' }} · {{ order.supplierCollaboration.stage || order.supplierCollaboration.status || '-' }}</text>
            </view>
          </view>

          <view class="card">
            <text class="section-title">处理结论</text>
            <view class="result-row"><text>解决方法</text><text>{{ order.solutionContent || context.solutionContent || '-' }}</text></view>
            <view class="result-row"><text>上报方意见</text><text>{{ order.reporterConfirmComment || '-' }}</text></view>
            <view class="result-row"><text>最终结果</text><text>{{ order.handlingResult || '-' }}</text></view>
            <view class="result-row"><text>扣款</text><text>{{ deductionText }}</text></view>
          </view>

          <view class="card">
            <text class="section-title">附件</text>
            <view v-if="allAttachments.length" class="attachment-list">
              <button v-for="(item, index) in allAttachments" :key="`${item.url}-${index}`" class="attachment-btn" @click="openAttachment(item)">{{ item.name || `附件${index + 1}` }}</button>
            </view>
            <text v-else class="empty-text">暂无可预览附件</text>
          </view>

          <view class="card">
            <text class="section-title">全部处理记录</text>
            <view v-if="flow.actions.length" class="timeline">
              <view v-for="(item, index) in flow.actions" :key="`${item.actionCode}-${item.createdAt}-${index}`" class="timeline-item">
                <view class="timeline-dot"></view>
                <view class="timeline-body">
                  <view><text>{{ item.actionName || actionLabel(item.actionCode) }}</text><text>{{ formatTime(item.createdAt) }}</text></view>
                  <text>{{ item.actionContent || '-' }}</text>
                  <text>{{ item.operatorName || '系统' }}</text>
                </view>
              </view>
            </view>
            <text v-else class="empty-text">暂无处理记录</text>
          </view>

          <view v-if="visibleActions.length" class="action-card">
            <button v-if="canAct('quality_dispatch')" class="action-btn primary" :disabled="submitting" @click="openDispatch">品质分发</button>
            <button v-if="canAct('quality_solution')" class="action-btn primary" :disabled="submitting" @click="openSimpleForm('solution')">填写解决方法</button>
            <button v-if="canAct('quality_reporter_confirm')" class="action-btn success" :disabled="submitting" @click="openConfirm(true)">确认可用</button>
            <button v-if="canAct('quality_reporter_confirm')" class="action-btn warning" :disabled="submitting" @click="openConfirm(false)">退回方案</button>
            <button v-if="canAct('quality_remind_confirm')" class="action-btn plain" :disabled="submitting" @click="remindReporter">提醒确认</button>
            <button v-if="canAct('quality_archive')" class="action-btn success" :disabled="submitting" @click="openClosure('archive')">品质归档</button>
            <button v-if="canAct('quality_direct_close')" class="action-btn danger" :disabled="submitting" @click="openClosure('close')">关闭品质单</button>
          </view>
          <view v-else class="readonly-footer">当前用户在此节点无可执行操作</view>
        </template>
      </view>
      <view class="safe-space"></view>
    </z-paging>

    <uni-popup ref="actionPopup" type="bottom" :is-mask-click="!submitting && !uploading" @change="handleActionPopupChange">
      <view v-if="activeForm" class="sheet">
        <view class="sheet-head"><view><text>{{ formTitle }}</text><text>{{ formSubtitle }}</text></view><button @click="closeForm">×</button></view>
        <scroll-view class="sheet-body" scroll-y>
          <template v-if="activeForm === 'dispatch'">
            <text class="field-label">执行方式 *</text>
            <picker :range="compatibleExecutionModeOptions" range-key="label" :value="executionModeIndex" @change="selectExecutionMode">
              <view class="picker-field">{{ executionModeLabel(dispatchForm.executionMode) }}</view>
            </picker>
            <view class="toolbar">
              <button @click="addInternalNode">+ 内部人员</button>
              <button :disabled="hasExternal('supplier')" @click="addExternalNode('supplier')">+ 供应商</button>
              <button :disabled="hasExternal('processor')" @click="addExternalNode('processor')">+ 加工方</button>
            </view>
            <view v-for="(node, index) in dispatchForm.nodes" :key="node.id" class="form-card">
              <view class="form-card-head"><text>{{ node.kind === 'internal' ? `内部节点 ${index + 1}` : `${node.externalType === 'processor' ? '加工方' : '供应商'}协同` }}</text><button @click="removeNode(node.id)">删除</button></view>
              <template v-if="node.kind === 'internal'">
                <text class="field-label">责任部门 *</text>
                <picker :range="deptOptions" range-key="label" @change="selectDept(node, $event)"><view class="picker-field">{{ deptLabel(node.deptKey) || '请选择责任部门' }}</view></picker>
                <text class="field-label">处理人 *</text>
                <picker :range="deptUsers[node.id] || []" range-key="displayName" @change="selectUser(node, $event)"><view class="picker-field">{{ selectedUserLabel(node) || (userLoading[node.id] ? '正在加载…' : '请选择处理人') }}</view></picker>
              </template>
              <template v-else>
                <text class="field-label">关联业务单 *</text>
                <picker :range="externalOrders(node)" range-key="displayLabel" @change="selectExternalOrder(node, $event)"><view class="picker-field">{{ selectedOrderLabel(node) || '请选择业务单' }}</view></picker>
                <text class="field-label">异常物料明细 *</text>
                <checkbox-group class="line-list" @change="selectExternalLines(node, $event)">
                  <label v-for="line in selectedOrderLines(node)" :key="line.purchaseOrderDetailId"><checkbox :value="String(line.purchaseOrderDetailId)" :checked="node.purchaseOrderDetailIds.includes(Number(line.purchaseOrderDetailId))" /><text>{{ lineLabel(line) }}</text></label>
                </checkbox-group>
                <text v-if="!selectedOrderLines(node).length" class="empty-text">请先选择业务单</text>
              </template>
            </view>
            <text class="field-label">分发说明</text>
            <textarea v-model="dispatchForm.comment" class="textarea" placeholder="选填" />
            <text class="field-label">分发附件</text>
            <view class="upload-list"><view v-for="(item, index) in dispatchForm.attachments" :key="`${item.url}-${index}`"><text>{{ item.name || item.fileName }}</text><button @click="removeActionAttachment('dispatch', index)">删除</button></view></view>
            <button class="upload-btn" :disabled="uploading" @click="chooseActionAttachment('dispatch')">{{ uploading ? '上传中…' : '+ 上传附件' }}</button>
          </template>

          <template v-else-if="activeForm === 'solution'">
            <text class="field-label">解决方法 *</text>
            <textarea v-model="solutionForm.solutionContent" class="textarea tall" placeholder="请输入解决方法" />
            <text class="field-label">补充说明</text>
            <textarea v-model="solutionForm.comment" class="textarea" placeholder="选填" />
            <text class="field-label">方案附件</text>
            <view class="upload-list"><view v-for="(item, index) in solutionForm.attachments" :key="`${item.url}-${index}`"><text>{{ item.name || item.fileName }}</text><button @click="removeActionAttachment('solution', index)">删除</button></view></view>
            <button class="upload-btn" :disabled="uploading" @click="chooseActionAttachment('solution')">{{ uploading ? '上传中…' : '+ 上传附件' }}</button>
          </template>

          <template v-else-if="activeForm === 'confirm'">
            <view :class="['decision-banner', confirmForm.usable ? 'usable' : 'reject']">{{ confirmForm.usable ? '确认当前解决方案可用' : '退回当前解决方案' }}</view>
            <text class="field-label">确认意见</text>
            <textarea v-model="confirmForm.comment" class="textarea" placeholder="选填" />
            <text class="field-label">确认附件</text>
            <view class="upload-list"><view v-for="(item, index) in confirmForm.attachments" :key="`${item.url}-${index}`"><text>{{ item.name || item.fileName }}</text><button @click="removeActionAttachment('confirm', index)">删除</button></view></view>
            <button class="upload-btn" :disabled="uploading" @click="chooseActionAttachment('confirm')">{{ uploading ? '上传中…' : '+ 上传附件' }}</button>
          </template>

          <template v-else-if="activeForm === 'archive' || activeForm === 'close'">
            <text class="field-label">最终处理结果 *</text>
            <textarea v-model="closureForm.handlingResult" class="textarea tall" placeholder="请输入最终处理结果" />
            <text class="field-label">{{ activeForm === 'archive' ? '归档说明' : '关闭原因' }} *</text>
            <textarea v-model="closureForm.comment" class="textarea" :placeholder="activeForm === 'archive' ? '请输入归档说明' : '请输入关闭原因'" />
            <text class="field-label">影响金额</text>
            <input v-model="closureForm.impactAmount" class="input" type="digit" placeholder="选填，不能小于 0" />
            <text class="field-label">是否扣款</text>
            <view class="segmented"><button :class="closureForm.deductionRequired === 0 ? 'active' : ''" @click="closureForm.deductionRequired = 0">不扣款</button><button :class="closureForm.deductionRequired === 1 ? 'active danger-choice' : ''" @click="closureForm.deductionRequired = 1">扣款</button></view>
            <template v-if="closureForm.deductionRequired === 1"><text class="field-label">扣款金额 *</text><input v-model="closureForm.deductionAmount" class="input" type="digit" placeholder="必须大于 0" /></template>
            <text class="field-label">附件</text>
            <view class="upload-list"><view v-for="(item, index) in closureForm.attachments" :key="`${item.url}-${index}`"><text>{{ item.name || item.fileName }}</text><button @click="removeUpload(index)">删除</button></view></view>
            <button class="upload-btn" :disabled="uploading" @click="chooseClosureAttachment">{{ uploading ? '上传中…' : '+ 上传附件' }}</button>
          </template>
        </scroll-view>
        <view class="sheet-footer"><button class="cancel-btn" :disabled="submitting" @click="closeForm">取消</button><button class="submit-btn" :disabled="submitting || uploading" @click="submitActiveForm">{{ submitting ? '提交中…' : '确认提交' }}</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { BASE_URL, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { exceptionApi } from '../api/quality/exception'
import {
  qualityLineHasReportedException,
  normalizeQualityOrder,
  repairApi,
  qualityRepairApi,
  qualitySelectableExternalLines,
  resolveQualityExternalDefaults,
} from '../api/quality/repair'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../../utils/repairNavigation'
import {
  QUALITY_STAGE_ATTACHMENT_EXTENSIONS,
  chooseFilesCompat,
  fileExtensionAllowed,
  filePickerErrorMessage,
  isFilePickerCancel,
  normalizeChosenFiles
} from '../utils/filePickerCompat'

const KNOWN_NODES = [
  'pending_quality_dispatch', 'pending_solution', 'pending_parallel_processing',
  'pending_supplier_collaboration', 'pending_supplier_reply', 'pending_buyer_confirmation',
  'pending_supplier_ack', 'pending_procurement_review', 'pending_procurement_archive',
  'pending_reporter_confirm', 'pending_quality_archive', 'archive', 'archived', 'closed',
]
const QUALITY_ROLES = ['quality_user', 'quality', 'qc', 'qc_user', 'inspector', 'entrust_quality_user', 'admin']
const QUALITY_ACTIONS = ['quality_dispatch', 'quality_remind_confirm', 'quality_archive', 'quality_direct_close']
const deptOptions = [
  { label: '设计', value: 'design' }, { label: '采购', value: 'purchase' },
  { label: '排产', value: 'scheduling' }, { label: '仓库', value: 'warehouse' },
  { label: '装配', value: 'assembly' },
]
const abnormalStageFilterOptions = [
  { label: '全部异常环节', value: '' },
  { label: '设计异常', value: 1 }, { label: '采购异常', value: 2 },
  { label: '加工异常', value: 3 }, { label: '装配异常', value: 4 },
  { label: '试模异常', value: 5 }, { label: '工艺改善', value: 6 },
  { label: '委外异常', value: 7 },
]
const statusFilterOptions = [
  { label: '全部状态', value: '' },
  { label: '草稿', value: 1 }, { label: '待审批', value: 2 },
  { label: '整改中', value: 3 }, { label: '待验收', value: 4 },
  { label: '已完成', value: 5 }, { label: '已关闭', value: 6 },
]
const executionModeOptions = [
  { label: '仅内部处理', value: 'internal_only' },
  { label: '仅外部协同', value: 'supplier_only' },
  { label: '内部处理后外部协同', value: 'internal_then_supplier' },
  { label: '外部协同后内部处理', value: 'supplier_then_internal' },
  { label: '内部与外部并行', value: 'parallel' },
]

const toast = useToast()
const paging = ref(null)
const repairId = ref('')
const repairNo = ref('')
const exceptionId = ref('')
const autoOpen = ref(false)
const loading = ref(false)
const refreshing = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const ensuringExceptionId = ref('')
const loadError = ref('')
const initialized = ref(false)
const pendingRows = ref([])
const qualityTotal = ref(0)
const qualityPageNum = ref(1)
const qualityPageSize = 20
const qualityHasMore = ref(true)
const qualityLimitReached = ref(false)
const loadingMore = ref(false)
const qualityFilters = reactive({ abnormalStage: '', status: '' })
const flow = reactive({ repairOrder: {}, actions: [], availableActions: [], hasAllowedActions: false })
const context = reactive({ supplierOrders: [], attachments: [] })
const linkedException = reactive({})
const activeForm = ref('')
const actionPopup = ref(null)
const deptUsers = reactive({})
const userLoading = reactive({})
let nodeSeed = 0
let qualityListRequestSeed = 0
let pendingMetadataById = new Map()

const dispatchForm = reactive({ nodes: [], executionMode: 'internal_only', comment: '', attachments: [] })
const solutionForm = reactive({ solutionContent: '', comment: '', attachments: [] })
const confirmForm = reactive({ usable: true, comment: '', attachments: [] })
const closureForm = reactive({ handlingResult: '', comment: '', impactAmount: '', deductionRequired: 0, deductionAmount: '', attachments: [], idempotencyKey: '' })

const order = computed(() => flow.repairOrder || {})
const isUnknownNode = computed(() => !KNOWN_NODES.includes(String(order.value.currentNode || '')))
const isTerminal = computed(() => ['archive', 'archived', 'closed'].includes(String(order.value.currentNode || '')))
const allAttachments = computed(() => {
  const actionAttachments = (flow.actions || []).reduce((rows, item) => rows.concat(item.attachments || []), [])
  const rows = [...(context.attachments || []), ...(order.value.attachments || []), ...actionAttachments]
  const seen = new Set()
  return rows.filter((item) => item?.url && !seen.has(item.url) && seen.add(item.url))
})
const compatibleExecutionModeOptions = computed(() => {
  const hasInternal = dispatchForm.nodes.some((item) => item.kind === 'internal')
  const hasExternal = dispatchForm.nodes.some((item) => item.kind === 'external')
  if (hasInternal && hasExternal) return executionModeOptions.filter((item) => ['internal_then_supplier', 'supplier_then_internal', 'parallel'].includes(item.value))
  if (hasExternal) return executionModeOptions.filter((item) => item.value === 'supplier_only')
  return executionModeOptions.filter((item) => item.value === 'internal_only')
})
const executionModeIndex = computed(() => Math.max(0, compatibleExecutionModeOptions.value.findIndex((item) => item.value === dispatchForm.executionMode)))
const currentProfile = computed(() => uni.getStorageSync(STORAGE_KEY_USER_INFO) || {})
const currentUserId = computed(() => Number(currentProfile.value.userId ?? currentProfile.value.user_id ?? currentProfile.value.id ?? 0))
const currentRoleKeys = computed(() => {
  const profile = currentProfile.value
  const roles = profile.roles ?? profile.roleList ?? profile.role_list ?? []
  return (Array.isArray(roles) ? roles : [roles]).map((item) => String(item?.roleKey ?? item?.role_key ?? item ?? '').trim().toLowerCase()).filter(Boolean)
})
const isQualityActor = computed(() => Boolean(currentProfile.value.admin) || currentUserId.value === 1 || currentRoleKeys.value.some((key) => QUALITY_ROLES.includes(key)))
const visibleActions = computed(() => flow.availableActions.filter((action) => canAct(action)))
const deductionText = computed(() => {
  if (order.value.deductionRequired === 1) return `扣款 ${order.value.deductionAmount ?? '-'} 元`
  if (order.value.deductionRequired === 0) return '不扣款'
  return '未确认'
})
const sourceDocumentText = computed(() => {
  const type = linkedException.relatedDocType ?? linkedException.related_doc_type ?? ''
  const no = linkedException.relatedDocNo ?? linkedException.related_doc_no ?? ''
  return [type, no].filter(Boolean).join(' / ') || '-'
})
const formTitle = computed(() => ({ dispatch: '品质分发', solution: '填写解决方法', confirm: '方案确认', archive: '品质归档', close: '关闭品质异常处理单' }[activeForm.value] || '品质处理'))
const formSubtitle = computed(() => activeForm.value === 'dispatch' ? '按 Web 字段选择内部与外部处理节点' : '提交后将重新读取服务端最新状态')
const flowSteps = computed(() => {
  const node = String(order.value.currentNode || '')
  const sequence = ['pending_quality_dispatch', 'processing', 'pending_reporter_confirm', 'pending_quality_archive', 'archive']
  const rank = node === 'pending_quality_dispatch' ? 0
    : ['pending_solution', 'pending_parallel_processing', 'pending_supplier_collaboration'].includes(node) ? 1
      : node === 'pending_reporter_confirm' ? 2 : node === 'pending_quality_archive' ? 3 : ['archive', 'archived', 'closed'].includes(node) ? 4 : -1
  return sequence.map((key, index) => ({ key, index: index + 1, label: key === 'processing' ? '责任处理' : nodeLabel(key), note: index === rank ? '当前节点' : index < rank ? '已完成' : '未开始', state: index === rank ? 'current' : index < rank ? 'done' : 'pending' }))
})

onLoad(async (options = {}) => {
  const ok = await authGuard(['system:repair:list', 'production:exception:list', 'exception:list', 'ai:procurementConversation:qualityUser'])
  if (!ok) return
  repairId.value = String(options.repairId || options.repair_order_id || options.id || '')
  repairNo.value = String(options.repairNo || options.repair_no || options.businessNo || '')
  exceptionId.value = String(options.exceptionId || options.exception_id || '')
  autoOpen.value = String(options.autoOpen || options.auto_open || '') === '1'
  initialized.value = true
  if (!repairId.value && repairNo.value) {
    const located = await resolveRepairIdByNo()
    if (!located) return
  }
  await refreshPage()
})

onShow(() => {
  if (initialized.value && !loading.value && repairId.value) loadDetail(false)
})

function text(value) { return value == null ? '' : String(value).trim() }
function positiveNumber(value) { const parsed = Number(value); return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined }
function nodeLabel(value) {
  return ({ draft: '草稿', approve: '审批', plan_submit: '方案提报', plan_review: '方案评审', process_design: '设计整改', process_purchase: '采购整改', process_machining_simple: '加工整改-简单', process_machining_complex: '加工整改-复杂', process_assembly: '装配整改', process_trial: '试模整改', process_process_improvement: '工艺改善整改', acceptance: '验收', schedule_confirm: '闭环确认', pending_quality_dispatch: '待品质分发', pending_solution: '待责任部门填方案', pending_parallel_processing: '内部与供应商同步处理', pending_supplier_collaboration: '供应商异常协商', pending_supplier_reply: '待供应商回复', pending_buyer_confirmation: '待采购确认', pending_supplier_ack: '待供应商确认', pending_procurement_review: '待采购发起', pending_procurement_archive: '待采购归档', pending_reporter_confirm: '待上报方确认', pending_quality_archive: '待品质归档', archive: '归档', archived: '已归档', closed: '关闭' })[value] || value || '-'
}
function abnormalStageLabel(value) { return ({ 1: '设计异常', 2: '采购异常', 3: '加工异常', 4: '装配异常', 5: '试模异常', 6: '工艺改善', 7: '委外异常' })[Number(value)] || '-' }
function repairStatusLabel(item = {}) {
  if (item.pendingSource === 'exception') return '待品质分发'
  if (isQualityDispatchRow(item)) return qualityDispatchStatusMeta(item.currentNode || item.stage).label
  const status = Number(item.status)
  if (Number.isFinite(status) && status > 0) return ({ 1: '草稿', 2: '待审批', 3: '整改中', 4: '待验收', 5: '已完成', 6: '已关闭' })[status] || String(item.status)
  return ({ pending_dispatch: '整改中', processing: '整改中', archived: '已完成' })[item.processStatus] || '-'
}
function repairStatusTag(item = {}) {
  if (item.pendingSource === 'exception') return 'warning'
  if (isQualityDispatchRow(item)) return qualityDispatchStatusMeta(item.currentNode || item.stage).tag
  return ({ 1: 'info', 2: 'warning', 3: 'primary', 4: 'warning', 5: 'success', 6: 'danger' })[Number(item.status)] || 'info'
}
function isQualityDispatchRow(item = {}) {
  return item.flowType === 'quality_dispatch' || ['pending_quality_dispatch', 'pending_solution', 'pending_parallel_processing', 'pending_supplier_collaboration', 'pending_supplier_reply', 'pending_reporter_confirm', 'pending_quality_archive', 'archive', 'archived', 'closed'].includes(String(item.currentNode || item.stage || ''))
}
function qualityDispatchStatusMeta(currentNode) {
  const node = String(currentNode || '')
  if (node === 'pending_quality_dispatch') return { label: '待处理', tag: 'warning' }
  if (node === 'pending_quality_archive') return { label: '待归档', tag: 'warning' }
  if (node === 'archive' || node === 'archived') return { label: '已完成', tag: 'success' }
  if (node === 'closed') return { label: '已关闭', tag: 'danger' }
  return { label: '处理中', tag: 'primary' }
}
function exceptionDisplayNo(item = {}) {
  return item.repairNo || item.repair_no || item.exceptionNo || item.exception_no || `品质单 #${item.repairOrderId || item.id || '-'}`
}
function sourceFileText(item = {}) {
  const attachment = Array.isArray(item.attachments) ? item.attachments[0] : null
  return item.sourceFileName || item.source_file_name || item.sourceFile || item.source_file || attachment?.name || ''
}
function drawingChangeText(item = {}) {
  return item.drawingChange || item.drawing_change || item.drawingVersion || item.drawing_version || item.drawingNo || item.drawing_no || ''
}
function exceptionFactText(item = {}) {
  const explicit = item.exceptionFact || item.exception_fact || item.exceptionSummary || item.exception_summary
  if (explicit) return String(explicit)
  const part = item.partDisplay || item.partNo || item.part_no
  const description = item.abnormalDesc || item.abnormal_desc
  return part && description ? `零件 ${part} ${description}` : ''
}
function materialText(item = {}) {
  return item.materialName || item.material_name || item.materialNo || item.material_no || ''
}
function objectSummaryText(item = {}) {
  const values = [item.moldDisplay || item.moldNo || item.mold_no, item.partDisplay || item.partNo || item.part_no].filter(Boolean)
  if (values.length) return values.join(' / ')
  return item.projectDisplay || item.projectNo || item.project_no || ''
}
function actionLabel(value) { return ({ quality_dispatch: '品质分发', quality_solution: '提交解决方法', quality_reporter_confirm: '方案确认', quality_remind_confirm: '提醒确认', quality_archive: '品质归档', quality_direct_close: '品质关单' })[value] || value || '处理记录' }
function executionModeLabel(value) { return ({ internal_only: '仅内部处理', supplier_only: '仅外部协同', internal_then_supplier: '内部后外部', supplier_then_internal: '外部后内部', parallel: '内外并行' })[value] || value || '未分发' }
function deptLabel(value) { return deptOptions.find((item) => item.value === value)?.label || value || '' }
function formatTime(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '-' }
function filterOptionIndex(options, value) { return Math.max(0, options.findIndex((item) => item.value === value)) }
function filterOptionLabel(options, value, placeholder) { return options.find((item) => item.value === value && item.value)?.label || placeholder }
function selectAbnormalStageFilter(event) {
  qualityFilters.abnormalStage = abnormalStageFilterOptions[Number(event.detail.value)]?.value || ''
  reloadQualityList()
}
function selectStatusFilter(event) {
  qualityFilters.status = statusFilterOptions[Number(event.detail.value)]?.value || ''
  reloadQualityList()
}
function resetQualityFilters() {
  qualityFilters.abnormalStage = ''
  qualityFilters.status = ''
  reloadQualityList()
}

async function refreshPage() {
  if (repairId.value) {
    await loadDetail(false)
    return
  }
  if (paging.value?.reload) {
    paging.value.reload()
    return
  }
  await loadPending(true)
}

function reloadQualityList() {
  if (paging.value?.reload) {
    paging.value.reload()
  } else {
    loadPending(true)
  }
}

async function queryQualityRows() {
  const rows = await loadPending(true)
  if (rows === null) {
    paging.value?.completeByError?.()
    return
  }
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(rows, qualityTotal.value)
  } else {
    paging.value?.complete?.(rows)
  }
}

function handleScrollToLower() {
  // Keep the legacy hook for callers that still emit scrolltolower. Normal
  // refresh and list state are owned by z-paging.
  if (!repairId.value && qualityHasMore.value) loadPending(false)
}

async function loadPending(reset = true) {
  if (!reset || loading.value) return pendingRows.value
  const requestSeed = ++qualityListRequestSeed
  loading.value = true
  loadError.value = ''
  qualityLimitReached.value = false
  try {
    const listResponse = await qualityRepairApi.listPending({
      limit: 100,
      includeArchived: false,
      abnormalStage: qualityFilters.abnormalStage || undefined,
      status: qualityFilters.status || undefined,
    })
    if (requestSeed !== qualityListRequestSeed) return
    const rows = responseRows(listResponse).map(normalizeQualityOrder)
    const filteredRows = rows.filter(qualityRowMatchesFilters)
    pendingMetadataById = new Map(rows
      .filter((row) => row.repairOrderId || row.id)
      .map((row) => [String(row.repairOrderId || row.id), row]))
    qualityTotal.value = responseTotal(listResponse, rows)
    if (qualityFilters.abnormalStage || qualityFilters.status) qualityTotal.value = filteredRows.length
    pendingRows.value = filteredRows
    qualityPageNum.value = 1
    qualityHasMore.value = false
    qualityLimitReached.value = rows.length >= 100
    return filteredRows
  } catch (error) {
    if (requestSeed !== qualityListRequestSeed) return
    qualityTotal.value = 0
    pendingRows.value = []
    qualityHasMore.value = false
    loadError.value = error?.message || '加载品质处理单失败'
    return null
  } finally {
    if (requestSeed === qualityListRequestSeed) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

function qualityRowMatchesFilters(item = {}) {
  const selectedStage = Number(qualityFilters.abnormalStage || 0)
  if (selectedStage > 0 && qualityAbnormalStage(item) !== selectedStage) return false
  const selectedStatus = Number(qualityFilters.status || 0)
  return !(selectedStatus > 0 && qualityStatusCode(item) !== selectedStatus)
}

function qualityAbnormalStage(item = {}) {
  const explicit = Number(item.abnormalStage ?? item.abnormal_stage)
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const source = `${item.sourceModule || item.source_module || ''} ${item.sourceType || item.source_type || ''} ${item.exceptionType || item.exception_type || ''}`.toLowerCase()
  if (source.includes('design')) return 1
  if (source.includes('purchase') || source.includes('material') || source.includes('warehouse')) return 2
  if (source.includes('machining') || source.includes('process')) return 3
  if (source.includes('assembly')) return 4
  if (source.includes('trial')) return 5
  if (source.includes('improvement')) return 6
  if (source.includes('outsource') || source.includes('entrust')) return 7
  return 0
}

function qualityStatusCode(item = {}) {
  const explicit = Number(item.status)
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const node = String(item.currentNode || item.stage || '').trim()
  if (node === 'closed') return 6
  if (['archive', 'archived', 'pending_quality_archive'].includes(node)) return 5
  if (node) return 3
  return 0
}

function responseRows(response = {}) {
  const data = response?.data ?? response?.result ?? response
  if (Array.isArray(data)) return data
  return data?.rows ?? data?.list ?? response?.rows ?? []
}

function responseTotal(response = {}, rows = []) {
  const data = response?.data ?? response?.result ?? response
  return Number(response?.total ?? data?.total ?? data?.count ?? rows.length) || 0
}

async function resolveRepairIdByNo() {
  loading.value = true
  loadError.value = ''
  try {
    const response = await repairApi.list({
      pageNum: 1,
      pageSize: qualityPageSize,
      repairNo: repairNo.value,
      flowType: REPAIR_ENTRY_TYPE.QUALITY,
    })
    const matches = responseRows(response).filter((item) => String(item.repairNo ?? item.repair_no ?? '') === repairNo.value)
    if (matches.length !== 1) {
      loadError.value = matches.length ? '品质整修单号不唯一，请从品质待办列表进入' : `未找到品质整修单 ${repairNo.value}`
      return false
    }
    repairId.value = String(matches[0].repairOrderId ?? matches[0].repair_order_id ?? matches[0].id ?? '')
    return Boolean(repairId.value)
  } catch (error) {
    loadError.value = error?.message || '按单号定位品质整修单失败'
    return false
  } finally {
    loading.value = false
  }
}

async function openPending(item = {}) {
  let id = item.repairOrderId || item.id
  if (!id && item.exceptionId) {
    if (ensuringExceptionId.value) return
    ensuringExceptionId.value = String(item.exceptionId)
    try {
      const response = await exceptionApi.ensureQualityDispatch(item.exceptionId)
      const result = response?.data ?? response?.result ?? response ?? {}
      id = result.repairOrderId ?? result.repair_order_id
      if (!id) throw new Error('接口未返回品质处理单 ID，请刷新后重试')
      await loadPending(true)
    } catch (error) {
      toast.showErrorToast(error?.message || '生成品质异常处理单失败')
      return
    } finally {
      ensuringExceptionId.value = ''
    }
  }
  if (!id) return toast.showErrorToast('该记录缺少整修单 ID')
  const target = resolveRepairMobilePath({
    flowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairId: id,
    repairNo: item.repairNo,
    exceptionId: item.exceptionId,
    autoOpen: 1,
    from: 'quality-pending',
  })
  uni.navigateTo({ url: target.url })
}

async function loadDetail(showLoading = true) {
  if (!repairId.value) return
  const shouldAutoOpen = autoOpen.value
  if (showLoading || !order.value.id) loading.value = true
  loadError.value = ''
  try {
    const flowData = await qualityRepairApi.getFlow(repairId.value)
    Object.assign(flow, flowData)
    if (String(flow.repairOrder?.flowType || '') !== REPAIR_ENTRY_TYPE.QUALITY) {
      flow.availableActions = []
      flow.hasAllowedActions = false
      const target = resolveRepairMobilePath({
        path: '/abnormal/repair',
        businessType: REPAIR_ENTRY_TYPE.STANDARD,
        repairId: flow.repairOrder?.repairOrderId || flow.repairOrder?.id || repairId.value,
        repairNo: flow.repairOrder?.repairNo || repairNo.value,
        autoOpen: shouldAutoOpen ? 1 : undefined,
        from: 'quality-repair-guard',
      })
      uni.redirectTo({ url: target.url })
      return
    }
    const contextData = await qualityRepairApi.getContext(repairId.value)
    Object.keys(context).forEach((key) => delete context[key])
    Object.assign(context, contextData)
    exceptionId.value = String(order.value.exceptionId || context.exceptionId || exceptionId.value || '')
    if (exceptionId.value) {
      try {
        const exceptionResponse = await exceptionApi.get(exceptionId.value)
        Object.keys(linkedException).forEach((key) => delete linkedException[key])
        Object.assign(linkedException, exceptionResponse?.data || exceptionResponse || {})
      } catch (error) {
        console.warn('Linked exception refresh skipped:', error)
      }
    }
  } catch (error) { loadError.value = error?.message || '加载品质处理详情失败' } finally { loading.value = false }
  if (shouldAutoOpen && !loadError.value) {
    autoOpen.value = false
    await nextTick()
    applyAutoOpenAction()
  }
}

function applyAutoOpenAction() {
  if (canAct('quality_dispatch')) {
    openDispatch()
    return
  }
  if (canAct('quality_archive')) {
    openClosure('archive')
    return
  }
  if (canAct('quality_direct_close')) {
    openClosure('close')
    return
  }
  if (canAct('quality_solution')) {
    openSimpleForm('solution')
    return
  }
  if (canAct('quality_reporter_confirm')) {
    openConfirm(true)
  }
}

function canAct(action) {
  if (isUnknownNode.value || !flow.hasAllowedActions || !flow.availableActions.includes(action)) return false
  if (QUALITY_ACTIONS.includes(action)) return isQualityActor.value
  if (action === 'quality_reporter_confirm') return currentUserId.value > 0 && currentUserId.value === Number(order.value.reporterUserId || context.reporterUserId || 0)
  if (action === 'quality_solution') {
    const assignees = order.value.dispatchAssignees || context.dispatchAssignees || []
    return currentUserId.value > 0 && assignees.some((item) => Number(item.userId) === currentUserId.value)
  }
  return false
}

function newNode(kind, externalType = '') { nodeSeed += 1; return kind === 'internal' ? { id: `internal-${nodeSeed}`, kind, deptKey: 'purchase', responsibleUserId: undefined } : { id: `${externalType}-${nodeSeed}`, kind, externalType, purchaseOrderId: undefined, purchaseOrderDetailIds: [] } }
function resetDispatch() { dispatchForm.nodes.splice(0, dispatchForm.nodes.length, newNode('internal')); dispatchForm.executionMode = 'internal_only'; dispatchForm.comment = ''; dispatchForm.attachments = []; deptUsers[dispatchForm.nodes[0].id] = []; loadDeptUsers(dispatchForm.nodes[0]) }
async function showActionForm(mode) { activeForm.value = mode; await nextTick(); actionPopup.value?.open('bottom') }
function openDispatch() { if (!canAct('quality_dispatch')) return; resetDispatch(); showActionForm('dispatch') }
function openSimpleForm(mode) { if (!canAct('quality_solution')) return; solutionForm.solutionContent = ''; solutionForm.comment = ''; solutionForm.attachments = []; showActionForm(mode) }
function openConfirm(usable) { if (!canAct('quality_reporter_confirm')) return; confirmForm.usable = Boolean(usable); confirmForm.comment = ''; confirmForm.attachments = []; showActionForm('confirm') }
function openClosure(mode) { const action = mode === 'archive' ? 'quality_archive' : 'quality_direct_close'; if (!canAct(action)) return; closureForm.handlingResult = text(order.value.handlingResult || order.value.solutionContent || context.solutionContent); closureForm.comment = ''; closureForm.impactAmount = order.value.impactAmount ?? ''; closureForm.deductionRequired = order.value.deductionRequired === 1 ? 1 : 0; closureForm.deductionAmount = order.value.deductionAmount ?? ''; closureForm.attachments = []; closureForm.idempotencyKey = createUuid(); showActionForm(mode) }
function handleActionPopupChange(event) { if (!event?.show && !submitting.value && !uploading.value) activeForm.value = '' }
function closeForm() { if (!submitting.value && !uploading.value) actionPopup.value?.close() }
function syncExecutionMode() { if (!compatibleExecutionModeOptions.value.some((item) => item.value === dispatchForm.executionMode)) dispatchForm.executionMode = compatibleExecutionModeOptions.value[0]?.value || '' }
function selectExecutionMode(event) { dispatchForm.executionMode = compatibleExecutionModeOptions.value[Number(event.detail.value)]?.value || dispatchForm.executionMode }
function addInternalNode() { const node = newNode('internal'); dispatchForm.nodes.push(node); syncExecutionMode(); deptUsers[node.id] = []; loadDeptUsers(node) }
function applyExternalDefaults(node, orders = context.supplierOrders) { const defaults = resolveQualityExternalDefaults(orders, node.externalType); node.purchaseOrderId = defaults.purchaseOrderId; node.purchaseOrderDetailIds = defaults.purchaseOrderDetailIds }
function addExternalNode(type) { if (hasExternal(type)) return; const node = newNode('external', type); applyExternalDefaults(node); dispatchForm.nodes.push(node); syncExecutionMode() }
function hasExternal(type) { return dispatchForm.nodes.some((node) => node.kind === 'external' && node.externalType === type) }
function removeNode(id) { const index = dispatchForm.nodes.findIndex((item) => item.id === id); if (index >= 0) dispatchForm.nodes.splice(index, 1); syncExecutionMode(); delete deptUsers[id]; delete userLoading[id] }
function selectDept(node, event) { const item = deptOptions[Number(event.detail.value)]; node.deptKey = item?.value || ''; node.responsibleUserId = undefined; loadDeptUsers(node) }
async function loadDeptUsers(node) { if (!node.deptKey) return; userLoading[node.id] = true; try { const rows = await qualityRepairApi.listDeptUsers(node.deptKey, repairId.value); deptUsers[node.id] = rows.map((item) => ({ ...item, userId: Number(item.userId ?? item.user_id), displayName: text(item.nickName ?? item.nick_name ?? item.userName ?? item.user_name) || `用户${item.userId ?? item.user_id}` })) } catch (error) { deptUsers[node.id] = []; toast.showErrorToast(error?.message || '加载部门人员失败') } finally { userLoading[node.id] = false } }
function selectUser(node, event) { const item = (deptUsers[node.id] || [])[Number(event.detail.value)]; node.responsibleUserId = item?.userId }
function selectedUserLabel(node) { return (deptUsers[node.id] || []).find((item) => Number(item.userId) === Number(node.responsibleUserId))?.displayName || '' }
function externalOrders(node) { return (context.supplierOrders || []).filter((item) => String(item.orderType || 'purchase_order') === (node.externalType === 'processor' ? 'outsource_order' : 'purchase_order')).map((item) => ({ ...item, displayLabel: `${item.orderLabel || '业务单'} / ${item.orderNo || item.purchaseOrderId} / ${item.supplierName || '协作单位'}` })) }
function selectedExternalOrder(node) { return externalOrders(node).find((item) => Number(item.purchaseOrderId) === Number(node.purchaseOrderId)) }
function selectedOrderLabel(node) { return selectedExternalOrder(node)?.displayLabel || '' }
function selectExternalOrder(node, event) { const item = externalOrders(node)[Number(event.detail.value)]; applyExternalDefaults(node, item ? [item] : []) }
function selectedOrderLines(node) { return qualitySelectableExternalLines(selectedExternalOrder(node)) }
function selectExternalLines(node, event) { node.purchaseOrderDetailIds = (event.detail.value || []).map(Number).filter((value) => value > 0) }
function lineLabel(line) { const status = qualityLineHasReportedException(line) ? (line.reportedExceptionLabel || line.reported_exception_label || '已上报异常') : (line.inspectionResultLabel || line.inspection_result_label || '异常明细'); return `${line.materialNo || line.partNo || `明细${line.purchaseOrderDetailId}`} ${line.materialName || line.partName || ''} · ${status}` }

function buildDispatchPayload() {
  if (!dispatchForm.nodes.length) throw new Error('请至少添加一个处理节点')
  const internal = dispatchForm.nodes.filter((item) => item.kind === 'internal')
  const external = dispatchForm.nodes.filter((item) => item.kind === 'external')
  const assignees = internal.map((item) => { if (!item.deptKey) throw new Error('请选择内部责任部门'); const userId = positiveNumber(item.responsibleUserId); if (!userId) throw new Error(`请为${deptLabel(item.deptKey)}选择处理人`); return { dispatchDeptKey: item.deptKey, responsibleUserId: userId } })
  const supplierCollaborations = external.map((node) => { const selected = selectedExternalOrder(node); const ids = [...new Set(node.purchaseOrderDetailIds.map(Number).filter((value) => value > 0))]; if (!selected || !ids.length) throw new Error(`请选择${node.externalType === 'processor' ? '委外加工单' : '采购单'}和异常物料明细`); return { orderType: selected.orderType || 'purchase_order', supplierId: Number(selected.supplierId), purchaseOrderId: Number(selected.purchaseOrderId), purchaseOrderDetailId: ids[0], purchaseOrderDetailIds: ids } })
  const hasInternal = assignees.length > 0
  const hasExternal = supplierCollaborations.length > 0
  if (!hasInternal && !hasExternal) throw new Error('请至少添加一个有效处理节点')
  const compatibleModes = compatibleExecutionModeOptions.value.map((item) => item.value)
  if (!compatibleModes.includes(dispatchForm.executionMode)) throw new Error('请选择与处理节点匹配的执行方式')
  return { executionMode: dispatchForm.executionMode, comment: text(dispatchForm.comment) || undefined, attachments: dispatchForm.attachments, assignees: hasInternal ? assignees : undefined, supplierCollaborations: hasExternal ? supplierCollaborations : undefined }
}

function validateClosure() {
  const handlingResult = text(closureForm.handlingResult)
  const comment = text(closureForm.comment)
  if (!handlingResult) throw new Error('请填写最终处理结果')
  if (!comment) throw new Error(activeForm.value === 'archive' ? '请填写归档说明' : '请填写关闭原因')
  const impactAmount = closureForm.impactAmount === '' ? undefined : Number(closureForm.impactAmount)
  if (impactAmount !== undefined && (!Number.isFinite(impactAmount) || impactAmount < 0)) throw new Error('影响金额不能小于 0')
  let deductionAmount = 0
  if (closureForm.deductionRequired === 1) { deductionAmount = Number(closureForm.deductionAmount); if (!Number.isFinite(deductionAmount) || deductionAmount <= 0) throw new Error('扣款金额必须大于 0'); if (impactAmount !== undefined && deductionAmount > impactAmount) throw new Error('扣款金额不能大于影响金额') }
  return { comment, reason: comment, handlingResult, impactAmount, deductionRequired: closureForm.deductionRequired, deductionAmount, attachments: closureForm.attachments, idempotencyKey: closureForm.idempotencyKey }
}

async function submitActiveForm() {
  if (submitting.value) return
  let action
  let payload
  try {
    if (activeForm.value === 'dispatch') { action = () => qualityRepairApi.dispatch(repairId.value, buildDispatchPayload()) }
    else if (activeForm.value === 'solution') { const solutionContent = text(solutionForm.solutionContent); if (!solutionContent) throw new Error('解决方法不能为空'); payload = { solutionContent, comment: text(solutionForm.comment) || undefined, attachments: solutionForm.attachments }; action = () => qualityRepairApi.submitSolution(repairId.value, payload) }
    else if (activeForm.value === 'confirm') { payload = { usable: confirmForm.usable, comment: text(confirmForm.comment) || undefined, attachments: confirmForm.attachments }; action = () => qualityRepairApi.confirm(repairId.value, payload) }
    else if (activeForm.value === 'archive') { payload = validateClosure(); action = () => qualityRepairApi.archive(repairId.value, payload) }
    else if (activeForm.value === 'close') { payload = validateClosure(); action = () => qualityRepairApi.close(repairId.value, payload) }
    if (!action) return
    submitting.value = true
    await action()
    const message = activeForm.value === 'dispatch' ? '品质分发成功' : activeForm.value === 'solution' ? '解决方法已提交' : activeForm.value === 'confirm' ? (confirmForm.usable ? '已确认方案可用' : '已退回方案') : activeForm.value === 'archive' ? '品质归档完成' : '品质异常处理单已关闭'
    actionPopup.value?.close()
    activeForm.value = ''
    toast.showToast(message)
    await loadDetail(false)
  } catch (error) {
    toast.showErrorToast(error?.message || '提交失败')
    if (/状态|节点|已归档|已关闭|重复/i.test(String(error?.message || ''))) await loadDetail(false)
  } finally { submitting.value = false }
}

async function remindReporter() {
  if (!canAct('quality_remind_confirm') || submitting.value) return
  const confirmed = await new Promise((resolve) => uni.showModal({ title: '提醒确认', content: '确定重新提醒原上报方确认当前方案吗？', success: (res) => resolve(Boolean(res.confirm)), fail: () => resolve(false) }))
  if (!confirmed) return
  submitting.value = true
  try { await qualityRepairApi.remindReporter(repairId.value); toast.showToast('已提醒上报方确认'); await loadDetail(false) } catch (error) { toast.showErrorToast(error?.message || '提醒失败'); await loadDetail(false) } finally { submitting.value = false }
}

function createUuid() { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => { const random = Math.floor(Math.random() * 16); return (token === 'x' ? random : (random & 0x3) | 0x8).toString(16) }) }
function actionAttachments(mode) { return mode === 'dispatch' ? dispatchForm.attachments : mode === 'solution' ? solutionForm.attachments : mode === 'confirm' ? confirmForm.attachments : closureForm.attachments }
async function chooseActionAttachment(mode) {
  const attachments = actionAttachments(mode)
  if (attachments.length >= 5) return toast.showErrorToast('最多上传 5 个附件')
  uploading.value = true
  try {
    const chosen = await chooseFilesCompat({ count: 5 - attachments.length, extensions: QUALITY_STAGE_ATTACHMENT_EXTENSIONS })
    const picked = normalizeChosenFiles(chosen).slice(0, 5 - attachments.length)
    const files = picked.filter((file) => fileExtensionAllowed(file.name, QUALITY_STAGE_ATTACHMENT_EXTENSIONS))
    if (files.length < picked.length) toast.showErrorToast('已忽略不在品质分发附件支持范围内的文件')
    for (const file of files) {
      const result = await exceptionApi.uploadAttachment(file.path, file.name)
      attachments.push({
        name: file.name || result.fileName,
        fileName: result.fileName,
        url: result.fileName,
        previewUrl: result.url
      })
    }
  } catch (error) {
    if (!isFilePickerCancel(error)) toast.showErrorToast(filePickerErrorMessage(error))
  } finally {
    uploading.value = false
  }
}
function chooseClosureAttachment() { return chooseActionAttachment('closure') }
function removeActionAttachment(mode, index) { actionAttachments(mode).splice(index, 1) }
function removeUpload(index) { closureForm.attachments.splice(index, 1) }

function absoluteUrl(value) { const url = text(value); if (/^https?:\/\//i.test(url)) return url; return `${String(BASE_URL || '').replace(/\/$/, '')}/${url.replace(/^\//, '')}` }
async function openAttachment(item) { const url = absoluteUrl(item.url); if (!url) return; uni.showLoading({ title: '打开附件…', mask: true }); try { const result = await new Promise((resolve, reject) => uni.downloadFile({ url, header: { Authorization: `Bearer ${uni.getStorageSync(STORAGE_KEY_TOKEN) || ''}` }, success: (res) => res.statusCode === 200 ? resolve(res) : reject(new Error(`附件下载失败(${res.statusCode})`)), fail: reject })); const filePath = result.tempFilePath || result.filePath; if (/\.(png|jpe?g|gif|bmp|webp)(\?|$)/i.test(item.name || item.url)) uni.previewImage({ urls: [filePath] }); else uni.openDocument({ filePath, showMenu: true, fail: () => toast.showErrorToast('当前设备无法预览该附件') }) } catch (error) { toast.showErrorToast(error?.message || error?.errMsg || '附件打开失败') } finally { uni.hideLoading() } }
</script>

<style scoped>
.page,.scroll{height:calc(100vh - var(--window-top));background:#f4f7fb}.page-head{padding:26rpx 24rpx 20rpx;background:linear-gradient(135deg,#163b72,#2563eb);display:flex;align-items:center;justify-content:space-between;color:#fff}.page-title{display:block;font-size:38rpx;font-weight:900}.page-subtitle{display:block;margin-top:7rpx;font-size:22rpx;opacity:.82}.head-btn{width:auto;margin:0;padding:0 22rpx;height:62rpx;border:1rpx solid rgba(255,255,255,.45);border-radius:999rpx;background:rgba(255,255,255,.12);color:#fff;font-size:23rpx}.content{padding:20rpx 24rpx}.card,.pending-card,.state-card,.action-card,.readonly-footer{margin-bottom:18rpx;padding:22rpx;border:2rpx solid #dbe5f1;border-radius:20rpx;background:#fff;box-shadow:0 8rpx 24rpx rgba(15,23,42,.04)}.section-head-card,.hero-head,.pending-head,.sub-head,.sheet-head,.form-card-head,.timeline-body>view,.page-head{display:flex}.section-head-card,.hero-head,.pending-head,.sub-head,.form-card-head{align-items:flex-start;justify-content:space-between;gap:14rpx}.section-title{display:block;color:#0f172a;font-size:30rpx;font-weight:900}.section-tip,.empty-text{display:block;margin-top:7rpx;color:#64748b;font-size:22rpx;line-height:1.45}.count-pill,.node-pill{padding:7rpx 14rpx;border-radius:999rpx;background:#eff6ff;color:#2563eb;font-size:21rpx;font-weight:900}.node-pill.terminal{background:#ecfdf5;color:#059669}.state-card{min-height:180rpx;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#64748b;font-size:25rpx}.state-card.error{color:#dc2626}.state-card button{width:auto;margin-top:18rpx;padding:0 24rpx;background:#2563eb;color:#fff}.pending-card{padding:22rpx}.pending-head>text:first-child,.hero-no{color:#0f172a;font-size:29rpx;font-weight:900}.pending-desc,.hero-desc{display:block;margin-top:14rpx;color:#334155;font-size:25rpx;line-height:1.55}.pending-meta,.hero-exception{display:block;margin-top:8rpx;color:#64748b;font-size:22rpx}.pending-info-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx;margin-top:16rpx;padding-top:16rpx;border-top:1rpx solid #e2e8f0}.pending-info-grid>view{min-width:0;padding:12rpx;border-radius:12rpx;background:#f8fafc}.pending-info-grid>view.wide{grid-column:1 / -1}.pending-info-grid text{display:block}.pending-info-grid text:first-child{color:#94a3b8;font-size:19rpx}.pending-info-grid text:last-child{margin-top:5rpx;color:#0f172a;font-size:22rpx;font-weight:800;line-height:1.35;word-break:break-all}.hero-main{flex:1;min-width:0}.object-grid,.info-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx;margin-top:18rpx}.object-grid>view,.info-item{padding:15rpx;border-radius:14rpx;background:#f8fafc}.object-grid text,.info-item text{display:block}.object-grid text:first-child,.info-item text:first-child{color:#64748b;font-size:20rpx}.object-grid text:last-child,.info-item text:last-child{margin-top:6rpx;color:#0f172a;font-size:23rpx;font-weight:800;word-break:break-all}.readonly-alert{margin-top:16rpx;padding:15rpx;border-radius:14rpx;background:#fff7ed;color:#9a3412;font-size:22rpx;line-height:1.5}.flow-track{margin-top:18rpx}.flow-step{position:relative;display:flex;gap:14rpx;padding-bottom:20rpx;color:#94a3b8}.flow-step:before{content:'';position:absolute;left:21rpx;top:42rpx;bottom:0;width:2rpx;background:#e2e8f0}.flow-step:last-child:before{display:none}.flow-dot{flex:none;width:42rpx;height:42rpx;border-radius:50%;background:#e2e8f0;display:flex;align-items:center;justify-content:center;font-size:20rpx;font-weight:900}.flow-step>view:last-child text{display:block}.flow-step>view:last-child text:first-child{font-size:25rpx;font-weight:900}.flow-step>view:last-child text:last-child{margin-top:4rpx;font-size:21rpx}.flow-step.current{color:#2563eb}.flow-step.current .flow-dot{background:#2563eb;color:#fff}.flow-step.done{color:#16a34a}.flow-step.done .flow-dot{background:#dcfce7}.assignee-list{margin-top:16rpx}.sub-card{margin-top:12rpx;padding:16rpx;border:1rpx solid #dbe5f1;border-radius:14rpx;background:#f8fafc}.sub-head text:first-child{color:#0f172a;font-size:23rpx;font-weight:900}.sub-head text:last-child{color:#2563eb;font-size:21rpx}.sub-content{display:block;margin-top:8rpx;color:#64748b;font-size:22rpx;line-height:1.45}.external-card{background:#fff7ed;border-color:#fed7aa}.result-row{padding:15rpx 0;border-bottom:1rpx solid #e2e8f0}.result-row:last-child{border-bottom:0}.result-row text{display:block}.result-row text:first-child{color:#64748b;font-size:21rpx}.result-row text:last-child{margin-top:7rpx;color:#0f172a;font-size:24rpx;line-height:1.5}.attachment-list{display:flex;flex-wrap:wrap;gap:10rpx;margin-top:14rpx}.attachment-btn{width:auto;max-width:100%;margin:0;padding:8rpx 16rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#eff6ff;color:#2563eb;font-size:21rpx}.timeline{margin-top:18rpx}.timeline-item{position:relative;display:flex;gap:12rpx;padding-bottom:18rpx}.timeline-item:before{content:'';position:absolute;left:8rpx;top:18rpx;bottom:0;width:2rpx;background:#dbe5f1}.timeline-dot{z-index:1;flex:none;width:18rpx;height:18rpx;margin-top:7rpx;border-radius:50%;background:#2563eb}.timeline-body{flex:1;min-width:0}.timeline-body>view{justify-content:space-between;gap:10rpx}.timeline-body text{display:block;color:#64748b;font-size:21rpx}.timeline-body>view text:first-child{color:#0f172a;font-size:24rpx;font-weight:900}.timeline-body>text{margin-top:5rpx;line-height:1.45}.action-card{display:flex;flex-wrap:wrap;gap:12rpx;position:sticky;bottom:10rpx;z-index:3}.action-btn{flex:1;min-width:210rpx;height:70rpx;margin:0;border-radius:14rpx;font-size:23rpx;font-weight:900}.action-btn.primary{background:#2563eb;color:#fff}.action-btn.success{background:#16a34a;color:#fff}.action-btn.warning{background:#f59e0b;color:#fff}.action-btn.danger{background:#dc2626;color:#fff}.action-btn.plain{border:1rpx solid #cbd5e1;background:#fff;color:#334155}.readonly-footer{text-align:center;color:#64748b;font-size:22rpx}.safe-space{height:calc(50rpx + env(safe-area-inset-bottom))}.sheet{width:100%;max-height:90vh;border-radius:28rpx 28rpx 0 0;background:#fff;overflow:hidden}.sheet-head{padding:22rpx 24rpx;border-bottom:1rpx solid #e2e8f0;align-items:center;justify-content:space-between}.sheet-head text{display:block}.sheet-head text:first-child{color:#0f172a;font-size:31rpx;font-weight:900}.sheet-head text:last-child{margin-top:5rpx;color:#64748b;font-size:21rpx}.sheet-head button{width:60rpx;height:60rpx;margin:0;padding:0;border-radius:50%;background:#f1f5f9;color:#64748b;font-size:36rpx}.sheet-body{max-height:calc(90vh - 220rpx);padding:20rpx 24rpx;box-sizing:border-box}.sheet-footer{display:flex;gap:14rpx;padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));border-top:1rpx solid #e2e8f0}.sheet-footer button{flex:1;height:74rpx;margin:0;border-radius:14rpx;font-size:25rpx;font-weight:900}.cancel-btn{background:#f1f5f9;color:#475569}.submit-btn{background:#2563eb;color:#fff}.toolbar{display:flex;gap:10rpx;flex-wrap:wrap}.toolbar button{width:auto;margin:0;padding:0 16rpx;height:58rpx;border:1rpx solid #bfdbfe;border-radius:12rpx;background:#eff6ff;color:#2563eb;font-size:21rpx}.form-card{margin-top:16rpx;padding:18rpx;border:1rpx solid #dbe5f1;border-radius:16rpx;background:#f8fafc}.form-card-head>text{color:#0f172a;font-size:25rpx;font-weight:900}.form-card-head button{width:auto;margin:0;padding:0;background:transparent;color:#dc2626;font-size:21rpx}.field-label{display:block;margin-top:17rpx;color:#334155;font-size:23rpx;font-weight:800}.picker-field,.input,.textarea{width:100%;margin-top:8rpx;padding:0 16rpx;border:1rpx solid #cbd5e1;border-radius:14rpx;background:#fff;box-sizing:border-box;color:#0f172a;font-size:24rpx}.picker-field,.input{height:70rpx;line-height:70rpx}.textarea{height:140rpx;padding-top:14rpx}.textarea.tall{height:190rpx}.line-list label{display:flex;align-items:flex-start;gap:8rpx;margin-top:10rpx;padding:12rpx;border-radius:10rpx;background:#fff;color:#334155;font-size:21rpx;line-height:1.4}.decision-banner{padding:18rpx;border-radius:14rpx;background:#ecfdf5;color:#047857;font-size:25rpx;font-weight:900}.decision-banner.reject{background:#fff7ed;color:#c2410c}.segmented{display:flex;gap:10rpx;margin-top:8rpx}.segmented button{flex:1;height:64rpx;margin:0;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;color:#64748b;font-size:22rpx}.segmented button.active{border-color:#2563eb;background:#eff6ff;color:#2563eb}.segmented button.danger-choice{border-color:#ef4444;background:#fef2f2;color:#dc2626}.upload-list>view{display:flex;align-items:center;gap:10rpx;margin-top:8rpx;padding:10rpx;border-radius:10rpx;background:#f8fafc}.upload-list text{flex:1;min-width:0;color:#475569;font-size:21rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.upload-list button{width:auto;margin:0;padding:0;background:transparent;color:#dc2626;font-size:20rpx}.upload-btn{width:100%;height:62rpx;margin:10rpx 0 0;border:1rpx dashed #93c5fd;border-radius:12rpx;background:#eff6ff;color:#2563eb;font-size:22rpx}button::after{border:0}button[disabled]{opacity:.5}
.quality-filter-card{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18rpx;padding:20rpx 22rpx}.quality-filter-item{min-width:0}.quality-filter-label{display:block;margin-bottom:10rpx;color:#334155;font-size:22rpx;font-weight:800}.quality-filter-picker{height:68rpx;padding:0 16rpx;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:8rpx;box-sizing:border-box;color:#94a3b8;font-size:22rpx}.quality-filter-picker.active{border-color:#93c5fd;background:#eff6ff;color:#2563eb}.quality-filter-picker>text:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.quality-filter-arrow{flex:none;color:#94a3b8;font-size:25rpx}.quality-filter-reset{grid-column:1 / -1;width:100%;height:60rpx;margin:0;border:1rpx solid #bfdbfe;border-radius:12rpx;background:#eff6ff;color:#2563eb;font-size:22rpx}.load-more-state{padding:10rpx 0 30rpx;text-align:center;color:#94a3b8;font-size:22rpx}
.status-pill{flex:none;padding:5rpx 14rpx;border:1rpx solid;border-radius:8rpx;font-size:21rpx;font-weight:800;line-height:1.35}.status-info{border-color:#e9e9eb;background:#f4f4f5;color:#909399}.status-warning{border-color:#faecd8;background:#fdf6ec;color:#e6a23c}.status-primary{border-color:#d9ecff;background:#ecf5ff;color:#409eff}.status-success{border-color:#e1f3d8;background:#f0f9eb;color:#67c23a}.status-danger{border-color:#fde2e2;background:#fef0f0;color:#f56c6c}
.quality-paging{height:calc(100vh - var(--window-top));background:#f4f7fb}.pending-detail,.pending-material{display:block;margin-top:8rpx;color:#64748b;font-size:22rpx;line-height:1.45;word-break:break-word}.pending-material{color:#64748b}
</style>
