<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="versionRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryVersions"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">图纸版本</text>
              <text class="page-subtitle">按模具号和零件号管理五金修图换图的正式版本与审批变更记录</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || versionRows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="scope-tip">
            <uni-icons class="scope-tip-icon" type="info" size="15" color="#2563eb" />
            <text class="scope-tip-message">只有审批通过的图纸才生成正式版本；待审批和已驳回项目仅保留变更记录。</text>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.moldCode"
              class="search-bar"
              radius="18"
              placeholder="搜索模具号，如 M250238-P5"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="hasActiveFilter ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">版本主线</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !versionRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无图纸版本</text>
        <text class="empty-desc">调整筛选条件后重试；仅审批通过的换图会生成正式版本</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="version-list">
        <view v-for="(item, index) in versionRows" :key="rowKey(item, index)" class="version-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.partCode) }}</text>
              <text class="card-subtitle">{{ displayText(item.moldCode) }}</text>
            </view>
            <view class="badge-column">
              <text class="version-pill">
                V{{ displayText(item.currentVersion, '1') }}{{ (item.currentStatus || item.current_status) === 'revoked' ? '（已撤销）' : '' }}
              </text>
              <text :class="historyTagClass(item.historyStatus)">{{ historyStatusLabel(item.historyStatus) }}</text>
            </view>
          </view>

          <text class="card-file">{{ displayText(item.fileName) }}</text>

          <view class="change-line">
            <text class="change-label">最近变更</text>
            <text class="change-text">{{ displayText(item.latestChangeSummary, '无自动差异摘要') }}</text>
            <text v-if="item.latestChangeStatus" :class="changeTagClass(item.latestChangeStatus)">
              {{ changeStatusLabel(item.latestChangeStatus) }}
            </text>
          </view>

          <view class="meta-grid">
            <view class="meta-item">
              <text>最近提交人</text>
              <text>{{ displayText(item.submittedName) }}</text>
            </view>
            <view class="meta-item">
              <text>生效时间</text>
              <text>{{ dateText(item.effectiveAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-hint">点击查看版本记录</text>
            <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">版本记录</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>
    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选图纸版本</text>
            <text class="popup-subtitle">条件与电脑端设计管理保持一致</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="filter-scroll">
          <view class="field-block">
            <text class="label">模具号</text>
            <uni-easyinput v-model="filterDraft.moldCode" placeholder="例如 M250238-P5" :input-border="false" />
          </view>
          <view class="field-block">
            <text class="label">零件号</text>
            <uni-easyinput v-model="filterDraft.partCode" placeholder="例如 DIE-10" :input-border="false" />
          </view>
          <view class="field-block">
            <text class="label">当前版本</text>
            <uni-easyinput v-model="filterDraft.version" type="number" placeholder="版本号，如 2" :input-border="false" />
          </view>
          <view class="field-block">
            <text class="label">证据状态</text>
            <uni-data-checkbox
              v-model="filterDraft.historyStatus"
              mode="button"
              :localdata="historyStatusOptions"
              selected-color="#2563eb"
            />
          </view>
          <view class="field-block">
            <text class="label">提交人</text>
            <uni-easyinput v-model="filterDraft.submittedName" placeholder="姓名" :input-border="false" />
          </view>
          <view class="field-block">
            <text class="label">生效时间</text>
            <view class="range-row">
              <picker mode="date" :value="filterDraft.startDate" @change="onStartDateChange">
                <view class="range-input">
                  <text :class="filterDraft.startDate ? 'range-value' : 'range-placeholder'">
                    {{ filterDraft.startDate || '开始日期' }}
                  </text>
                </view>
              </picker>
              <text class="range-sep">至</text>
              <picker mode="date" :value="filterDraft.endDate" @change="onEndDateChange">
                <view class="range-input">
                  <text :class="filterDraft.endDate ? 'range-value' : 'range-placeholder'">
                    {{ filterDraft.endDate || '结束日期' }}
                  </text>
                </view>
              </picker>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="applyFilter">查询</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">
              当前版本 V{{ displayText(detail.currentVersion, '1') }}{{ (detail.currentStatus || detail.current_status) === 'revoked' ? '（已撤销）' : '' }}
            </text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="tab-bar">
          <view
            v-for="tab in detailTabs"
            :key="tab.key"
            :class="activeTab === tab.key ? 'tab-item active' : 'tab-item'"
            @click="activeTab = tab.key"
          >
            <text>{{ tab.label }}</text>
            <text class="tab-count">{{ tabCount(tab.key) }}</text>
          </view>
        </view>

        <view v-if="detailLoading" class="detail-loading">
          <text>正在加载版本记录...</text>
        </view>

        <scroll-view v-else scroll-y class="detail-scroll">
          <view v-if="activeTab === 'versions'">
            <view v-if="!availableVersions.length" class="tab-empty">暂无正式版本</view>
            <view v-for="(row, idx) in availableVersions" :key="row.versionId" class="detail-card">
              <view class="detail-card-head">
                <view class="badge-row">
                  <text :class="row.isLatest ? 'version-pill' : 'version-pill is-old'">V{{ row.versionNo }}</text>
                  <text :class="versionStatusClass(row.versionStatus || row.status)">
                    {{ versionStatusLabel(row.versionStatus || row.status) }}
                  </text>
                  <text :class="historyTagClass(row.historyStatus)">{{ historyStatusLabel(row.historyStatus) }}</text>
                </view>
              </view>
              <text class="detail-file">{{ displayText(row.fileName) }}</text>
              <view class="detail-meta">
                <text>哈希 {{ shortHash(row.fileSha256) }}</text>
                <text>提交/审批 {{ displayText(row.submittedName) }} / {{ displayText(row.approvedName) }}</text>
                <text>生效 {{ dateText(row.effectiveAt) }}</text>
              </view>
              <view class="detail-actions">
                <button class="ghost-btn mini-action" @click="previewVersion(row)">预览</button>
                <button class="ghost-btn mini-action" @click="downloadVersion(row)">下载</button>
                <button
                  v-if="availableVersions[idx + 1]"
                  class="ghost-btn mini-action"
                  @click="openCompare(availableVersions[idx + 1], row)"
                >
                  对比前版
                </button>
              </view>
            </view>
          </view>

          <view v-else-if="activeTab === 'changes'">
            <view v-if="!visibleChanges.length" class="tab-empty">暂无变更记录</view>
            <view v-for="row in visibleChanges" :key="row.changeRecordId" class="detail-card timeline-card">
              <view class="detail-card-head">
                <text class="transition-text">{{ versionTransition(row) }}</text>
                <text :class="changeTagClass(row.status)">{{ changeStatusLabel(row.status) }}</text>
              </view>
              <text class="change-summary-text">{{ displayText(row.changeSummary, '无自动差异摘要') }}</text>
              <view class="detail-meta">
                <text>提交 {{ displayText(row.submittedName) }} · {{ dateText(row.submittedAt) }}</text>
                <text>审批 {{ displayText(row.decidedName) }} · {{ dateText(row.decidedAt) }}</text>
              </view>
              <text v-if="row.changeReason" class="change-reason-text">变更/审批说明：{{ row.changeReason }}</text>
              <view v-if="row.evidenceStatus === 'incomplete'" class="evidence-warning">
                <uni-icons class="evidence-warning-icon" type="info" size="15" color="#c2410c" />
                <text class="evidence-warning-message">{{ displayText(row.evidenceError, '历史证据不完整') }}</text>
              </view>
            </view>
          </view>

          <view v-else-if="activeTab === 'orders'">
            <view v-if="!visibleRelatedOrders.length" class="tab-empty">暂无关联业务单据</view>
            <view v-for="row in visibleRelatedOrders" :key="row.linkId" class="detail-card">
              <view class="detail-card-head">
                <text class="transition-text">{{ displayText(row.orderNo) }}</text>
                <text class="state-tag is-info">{{ relatedOrderTypeLabel(row.orderType) }}</text>
              </view>
              <view class="detail-meta">
                <text>采购/加工方 {{ displayText(row.partnerName) }}</text>
                <text>采用版本 {{ row.versionNo ? `V${row.versionNo}` : '-' }}</text>
                <text>关联状态 {{ relatedOrderStatusLabel(row.status) }}</text>
                <text>生效 {{ dateText(row.effectiveAt) }}</text>
              </view>
            </view>
          </view>

          <view v-else>
            <view v-if="!visibleNotifications.length" class="tab-empty">暂无通知记录</view>
            <view v-for="row in visibleNotifications" :key="row.deliveryId" class="detail-card">
              <view class="detail-card-head">
                <text class="transition-text">{{ notificationRouteTypeLabel(row.routeType) }}</text>
                <text class="state-tag is-info">{{ notificationStatusLabel(row.status) }}</text>
              </view>
              <view class="detail-meta">
                <text>接收角色 {{ notificationRoleLabel(row.targetRoleKey) }}</text>
                <text>接收方 {{ displayText(row.partnerName) }}</text>
                <text>尝试次数 {{ displayText(row.attemptCount, '0') }}</text>
                <text>发送时间 {{ dateText(row.sentAt) }}</text>
              </view>
              <text v-if="row.lastError" class="change-reason-text">失败原因：{{ row.lastError }}</text>
            </view>
          </view>
          <view class="detail-bottom-space"></view>
        </scroll-view>
      </view>
    </uni-popup>
    <uni-popup ref="comparePopup" type="center" background-color="transparent">
      <view class="compare-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">版本对比</text>
            <text class="popup-subtitle">{{ compareSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeCompare">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="compareLoading" class="detail-loading">
          <text>正在对比...</text>
        </view>

        <scroll-view v-else-if="compareResult" scroll-y class="compare-scroll">
          <view class="compare-pair">
            <view class="compare-side">
              <text class="compare-side-label">来源版本</text>
              <text class="compare-side-value">V{{ displayText(compareResult.fromVersion?.versionNo) }}</text>
              <text class="compare-side-file">{{ displayText(compareResult.fromVersion?.fileName) }}</text>
            </view>
            <uni-icons type="right" size="18" color="#94a3b8" />
            <view class="compare-side">
              <text class="compare-side-label">目标版本</text>
              <text class="compare-side-value">V{{ displayText(compareResult.toVersion?.versionNo) }}</text>
              <text class="compare-side-file">{{ displayText(compareResult.toVersion?.fileName) }}</text>
            </view>
          </view>

          <view class="compare-block">
            <text class="compare-block-label">自动差异摘要</text>
            <text class="compare-block-value">{{ displayText(compareResult.changeSummary, '无差异摘要') }}</text>
          </view>
          <view v-if="compareResult.changeReason" class="compare-block">
            <text class="compare-block-label">变更说明</text>
            <text class="compare-block-value">{{ compareResult.changeReason }}</text>
          </view>
          <view class="compare-meta">
            <text>提交人 {{ displayText(compareResult.submittedName) }}</text>
            <text>审批人 {{ displayText(compareResult.decidedName) }}</text>
            <text>审批时间 {{ dateText(compareResult.decidedAt) }}</text>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="primary-btn action-btn" @click="closeCompare">关闭</button>
        </view>
      </view>
    </uni-popup>

    <!-- #ifdef H5 -->
    <DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" />
    <!-- #endif -->
  </view>
</template>

<script setup>
import { computed, reactive, ref, nextTick, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { notifyPersistedDownload, openPersistedDownload, persistDownloadedFile } from '../utils/downloadFileCompat'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingBlob, drawingContentTypeIsImage, drawingResponseIsDxf, drawingResponseIsImage, isDxfText, sniffBlobImage } from '../utils/drawingPreview'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import {
  designDrawingVersionApi,
  drawingVersionDownloadPath,
  drawingVersionPreviewPath,
} from '../api/design/drawingVersion'
// #ifdef H5
import DxfDrawingPreview from '../../../components/DxfDrawingPreview.vue'
// #endif

const ACCESS_PERMISSIONS = [
  'design:drawingVersion:list',
  'design:drawingVersion:query',
  'design:drawingVersion:preview',
  'design:drawingVersion:download',
]
// The backend additionally rejects anyone outside these roles with
// "仅设计人员可查看完整图纸版本历史".
const ACCESS_ROLES = ['admin', 'design_user', 'design_manager']

const IMAGE_PATTERN = /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i

const CHANGE_STATUS_LABELS = {
  draft: '草稿',
  pending: '待审批',
  approved: '已生效',
  approved_no_change: '文件未变化',
  rejected: '已驳回',
  revoked: '已撤销',
}

const NOTIFICATION_ROUTE_LABELS = {
  processor: '加工方通知',
  supplier: '供应商通知',
  supplier_admin: '供应商管理员通知',
  production_planner: '生产计划员通知',
  unresolved: '接收方未识别',
}

const NOTIFICATION_ROLE_LABELS = {
  processor: '加工方',
  supplier: '供应商',
  supplier_admin: '供应商管理员',
  production_planner: '生产计划员',
  purchase_user: '采购员',
  purchase_manager: '采购主管',
  outsource_manager: '委外主管',
  design_user: '设计员',
  design_manager: '设计主管',
  admin: '管理员',
}

const NOTIFICATION_STATUS_LABELS = {
  pending: '待发送',
  sent: '已发送',
  failed: '发送失败',
  no_recipient: '无接收人',
  unresolved: '接收方未识别',
  cancelled: '已取消',
}

const RELATED_ORDER_TYPE_LABELS = {
  purchase_order: '采购订单',
  entrust_outsource_order: '委外加工单',
}

const RELATED_ORDER_STATUS_LABELS = {
  waiting_approval: '待审批',
  waiting_order_effective: '待订单生效',
  ready_to_send: '待发送',
  sent: '已通知',
  failed: '通知失败',
  cancelled: '已取消',
  receiver_conflict: '接收方冲突',
  inbound_blocked: '已入库，停止通知',
  delivered_blocked: '已交付，停止通知',
  notification_not_required: '无需通知',
}

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const comparePopup = ref(null)
const versionRows = ref([])
const total = ref(0)
const loaded = ref(false)
const initialized = ref(false)
const filterVisible = ref(false)
const detailVisible = ref(false)
const detailLoading = ref(false)
const activeTab = ref('versions')
const compareLoading = ref(false)
const compareResult = ref(null)
// H5 renders DXF text in the same viewer as the web client.
const dxfPreviewVisible = ref(false)
const dxfPreviewUrl = ref('')
const dxfPreviewFileName = ref('')
watch(dxfPreviewVisible, (visible) => {
  if (visible || !dxfPreviewUrl.value) return
  URL.revokeObjectURL(dxfPreviewUrl.value)
  dxfPreviewUrl.value = ''
  dxfPreviewFileName.value = ''
})

const detailTabs = [
  { key: 'versions', label: '正式版本' },
  { key: 'changes', label: '变更记录' },
  { key: 'orders', label: '关联单据' },
  { key: 'notifications', label: '通知记录' },
]

const historyStatusOptions = [
  { text: '全部', value: '' },
  { text: '完整', value: 'complete' },
  { text: '证据不完整', value: 'incomplete' },
]

function createEmptyFilter() {
  return {
    moldCode: '',
    partCode: '',
    version: '',
    historyStatus: '',
    submittedName: '',
    startDate: '',
    endDate: '',
  }
}

function createEmptyDetail() {
  return {
    moldCode: '',
    partCode: '',
    currentVersion: '',
    currentStatus: '',
    versions: [],
    changes: [],
    relatedOrders: [],
    notifications: [],
  }
}

const queryForm = reactive(createEmptyFilter())
const filterDraft = reactive(createEmptyFilter())
const detail = reactive(createEmptyDetail())

// Formal historical versions remain previewable and comparable even after a
// newer version replaces them or the current version is revoked.
const availableVersions = computed(() =>
  (detail.versions || []).filter((row) => ['available', 'historical', 'revoked'].includes(trimText(row.status)))
)
const visibleChanges = computed(() =>
  (detail.changes || []).filter((row) => row.status !== 'revoked')
)
const availableVersionIds = computed(
  () => new Set(availableVersions.value.map((row) => Number(row.versionId)))
)
const visibleRelatedOrders = computed(() =>
  (detail.relatedOrders || []).filter(
    (row) => row.versionId != null && availableVersionIds.value.has(Number(row.versionId))
  )
)
const effectiveExceptionIds = computed(
  () =>
    new Set(
      visibleChanges.value
        .filter(
          (row) =>
            row.targetVersionId != null &&
            availableVersionIds.value.has(Number(row.targetVersionId))
        )
        .map((row) => Number(row.exceptionId))
    )
)
const visibleNotifications = computed(() =>
  (detail.notifications || []).filter(
    (row) => row.exceptionId != null && effectiveExceptionIds.value.has(Number(row.exceptionId))
  )
)

const detailTitle = computed(() => {
  const mold = trimText(detail.moldCode)
  const part = trimText(detail.partCode)
  return mold || part ? `${displayText(mold)} / ${displayText(part)}` : '图纸版本记录'
})

const hasActiveFilter = computed(() =>
  Boolean(
    trimText(queryForm.partCode) ||
      trimText(queryForm.version) ||
      trimText(queryForm.historyStatus) ||
      trimText(queryForm.submittedName) ||
      trimText(queryForm.startDate) ||
      trimText(queryForm.endDate)
  )
)

const filterButtonText = computed(() => (hasActiveFilter.value ? '已筛选' : '筛选'))

const listTipText = computed(() => {
  if (!loaded.value) return '下拉刷新并同步电脑端数据'
  const count = total.value || versionRows.value.length
  return `共 ${count} 项，每项显示该零件的当前正式版本`
})

const compareSubtitle = computed(() => {
  if (!compareResult.value) return '同一模具同一零件的相邻版本'
  return `${displayText(compareResult.value.moldCode)} / ${displayText(compareResult.value.partCode)}`
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 19)
}

function shortHash(value) {
  const text = trimText(value)
  if (!text) return '-'
  if (text.length <= 20) return text
  return `${text.slice(0, 12)}…${text.slice(-8)}`
}

function rowKey(item = {}, index = 0) {
  return item.drawingId ?? `${item.moldCode || ''}-${item.partCode || ''}-${index}`
}

function historyStatusLabel(status) {
  return trimText(status) === 'incomplete' ? '证据不完整' : '完整'
}

function historyTagClass(status) {
  return trimText(status) === 'incomplete' ? 'state-tag is-warn' : 'state-tag is-ok'
}

function changeStatusLabel(status) {
  const key = trimText(status)
  return CHANGE_STATUS_LABELS[key] || key || '-'
}

function changeTagClass(status) {
  const key = trimText(status)
  if (key === 'approved') return 'state-tag is-ok'
  if (key === 'rejected') return 'state-tag is-danger'
  if (key === 'pending') return 'state-tag is-warn'
  return 'state-tag is-muted'
}

function versionStatusLabel(status) {
  const key = trimText(status)
  if (key === 'current' || key === 'available') return '当前'
  if (key === 'history' || key === 'historical') return '历史'
  if (key === 'revoked') return '已撤销'
  return key || '-'
}

function versionStatusClass(status) {
  const key = trimText(status)
  if (key === 'revoked') return 'state-tag is-muted'
  if (key === 'current' || key === 'available') return 'state-tag is-ok'
  return 'state-tag is-info'
}

function versionTransition(item = {}) {
  const from = item.baseVersionNo ? `V${item.baseVersionNo}` : '无正式版本'
  const to = item.targetVersionNo ? `V${item.targetVersionNo}` : '未生效'
  return `${from} → ${to}`
}

function notificationRouteTypeLabel(routeType) {
  const key = trimText(routeType)
  return NOTIFICATION_ROUTE_LABELS[key] || key || '-'
}

function notificationRoleLabel(roleKey) {
  const key = trimText(roleKey)
  return NOTIFICATION_ROLE_LABELS[key] || key || '-'
}

function notificationStatusLabel(status) {
  const key = trimText(status)
  return NOTIFICATION_STATUS_LABELS[key] || key || '-'
}

function relatedOrderTypeLabel(orderType) {
  const key = trimText(orderType)
  return RELATED_ORDER_TYPE_LABELS[key] || key || '-'
}

function relatedOrderStatusLabel(status) {
  const key = trimText(status)
  return RELATED_ORDER_STATUS_LABELS[key] || key || '-'
}

function tabCount(key) {
  if (key === 'versions') return availableVersions.value.length
  if (key === 'changes') return visibleChanges.value.length
  if (key === 'orders') return visibleRelatedOrders.value.length
  return visibleNotifications.value.length
}

function buildQuery(pageNum, pageSize) {
  const query = {
    pageNum,
    pageSize,
    moldCode: trimText(queryForm.moldCode),
    partCode: trimText(queryForm.partCode),
    historyStatus: trimText(queryForm.historyStatus),
    submittedName: trimText(queryForm.submittedName),
  }
  const version = Number(queryForm.version)
  if (Number.isFinite(version) && version >= 1) query.version = version
  // The backend expects ISO datetimes, so whole-day bounds are appended.
  if (trimText(queryForm.startDate)) query.startTime = `${queryForm.startDate}T00:00:00`
  if (trimText(queryForm.endDate)) query.endTime = `${queryForm.endDate}T23:59:59`
  return query
}

async function queryVersions(pageNum, pageSize) {
  const response = await designDrawingVersionApi.list(buildQuery(pageNum, pageSize))
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载图纸版本失败')
    paging.value?.complete(false)
    loaded.value = true
    return
  }
  const payload = response.data && typeof response.data === 'object' ? response.data : response
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  total.value = Number(payload.total ?? rows.length)
  loaded.value = true
  paging.value?.complete(rows)
}

function refreshList() {
  paging.value?.reload()
}

function handleSearch() {
  refreshList()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function openFilter() {
  Object.assign(filterDraft, queryForm)
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterPopup.value?.close?.()
}

function applyFilter() {
  Object.assign(queryForm, filterDraft)
  closeFilter()
  refreshList()
}

function resetFilter() {
  const blank = createEmptyFilter()
  // Keep the mold code typed into the search bar.
  blank.moldCode = trimText(queryForm.moldCode)
  Object.assign(filterDraft, blank)
  Object.assign(queryForm, blank)
  closeFilter()
  refreshList()
}

function onStartDateChange(event) {
  filterDraft.startDate = event.detail.value
}

function onEndDateChange(event) {
  filterDraft.endDate = event.detail.value
}

function onDetailPopupChange(event) {
  detailVisible.value = Boolean(event?.show)
}

async function openDetail(row = {}) {
  const drawingId = row.drawingId ?? row.drawing_id
  if (!drawingId) return
  Object.assign(detail, createEmptyDetail(), {
    moldCode: row.moldCode || '',
    partCode: row.partCode || '',
    currentVersion: row.currentVersion || '',
    currentStatus: row.currentStatus || row.current_status || '',
  })
  activeTab.value = 'versions'
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await designDrawingVersionApi.detail(drawingId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载图纸版本记录失败')
      return
    }
    const payload = response.data && typeof response.data === 'object' ? response.data : {}
    Object.assign(detail, {
      moldCode: payload.moldCode || detail.moldCode,
      partCode: payload.partCode || detail.partCode,
      currentVersion: payload.currentVersion ?? detail.currentVersion,
      currentStatus: payload.currentStatus ?? payload.current_status ?? detail.currentStatus,
      versions: Array.isArray(payload.versions) ? payload.versions : [],
      changes: Array.isArray(payload.changes) ? payload.changes : [],
      relatedOrders: Array.isArray(payload.relatedOrders) ? payload.relatedOrders : [],
      notifications: Array.isArray(payload.notifications) ? payload.notifications : [],
    })
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function buildApiUrl(path) {
  return resolveDrawingFileUrl(path)
}

function downloadWithAuth(path) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(buildApiUrl(path), {
    header: trimText(token) ? { Authorization: `Bearer ${token}` } : {},
  })
}

function isImageVersion(row = {}, url = '') {
  return [
    url,
    row.fileName,
    row.file_name,
    row.filePath,
    row.file_path,
  ].some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(String(value || '')))
}

async function previewVersion(row = {}) {
  if (!row.versionId) return
  const path = row.previewUrl || drawingVersionPreviewPath(row.versionId)
  const url = buildApiUrl(path)
  const fileName = trimText(row.fileName || row.file_name) || `V${displayText(row.versionNo, row.currentVersion || '1')}.dxf`
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    let isImage = drawingContentTypeIsImage(blob.type)
    if (isImage === null) isImage = await sniffBlobImage(blob)
    if (!isImage && isImageVersion(row, url)) isImage = true
    uni.hideLoading()
    if (isImage) {
      const objectUrl = URL.createObjectURL(blob)
      uni.previewImage({
        current: objectUrl,
        urls: [objectUrl],
        fail: () => window.open(objectUrl, '_blank'),
      })
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      return
    }
    const dxfText = await blob.text()
    if (!isDxfText(dxfText)) {
      toast.showErrorToast('无法预览该图纸，请下载后用 CAD 软件查看')
      return
    }
    dxfPreviewFileName.value = fileName
    dxfPreviewUrl.value = URL.createObjectURL(new Blob([dxfText], { type: 'application/dxf' }))
    dxfPreviewVisible.value = true
    return
    // #endif

    // #ifndef H5
    const response = await downloadWithAuth(path)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`图纸加载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('图纸加载失败')
    uni.hideLoading()
    const typeIsImage = drawingResponseIsImage(response)
    const resolvedIsImage = typeIsImage === null ? isImageVersion(row, path) || null : typeIsImage
    if (drawingResponseIsDxf(response)) {
      toast.showErrorToast('该图纸为 CAD 文件，当前设备暂不支持预览，请下载后用 CAD 软件查看')
      return
    }
    if (resolvedIsImage === true || resolvedIsImage === null) {
      uni.previewImage({
        current: filePath,
        urls: [filePath],
        fail: () => toast.showErrorToast('图纸预览失败'),
      })
      return
    }
    if (typeof uni.openDocument !== 'function') {
      toast.showErrorToast('当前设备暂不支持打开该图纸')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => toast.showToast('图纸已下载，当前设备可能不支持预览 DXF'),
    })
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸加载失败')
  }
}

async function downloadVersion(row = {}) {
  if (!row.versionId) return
  const path = row.downloadUrl || drawingVersionDownloadPath(row.versionId)
  uni.showLoading({ title: '下载中', mask: true })
  try {
    const response = await downloadWithAuth(path)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`下载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('下载失败')
    const fileName = trimText(row.fileName) || `drawing-version-${row.versionId}`
    const saved = await persistDownloadedFile({
      tempFilePath: filePath,
      fileName,
      saveImageToAlbum: IMAGE_PATTERN.test(fileName) || IMAGE_PATTERN.test(filePath),
    })
    uni.hideLoading()
    await notifyPersistedDownload(saved, fileName)
    if (!saved.savedToAlbum) {
      try {
        await openPersistedDownload(saved)
      } catch (openError) {
        toast.showToast('图纸已保存，请从下载目录或文件打开页查看')
      }
    }
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '下载失败')
  }
}

async function openCompare(fromVersion = {}, toVersion = {}) {
  if (!fromVersion.versionId || !toVersion.versionId) return
  compareResult.value = null
  compareLoading.value = true
  comparePopup.value?.open?.('center')
  try {
    const response = await designDrawingVersionApi.compare(
      fromVersion.versionId,
      toVersion.versionId
    )
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '版本对比失败')
      return
    }
    compareResult.value = response.data && typeof response.data === 'object' ? response.data : null
  } finally {
    compareLoading.value = false
  }
}

function closeCompare() {
  comparePopup.value?.close?.()
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS, ACCESS_ROLES)
  if (!ok) return
  if (options.moldCode) queryForm.moldCode = String(options.moldCode)
  if (options.partCode) queryForm.partCode = String(options.partCode)
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value && !filterVisible.value && !detailVisible.value) {
    refreshList()
  }
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.version-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.scope-tip { display:flex; align-items:flex-start; gap:10rpx; margin-top:16rpx; padding:14rpx 18rpx; border-radius:16rpx; background:#eff6ff; }
.scope-tip-icon,.evidence-warning-icon { flex:0 0 auto; }
.scope-tip-message { flex:1; min-width:0; font-size:21rpx; line-height:1.5; color:#1d4ed8; }
.query-toolbar { display:flex; align-items:center; gap:14rpx; margin-top:16rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.filter-btn { flex:0 0 auto; width:130rpx; height:76rpx; margin:0; padding:0; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#334155; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.filter-btn.active { border-color:#2563eb; background:#eff6ff; color:#2563eb; }
.list-head { display:flex; align-items:flex-end; justify-content:space-between; margin-top:22rpx; padding:0 4rpx; }
.section-title { display:block; font-size:29rpx; font-weight:900; color:#0f172a; }
.section-tip { display:block; margin-top:6rpx; font-size:21rpx; color:#94a3b8; }
.version-list { padding:16rpx 24rpx 0; }
.version-card { padding:24rpx; margin-bottom:16rpx; }
.card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.card-subtitle { display:block; margin-top:8rpx; font-size:23rpx; color:#64748b; }
.badge-column { flex:0 0 auto; display:flex; flex-direction:column; align-items:flex-end; gap:8rpx; }
.version-pill { padding:8rpx 16rpx; border-radius:12rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:900; }
.version-pill.is-old { background:#eef4ff; color:#2563eb; }
.state-tag { padding:6rpx 14rpx; border-radius:10rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:800; }
.state-tag.is-ok { background:#f0fdf4; color:#16a34a; }
.state-tag.is-warn { background:#fff7ed; color:#c2410c; }
.state-tag.is-danger { background:#fef2f2; color:#dc2626; }
.state-tag.is-info { background:#eff6ff; color:#2563eb; }
.state-tag.is-muted { background:#f1f5f9; color:#94a3b8; }
.card-file { display:block; margin-top:14rpx; font-size:22rpx; line-height:1.45; color:#475569; word-break:break-all; }
.change-line { margin-top:14rpx; padding:14rpx 16rpx; border-radius:14rpx; background:#f8fafc; }
.change-label { display:block; font-size:20rpx; font-weight:800; color:#94a3b8; }
.change-text { display:block; margin-top:6rpx; font-size:22rpx; line-height:1.5; color:#334155; }
.change-line .state-tag { display:inline-block; margin-top:10rpx; }
.meta-grid { display:flex; gap:12rpx; margin-top:16rpx; }
.meta-item { flex:1; min-width:0; padding:14rpx 12rpx; border-radius:14rpx; background:#f8fafc; }
.meta-item text:first-child { display:block; font-size:20rpx; color:#94a3b8; font-weight:800; }
.meta-item text:last-child { display:block; margin-top:6rpx; font-size:22rpx; color:#334155; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { display:flex; align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-hint { flex:1; min-width:0; font-size:21rpx; color:#94a3b8; }
.ghost-btn,.primary-btn { margin:0; padding:0; border:0; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#eff6ff; color:#2563eb; }
.primary-btn { background:#2563eb; color:#fff; }
.mini-btn { flex:0 0 auto; width:150rpx; height:58rpx; font-size:22rpx; }
.mini-action { flex:1; min-width:120rpx; height:60rpx; font-size:22rpx; }
.action-btn { flex:1; height:76rpx; }
.state-card { margin:16rpx 24rpx 0; padding:70rpx 30rpx; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; font-size:29rpx; font-weight:900; color:#0f172a; }
.empty-desc { margin-top:10rpx; font-size:23rpx; line-height:1.5; color:#94a3b8; text-align:center; }
.reload-btn { margin-top:24rpx; width:220rpx; height:68rpx; }
.page-bottom-space { height:40rpx; }
.popup-panel { max-height:86vh; padding:28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom)); border-radius:26rpx 26rpx 0 0; box-sizing:border-box; }
.detail-panel { height:88vh; display:flex; flex-direction:column; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.popup-title { display:block; font-size:32rpx; font-weight:900; color:#0f172a; }
.popup-subtitle { display:block; margin-top:8rpx; font-size:22rpx; color:#94a3b8; }
.popup-close { flex:0 0 auto; margin:0; padding:0; border:0; background:transparent; }
.filter-scroll { max-height:62vh; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.range-row { display:flex; align-items:center; gap:12rpx; }
.range-row > picker { flex:1; min-width:0; }
.range-input { height:76rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; display:flex; align-items:center; box-sizing:border-box; }
.range-value { font-size:24rpx; color:#0f172a; }
.range-placeholder { font-size:24rpx; color:#b8c2cf; }
.range-sep { flex:0 0 auto; font-size:22rpx; color:#94a3b8; }
.form-actions { display:flex; gap:14rpx; margin-top:26rpx; }
.tab-bar { display:flex; gap:8rpx; margin-top:22rpx; padding:6rpx; border-radius:16rpx; background:#f1f5f9; }
.tab-item { flex:1; min-width:0; padding:12rpx 4rpx; border-radius:12rpx; display:flex; flex-direction:column; align-items:center; gap:4rpx; }
.tab-item.active { background:#fff; box-shadow:0 4rpx 12rpx rgba(15,23,42,.06); }
.tab-item text:first-child { font-size:22rpx; font-weight:800; color:#64748b; }
.tab-item.active text:first-child { color:#2563eb; }
.tab-count { font-size:19rpx; color:#94a3b8; font-weight:800; }
.detail-loading { padding:80rpx 0; text-align:center; font-size:23rpx; color:#94a3b8; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-card { padding:20rpx; margin-bottom:14rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.detail-card-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.badge-row { display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.transition-text { flex:1; min-width:0; font-size:25rpx; font-weight:900; color:#0f172a; }
.detail-file { display:block; margin-top:12rpx; font-size:22rpx; line-height:1.45; color:#475569; word-break:break-all; }
.detail-meta { margin-top:12rpx; }
.detail-meta text { display:block; margin-top:6rpx; font-size:21rpx; line-height:1.5; color:#64748b; }
.detail-actions { display:flex; gap:10rpx; margin-top:16rpx; }
.change-summary-text { display:block; margin-top:12rpx; padding:12rpx 14rpx; border-radius:12rpx; background:#f8fafc; font-size:22rpx; line-height:1.5; color:#334155; }
.change-reason-text { display:block; margin-top:10rpx; font-size:21rpx; line-height:1.5; color:#475569; }
.evidence-warning { display:flex; align-items:flex-start; gap:8rpx; margin-top:12rpx; padding:12rpx 14rpx; border-radius:12rpx; background:#fff7ed; }
.evidence-warning-message { flex:1; min-width:0; font-size:21rpx; line-height:1.4; color:#c2410c; }
.timeline-card { border-left:6rpx solid #dbe5f1; }
.tab-empty { padding:90rpx 0; text-align:center; font-size:23rpx; color:#94a3b8; }
.detail-bottom-space { height:30rpx; }
.compare-panel { width:660rpx; max-width:calc(100vw - 48rpx); max-height:calc(80vh - env(safe-area-inset-top) - env(safe-area-inset-bottom)); padding:26rpx 24rpx; border-radius:24rpx; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; }
.compare-scroll { flex:1; min-height:0; margin-top:18rpx; }
.compare-pair { display:flex; align-items:center; gap:12rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; }
.compare-side { flex:1; min-width:0; }
.compare-side-label { display:block; font-size:20rpx; color:#94a3b8; font-weight:800; }
.compare-side-value { display:block; margin-top:6rpx; font-size:27rpx; font-weight:900; color:#2563eb; }
.compare-side-file { display:block; margin-top:6rpx; font-size:20rpx; line-height:1.4; color:#64748b; word-break:break-all; }
.compare-block { margin-top:16rpx; }
.compare-block-label { display:block; font-size:21rpx; font-weight:800; color:#94a3b8; }
.compare-block-value { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.5; color:#334155; }
.compare-meta { margin-top:18rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; }
.compare-meta text { display:block; margin-top:6rpx; font-size:21rpx; color:#64748b; }
button::after { border:0; }
@media screen and (max-width:480px) {
  .compare-pair { flex-direction:column; align-items:stretch; }
}
/* #ifdef APP-PLUS */
  .summary-card,.scope-tip,.query-toolbar,.list-head,.card-head,.badge-column,.meta-grid,.card-foot,.form-actions,.tab-bar,.tab-item,.detail-card-head,.badge-row,.detail-actions,.evidence-warning,.range-row,.compare-pair { gap:0; }
  .summary-card > * + *,.scope-tip > * + *,.query-toolbar > * + *,.list-head > * + *,.card-head > * + *,.meta-grid > * + *,.card-foot > * + *,.form-actions > * + *,.tab-bar > * + *,.detail-card-head > * + *,.badge-row > * + *,.detail-actions > * + *,.evidence-warning > * + *,.range-row > * + *,.compare-pair > * + * { margin-left:12rpx; }
  .badge-column > * + *,.tab-item > * + * { margin-top:6rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
