<template>
  <view class="split-card">
    <view class="split-title-row">
      <view class="split-title-main">
        <text class="split-title">{{ title }}</text>
        <text class="split-status">{{ statusLabel }}</text>
      </view>
      <button class="collapse-btn" @click="$emit('close')">收起</button>
    </view>

    <text class="split-hint">{{ hint }}</text>

    <view class="summary-grid">
      <view><text>明细</text><text>{{ detailCount }} 条</text></view>
      <view><text>固定分组</text><text>{{ summaryGroupCount() }} 个</text></view>
      <view><text>询价时效</text><text>{{ quoteTtlHours }} 小时</text></view>
      <view><text>后续流向</text><text>{{ flowLabel }}</text></view>
    </view>

    <view v-if="isSteel && !pendingClaim" class="steel-mode-panel">
      <view class="steel-mode-head">
        <view>
          <text>钢料处理方式</text>
          <text>{{ steelModeLabel() }}</text>
        </view>
        <text :class="['steel-preview-state', steelPreviewFeasible() ? 'ok' : 'blocked']">
          {{ steelPreviewStateLabel() }}
        </text>
      </view>
      <text class="steel-mode-hint">选择拆单或不拆单；候选供应商、系统价、定标和建单全部以 ERP 实时结果为准。</text>
      <view class="steel-mode-options">
        <button
          :class="steelModeClass('auto_split')"
          :disabled="!canProcess || steelModeLocked || steelLoading"
          @click="$emit('select-steel-mode', 'auto_split')"
        >
          拆单
        </button>
        <button
          :class="steelModeClass('no_split')"
          :disabled="!canProcess || steelModeLocked || steelLoading"
          @click="$emit('select-steel-mode', 'no_split')"
        >
          不拆单
        </button>
      </view>
      <view v-if="steelLoading" class="steel-preview-message">正在读取 ERP 实时可行性...</view>
      <view v-else-if="steelError" class="steel-preview-message error">{{ steelError }}</view>
      <view v-else class="steel-preview-body">
        <view v-if="steelBlockingReasons().length" class="steel-blocking-list">
          <text v-for="reason in steelBlockingReasons()" :key="reason">{{ reason }}</text>
        </view>
        <view class="steel-preview-summary">
          <view><text>预览明细</text><text>{{ steelPreviewNumber('detailCount', 'detail_count') }}</text></view>
          <view><text>预览分组</text><text>{{ steelPreviewGroups().length }}</text></view>
          <view><text>系统总价</text><text>{{ steelAmountLabel(steelPreviewValue('totalAmount', 'total_amount')) }}</text></view>
        </view>
        <view v-if="steelCandidateSuppliers().length" class="steel-candidates">
          <text class="steel-section-title">ERP 整单候选</text>
          <view v-for="(candidate, index) in steelCandidateSuppliers()" :key="candidateKey(candidate, index)" class="steel-candidate">
            <view>
              <text>{{ candidateRank(candidate, index) }} {{ candidateSupplierName(candidate) }}</text>
              <text>{{ candidatePriorityLabel(candidate) }}</text>
            </view>
            <view>
              <text>{{ candidatePriceLabel(candidate) }}</text>
              <text v-if="candidateRecommended(candidate)">推荐</text>
            </view>
          </view>
        </view>
        <view v-if="steelMode === 'no_split'" class="no-split-sites">
          <text class="steel-section-title">整单收货点</text>
          <view class="site-options no-split">
            <button
              v-for="site in receiveSites"
              :key="site.receiveSiteId"
              :class="noSplitSiteClass(site)"
              :disabled="!canProcess"
              @click="$emit('select-no-split-site', site)"
            >
              {{ site.optionLabel || site.label || site.receiveSiteName }}
            </button>
          </view>
        </view>
      </view>
    </view>

    <view v-if="steelMode !== 'no_split' && groups.length" class="group-list">
      <view v-for="(group, groupIndex) in groups" :key="groupKey(group, groupIndex)" class="group-card">
        <view class="group-head">
          <button class="group-toggle" @click="$emit('toggle-group', { group, groupIndex })">
            <uni-icons class="group-chevron" :type="isExpanded(group, groupIndex) ? 'bottom' : 'right'" size="16" color="#475569" />
            <view class="group-summary">
              <text class="group-name">{{ groupLabel(group, groupIndex) }}</text>
              <text
                v-if="groupPriceStatus(group)"
                :class="`group-price-status ${groupPriceStatus(group).key}`"
              >
                {{ groupPriceStatus(group).label }}
              </text>
              <text class="group-detail-count">· {{ groupDetails(group).length }} 条明细</text>
            </view>
          </button>

          <view class="site-options">
            <button
              v-for="site in receiveSites"
              :key="site.receiveSiteId"
              :class="siteClass(group, site)"
              :disabled="!canProcess"
              @click="$emit('select-site', { groupIndex, site })"
            >
              {{ site.optionLabel || site.label || site.receiveSiteName }}
            </button>
          </view>
        </view>

        <scroll-view v-if="isExpanded(group, groupIndex)" scroll-x class="table-scroll">
          <view class="detail-table">
            <view :class="['detail-row', 'detail-head', { 'no-drawing': !showDrawingColumn }]">
              <text>序号</text><text>名称</text><text>规格</text><text>数量</text><text v-if="showDrawingColumn">图纸</text><text>备注</text>
            </view>
            <view v-for="(detail, detailIndex) in groupDetails(group)" :key="detailKey(detail, detailIndex)" :class="['detail-row', { 'no-drawing': !showDrawingColumn }]">
              <text>{{ detailIndexLabel(detail, detailIndex) }}</text>
              <text class="detail-name">{{ detailName(detail) }}</text>
              <text>{{ detailSpecification(detail) }}</text>
              <text>{{ detailQuantity(detail) }}</text>
              <view v-if="showDrawingColumn" class="drawing-cell">
                <text :class="drawingClass(detail)">{{ drawingLabel(detail) }}</text>
                <button v-if="drawingPreviewUrl(detail)" @click.stop="$emit('preview', detail)">
                  <uni-icons type="eye" size="14" color="#2563eb" />
                </button>
                <button v-if="drawingDownloadUrl(detail)" @click.stop="$emit('download', detail)">
                  <uni-icons type="download" size="14" color="#2563eb" />
                </button>
              </view>
              <text>{{ detailRemark(detail) }}</text>
            </view>
            <view v-if="!groupDetails(group).length" class="empty-detail">当前分组暂无明细。</view>
          </view>
        </scroll-view>
      </view>
    </view>
    <view v-else-if="steelMode !== 'no_split' && refreshing" class="empty-groups">正在同步拆单明细...</view>
    <view v-else-if="steelMode !== 'no_split'" class="empty-groups">{{ pendingClaim ? '当前任务没有可查看的拆单分组。' : '当前任务没有可处理的拆单分组。' }}</view>

    <view class="split-actions">
      <button
        v-if="pendingClaim && canClaim"
        class="submit-btn"
        :disabled="claiming"
        @click="$emit('claim')"
      >
        <uni-icons type="paperplane" size="16" color="#fff" />
        <text>{{ claiming ? '领取中...' : '领取处理' }}</text>
      </button>
      <text v-else-if="pendingClaim" class="readonly-message">当前账号仅可只读查看，等待符合责任域的采购人员领取。</text>
      <template v-else-if="canProcess">
        <button v-if="!isSteel || steelMode === 'auto_split'" class="maintain-btn" :disabled="submitting || refreshing || steelLoading" @click="$emit('maintain')">
          <uni-icons type="list" size="16" color="#ffffff" />
          <text>{{ adjustmentBlocksSystemConfirm ? '查看 / 继续临时调组' : '维护临时分组' }}</text>
        </button>
        <button class="submit-btn" :disabled="submitDisabled()" @click="$emit('submit', { savedAdjustmentReady, splitAdjustmentId })">
          <uni-icons type="paperplane" size="16" color="#fff" />
          <text>{{ submitting ? '提交中...' : submitLabel() }}</text>
        </button>
      </template>
      <text v-else class="readonly-message">采购处理权限仅向 ERP 记录的领取人开放。</text>
    </view>
  </view>
</template>

<script setup>
import {
  splitGroupDisplayName,
  splitGroupPriceStatus
} from '../../api/purchase/splitGroupDisplayAdapter'

const props = defineProps({
  detailCount: { type: Number, default: 0 },
  canClaim: { type: Boolean, default: false },
  canProcess: { type: Boolean, default: true },
  claiming: { type: Boolean, default: false },
  expandedGroups: { type: Object, default: () => ({}) },
  flowLabel: { type: String, default: '确认拆单后判定' },
  groups: { type: Array, default: () => [] },
  hint: { type: String, default: '' },
  quoteTtlHours: { type: [Number, String], default: 24 },
  receiveSites: { type: Array, default: () => [] },
  refreshing: { type: Boolean, default: false },
  isSteel: { type: Boolean, default: false },
  noSplitReceiveSiteId: { type: [Number, String], default: '' },
  showDrawingColumn: { type: Boolean, default: true },
  steelError: { type: String, default: '' },
  steelLoading: { type: Boolean, default: false },
  steelMode: { type: String, default: 'auto_split' },
  steelModeLocked: { type: Boolean, default: false },
  steelPreview: { type: Object, default: () => ({}) },
  splitAdjustmentId: { type: [Number, String], default: '' },
  splitAdjustmentStatus: { type: String, default: '' },
  savedAdjustmentReady: { type: Boolean, default: false },
  adjustmentBlocksSystemConfirm: { type: Boolean, default: false },
  statusLabel: { type: String, default: '待拆单' },
  submitting: { type: Boolean, default: false },
  confirmLabel: { type: String, default: '确认拆单，自动询价/派单' },
  title: { type: String, default: '拆单处理' },
  pendingClaim: { type: Boolean, default: false }
})

defineEmits(['claim', 'close', 'download', 'maintain', 'preview', 'refresh', 'select-no-split-site', 'select-site', 'select-steel-mode', 'submit', 'toggle-group'])

function firstText(...values) {
  const value = values.find((item) => item !== undefined && item !== null && String(item).trim())
  return value === undefined ? '' : String(value).trim()
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.list)) return value.list
  return []
}

function booleanValue(value, fallback = false) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const text = firstText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return fallback
}

function steelModeLabel() {
  return props.steelMode === 'no_split' ? '整单不拆' : '规则拆单'
}

function summaryGroupCount() {
  return props.isSteel && props.steelMode === 'no_split' ? 1 : props.groups.length
}

function steelModeClass(mode) {
  return props.steelMode === mode ? 'steel-mode-btn active' : 'steel-mode-btn'
}

function steelPreviewValue(...keys) {
  const source = props.steelPreview || {}
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return ''
}

function steelPreviewNumber(...keys) {
  return firstText(steelPreviewValue(...keys), '-')
}

function steelPreviewGroups() {
  return normalizeList(props.steelPreview?.groups || props.steelPreview?.splitGroups || props.steelPreview?.split_groups)
}

function steelPreviewFeasible() {
  if (!props.isSteel) return true
  return booleanValue(props.steelPreview?.feasible ?? props.steelPreview?.isFeasible ?? props.steelPreview?.is_feasible, false)
}

function steelPreviewStateLabel() {
  if (props.steelLoading) return '读取中'
  if (props.steelError) return '预览失败'
  return steelPreviewFeasible() ? 'ERP 可提交' : 'ERP 阻塞'
}

function steelBlockingReasons() {
  return normalizeList(props.steelPreview?.blockingReasons || props.steelPreview?.blocking_reasons || props.steelPreview?.reasons)
    .map((item) => firstText(item.reason, item.message, item))
    .filter(Boolean)
}

function steelCandidateSuppliers() {
  return normalizeList(props.steelPreview?.candidateSuppliers || props.steelPreview?.candidate_suppliers || props.steelPreview?.suppliers)
}

function steelAmountLabel(value) {
  const text = firstText(value)
  if (!text) return '-'
  const number = Number(text)
  return Number.isFinite(number) ? `¥${number.toFixed(2)}` : text
}

function candidateKey(candidate = {}, index = 0) {
  return firstText(candidate.supplierId, candidate.supplier_id, candidate.supplierName, candidate.supplier_name, `candidate-${index}`)
}

function candidateRank(candidate = {}, index = 0) {
  return `#${firstText(candidate.rankNo, candidate.rank_no, index + 1)}`
}

function candidateSupplierName(candidate = {}) {
  return firstText(candidate.supplierName, candidate.supplier_name, candidate.partnerName, candidate.partner_name, '未命名供应商')
}

function candidatePriorityLabel(candidate = {}) {
  const priorities = normalizeList(candidate.groupPriorities || candidate.group_priorities || candidate.priorities)
    .map((item) => firstText(item.priority, item.label, item))
    .filter(Boolean)
  return priorities.length ? priorities.join(' / ') : 'ERP 实时候选'
}

function candidatePriceLabel(candidate = {}) {
  const amount = firstText(candidate.totalAmount, candidate.total_amount, candidate.systemAmount, candidate.system_amount)
  if (!amount) return booleanValue(candidate.priceCovered ?? candidate.price_covered, false) ? '系统价完整' : '待补价'
  return steelAmountLabel(amount)
}

function candidateRecommended(candidate = {}) {
  return booleanValue(candidate.recommended ?? candidate.isRecommended ?? candidate.is_recommended, false)
}

function noSplitSiteClass(site = {}) {
  const selectedId = firstText(props.noSplitReceiveSiteId)
  const siteId = firstText(site.receiveSiteId, site.receive_site_id, site.id)
  return selectedId && selectedId === siteId ? 'site-btn active' : 'site-btn'
}

function submitDisabled() {
  if (props.submitting || props.refreshing || props.steelLoading) return true
  if (props.adjustmentBlocksSystemConfirm) return true
  if (props.savedAdjustmentReady) return !firstText(props.splitAdjustmentId)
  if (!props.isSteel) return !props.groups.length
  if (!steelPreviewFeasible()) return true
  if (props.steelMode === 'no_split') return !firstText(props.noSplitReceiveSiteId)
  return !props.groups.length
}

function submitLabel() {
  if (props.savedAdjustmentReady) return '确认执行已保存分组'
  return props.confirmLabel
}

function groupKey(group = {}, index = 0) {
  return firstText(group.targetGroupKey, group.groupKey, group.erpGroupKey, group.erpSplitGroupKey, group.groupNo, `group-${index}`)
}

function groupLabel(group = {}, index = 0) {
  return splitGroupDisplayName(group, index)
}

function groupPriceStatus(group = {}) {
  return splitGroupPriceStatus(group)
}

function groupDetails(group = {}) {
  return Array.isArray(group.details) ? group.details : []
}

function isExpanded(group = {}, index = 0) {
  return Boolean(props.expandedGroups[groupKey(group, index)])
}

function siteSelected(group = {}, site = {}) {
  const groupId = firstText(group.receiveSiteId, group.receive_site_id)
  const siteId = firstText(site.receiveSiteId, site.receive_site_id)
  const groupName = firstText(group.receiveSiteName, group.receive_site_name)
  const siteName = firstText(site.receiveSiteName, site.receive_site_name)
  return Boolean((groupId && groupId === siteId) || (groupName && groupName === siteName))
}

function siteClass(group = {}, site = {}) {
  return siteSelected(group, site) ? 'site-btn active' : 'site-btn'
}

function detailKey(detail = {}, index = 0) {
  return firstText(detail.requestDetailId, detail.request_detail_id, detail.detailId, detail.detail_id, detail.id, detail.__detailKey, `detail-${index}`)
}

function detailIndexLabel(detail = {}, index = 0) {
  return firstText(detail.index, detail.seq, detail.lineNo, detail.line_no, index + 1)
}

function detailName(detail = {}) {
  return firstText(detail.materialName, detail.material_name, detail.partName, detail.part_name, detail.name, '未命名物料')
}

function detailSpecification(detail = {}) {
  return firstText(detail.specification, detail.spec, '-')
}

function detailQuantity(detail = {}) {
  return firstText(detail.quantity, detail.qty, detail.remainingQuantity, detail.remaining_quantity, '-')
}

function detailRemark(detail = {}) {
  return firstText(detail.remark, detail.requestDetailId, detail.request_detail_id, detail.detailId, detail.detail_id, detail.id, '-')
}

function drawingSourceRecords(detail = {}) {
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return []
  return [detail, detail.drawingSnapshot, detail.drawing_snapshot]
    .filter((source) => source && typeof source === 'object' && !Array.isArray(source))
}

function drawingField(detail = {}, ...keys) {
  return firstText(...drawingSourceRecords(detail).flatMap((source) => keys.map((key) => source[key])))
}

function drawingLabel(detail = {}) {
  const label = drawingField(detail, 'drawingStatusLabel', 'drawing_status_label', 'drawingStatus', 'drawing_status')
  if (['true', '1', 'has_drawing'].includes(label.toLowerCase())) return '有图'
  return label || (drawingPreviewUrl(detail) || drawingDownloadUrl(detail) ? '有图' : '未同步')
}

function drawingClass(detail = {}) {
  return drawingLabel(detail).includes('有') ? 'drawing-badge has-drawing' : 'drawing-badge'
}

function drawingPreviewUrl(detail = {}) {
  return drawingField(detail, 'imagePreviewUrl', 'image_preview_url', 'drawingPreviewUrl', 'drawing_preview_url', 'previewUrl', 'preview_url')
}

function drawingDownloadUrl(detail = {}) {
  return drawingField(detail, 'imageDownloadUrl', 'image_download_url', 'drawingDownloadUrl', 'drawing_download_url', 'downloadUrl', 'download_url') || drawingPreviewUrl(detail)
}
</script>

<style scoped>
.split-card { margin-top:12rpx; padding:18rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; }
.split-title-row,.split-title-main,.group-head,.site-options,.split-actions,.drawing-cell { display:flex; align-items:center; }
.split-title-row { justify-content:space-between; gap:12rpx; }
.split-title-main { gap:10rpx; }
.split-title { color:#0f172a; font-size:27rpx; font-weight:900; }
.split-status { padding:4rpx 10rpx; border:1rpx solid #fed7aa; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:19rpx; font-weight:900; }
.collapse-btn { width:auto; min-height:46rpx; margin:0; padding:0 12rpx; border:0; background:transparent; color:#64748b; font-size:20rpx; }
.split-hint { display:block; margin-top:12rpx; color:#334155; font-size:22rpx; line-height:1.55; }
.summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin:16rpx 0; }
.summary-grid view { display:grid; gap:4rpx; padding:12rpx; border-radius:9rpx; background:#f8fafc; }
.summary-grid text:first-child { color:#64748b; font-size:19rpx; }
.summary-grid text:last-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.group-list { display:grid; gap:12rpx; }
.group-card { overflow:hidden; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; }
.group-head { min-height:116rpx; padding:14rpx 16rpx; align-items:stretch; flex-direction:column; justify-content:center; gap:10rpx; flex-wrap:nowrap; }
.group-toggle { flex:1; width:100%; min-width:0; min-height:58rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; gap:9rpx; overflow:hidden; text-align:left; }
.group-chevron { flex:none; }
.group-summary { flex:1; display:flex; min-width:0; align-items:center; gap:8rpx; overflow:hidden; white-space:nowrap; }
.group-name { flex:1; min-width:0; overflow:hidden; color:#0f172a; font-size:25rpx; font-weight:900; text-overflow:ellipsis; white-space:nowrap; }
.group-detail-count { flex:none; color:#64748b; font-size:20rpx; font-weight:500; white-space:nowrap; }
.group-price-status { flex:none; padding:2rpx 10rpx; border:1rpx solid #d6b98e; border-radius:999rpx; background:#fffaf0; color:#8a5a20; font-size:19rpx; font-weight:800; line-height:30rpx; white-space:nowrap; }
.group-price-status.priced { border-color:#9fd5bc; background:#effaf4; color:#187354; }
.site-options { flex:none; justify-content:flex-end; gap:9rpx; flex-wrap:nowrap; }
.site-btn { width:auto; min-height:52rpx; margin:0; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; color:#334155; font-size:20rpx; white-space:nowrap; }
.site-btn.active { border-color:#86c9ae; background:#ecfdf5; color:#187354; }
.table-scroll { width:100%; border-top:1rpx solid #e2e8f0; background:#f8fafc; }
.detail-table { width:980rpx; padding:8rpx; box-sizing:border-box; }
.detail-row { display:grid; grid-template-columns:54rpx 210rpx 220rpx 78rpx 180rpx 180rpx; align-items:center; min-height:60rpx; padding:0 8rpx; border-top:1rpx solid #e2e8f0; color:#475569; font-size:19rpx; box-sizing:border-box; }
.detail-row.no-drawing { grid-template-columns:54rpx 210rpx 260rpx 78rpx 300rpx; }
.detail-row:nth-child(2n + 1) { background:#f1f5f9; }
.detail-head { min-height:50rpx; border-top:0; background:#fff !important; color:#64748b; font-weight:700; }
.detail-row text { padding:0 5rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-name { color:#0f172a; font-weight:900; }
.drawing-cell { gap:5rpx; }
.drawing-badge { padding:3rpx 9rpx !important; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.drawing-badge.has-drawing { background:#ecfdf5; color:#15803d; }
.drawing-cell button { width:38rpx; height:38rpx; margin:0; padding:0; border:1rpx solid #bfdbfe; border-radius:7rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.empty-detail,.empty-groups { padding:20rpx; color:#64748b; font-size:21rpx; }
.split-actions { justify-content:flex-end; gap:10rpx; margin-top:14rpx; }
.maintain-btn,.submit-btn { width:auto; min-height:58rpx; margin:0; padding:0 17rpx; border-radius:9rpx; background:#0f594d; color:#fff; display:flex; align-items:center; justify-content:center; gap:7rpx; font-size:21rpx; font-weight:900; }
.maintain-btn { border:0; }
.submit-btn { border:0; background:#2f6f5f; color:#fff; display:flex; align-items:center; justify-content:center; gap:7rpx; }
.maintain-btn[disabled],.submit-btn[disabled] { opacity:.55; }
.readonly-message { color:#64748b; font-size:21rpx; line-height:1.5; text-align:right; }
.steel-mode-panel { margin:14rpx 0; padding:14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#f8fbff; display:grid; gap:12rpx; }
.steel-mode-head { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.steel-mode-head > view { display:grid; gap:4rpx; }
.steel-mode-head > view text:first-child,.steel-section-title { color:#0f172a; font-size:22rpx; font-weight:900; }
.steel-mode-head > view text:last-child { color:#1d4ed8; font-size:20rpx; font-weight:800; }
.steel-preview-state { flex:none; padding:4rpx 10rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; }
.steel-preview-state.ok { background:#ecfdf5; color:#15803d; }
.steel-preview-state.blocked { background:#fff7ed; color:#c2410c; }
.steel-mode-hint,.steel-preview-message { color:#475569; font-size:20rpx; line-height:1.5; }
.steel-preview-message.error { color:#dc2626; }
.steel-mode-options { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.steel-mode-btn { min-height:56rpx; margin:0; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; color:#334155; font-size:21rpx; font-weight:900; }
.steel-mode-btn.active { border-color:#2f6f5f; background:#ecfdf5; color:#187354; }
.steel-preview-body { display:grid; gap:12rpx; }
.steel-preview-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8rpx; }
.steel-preview-summary view { display:grid; gap:4rpx; padding:10rpx; border-radius:8rpx; background:#fff; }
.steel-preview-summary text:first-child { color:#64748b; font-size:18rpx; }
.steel-preview-summary text:last-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.steel-blocking-list { display:grid; gap:6rpx; }
.steel-blocking-list text { padding:8rpx 10rpx; border-radius:8rpx; background:#fff7ed; color:#c2410c; font-size:19rpx; line-height:1.45; }
.steel-candidates,.no-split-sites { display:grid; gap:8rpx; }
.steel-candidate { padding:10rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.steel-candidate view { min-width:0; display:grid; gap:4rpx; }
.steel-candidate view:first-child text:first-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:20rpx; font-weight:900; }
.steel-candidate view:first-child text:last-child,.steel-candidate view:last-child text:last-child { color:#64748b; font-size:18rpx; }
.steel-candidate view:last-child { flex:none; text-align:right; }
.steel-candidate view:last-child text:first-child { color:#1d4ed8; font-size:20rpx; font-weight:900; }
.site-options.no-split { justify-content:flex-start; flex-wrap:wrap; }
</style>
