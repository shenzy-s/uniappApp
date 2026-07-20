<template>
  <view class="split-card">
    <view class="split-title-row">
      <view class="split-title-main">
        <text class="split-title">拆单处理</text>
        <text class="split-status">待拆单</text>
      </view>
      <button class="collapse-btn" @click="$emit('close')">收起</button>
    </view>

    <text class="split-hint">{{ hint }}</text>

    <view class="summary-grid">
      <view><text>明细</text><text>{{ detailCount }} 条</text></view>
      <view><text>固定分组</text><text>{{ groups.length }} 个</text></view>
      <view><text>询价时效</text><text>{{ quoteTtlHours }} 小时</text></view>
      <view><text>后续流向</text><text>{{ flowLabel }}</text></view>
    </view>

    <view v-if="groups.length" class="group-list">
      <view v-for="(group, groupIndex) in groups" :key="groupKey(group, groupIndex)" class="group-card">
        <view class="group-head">
          <button class="group-toggle" @click="$emit('toggle-group', { group, groupIndex })">
            <uni-icons :type="isExpanded(group, groupIndex) ? 'bottom' : 'right'" size="16" color="#475569" />
            <view>
              <text>{{ groupLabel(group, groupIndex) }}</text>
              <text>{{ groupDetails(group).length }} 条明细</text>
            </view>
          </button>

          <view class="site-options">
            <button
              v-for="site in receiveSites"
              :key="site.receiveSiteId"
              :class="siteClass(group, site)"
              @click="$emit('select-site', { groupIndex, site })"
            >
              {{ site.optionLabel || site.label || site.receiveSiteName }}
            </button>
          </view>
        </view>

        <scroll-view v-if="isExpanded(group, groupIndex)" scroll-x class="table-scroll">
          <view class="detail-table">
            <view class="detail-row detail-head">
              <text>序号</text><text>名称</text><text>规格</text><text>数量</text><text>图纸</text><text>备注</text>
            </view>
            <view v-for="(detail, detailIndex) in groupDetails(group)" :key="detailKey(detail, detailIndex)" class="detail-row">
              <text>{{ detailIndexLabel(detail, detailIndex) }}</text>
              <text class="detail-name">{{ detailName(detail) }}</text>
              <text>{{ detailSpecification(detail) }}</text>
              <text>{{ detailQuantity(detail) }}</text>
              <view class="drawing-cell">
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
    <view v-else class="empty-groups">当前任务没有可处理的拆单分组。</view>

    <view class="split-actions">
      <button class="refresh-btn" :disabled="refreshing" @click="$emit('refresh')">
        {{ refreshing ? '刷新中...' : '刷新拆单' }}
      </button>
      <button class="submit-btn" :disabled="submitting || !groups.length" @click="$emit('submit')">
        <uni-icons type="paperplane" size="16" color="#fff" />
        <text>{{ submitting ? '提交中...' : '确认拆单，自动询价/派单' }}</text>
      </button>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  detailCount: { type: Number, default: 0 },
  expandedGroups: { type: Object, default: () => ({}) },
  flowLabel: { type: String, default: '确认拆单后判定' },
  groups: { type: Array, default: () => [] },
  hint: { type: String, default: '' },
  quoteTtlHours: { type: [Number, String], default: 24 },
  receiveSites: { type: Array, default: () => [] },
  refreshing: { type: Boolean, default: false },
  submitting: { type: Boolean, default: false }
})

defineEmits(['close', 'download', 'preview', 'refresh', 'select-site', 'submit', 'toggle-group'])

function firstText(...values) {
  const value = values.find((item) => item !== undefined && item !== null && String(item).trim())
  return value === undefined ? '' : String(value).trim()
}

function groupKey(group = {}, index = 0) {
  return firstText(group.targetGroupKey, group.groupKey, group.erpGroupKey, group.erpSplitGroupKey, group.groupNo, `group-${index}`)
}

function groupLabel(group = {}, index = 0) {
  return firstText(group.groupName, group.group_name, group.name, group.groupNo, group.group_no, `拆单分组 ${index + 1}`)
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

function drawingLabel(detail = {}) {
  const label = firstText(detail.drawingStatusLabel, detail.drawing_status_label, detail.drawingFlag, detail.drawing_flag)
  if (['true', '1', 'has_drawing'].includes(label.toLowerCase())) return '有图'
  return label || (drawingPreviewUrl(detail) || drawingDownloadUrl(detail) ? '有图' : '无图')
}

function drawingClass(detail = {}) {
  return drawingLabel(detail).includes('有') ? 'drawing-badge has-drawing' : 'drawing-badge'
}

function drawingPreviewUrl(detail = {}) {
  return firstText(detail.drawingPreviewUrl, detail.drawing_preview_url, detail.imagePreviewUrl, detail.image_preview_url, detail.previewUrl, detail.preview_url)
}

function drawingDownloadUrl(detail = {}) {
  return firstText(detail.drawingDownloadUrl, detail.drawing_download_url, detail.imageDownloadUrl, detail.image_download_url, detail.downloadUrl, detail.download_url, drawingPreviewUrl(detail))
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
.group-head { min-height:78rpx; padding:10rpx 12rpx; justify-content:space-between; gap:10rpx; flex-wrap:wrap; }
.group-toggle { width:auto; min-width:180rpx; min-height:52rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; gap:7rpx; text-align:left; }
.group-toggle view { display:grid; gap:2rpx; }
.group-toggle text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.group-toggle text:last-child { color:#64748b; font-size:19rpx; }
.site-options { gap:7rpx; flex-wrap:wrap; }
.site-btn { width:auto; min-height:48rpx; margin:0; padding:0 13rpx; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; color:#334155; font-size:19rpx; }
.site-btn.active { border-color:#86c9ae; background:#ecfdf5; color:#187354; }
.table-scroll { width:100%; border-top:1rpx solid #e2e8f0; background:#f8fafc; }
.detail-table { width:980rpx; padding:8rpx; box-sizing:border-box; }
.detail-row { display:grid; grid-template-columns:54rpx 210rpx 220rpx 78rpx 180rpx 180rpx; align-items:center; min-height:60rpx; padding:0 8rpx; border-top:1rpx solid #e2e8f0; color:#475569; font-size:19rpx; box-sizing:border-box; }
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
.refresh-btn,.submit-btn { width:auto; min-height:58rpx; margin:0; padding:0 17rpx; border-radius:9rpx; font-size:21rpx; font-weight:900; }
.refresh-btn { border:1rpx solid #bfdbfe; background:#eff6ff; color:#1d4ed8; }
.submit-btn { border:0; background:#2f6f5f; color:#fff; display:flex; align-items:center; justify-content:center; gap:7rpx; }
.refresh-btn[disabled],.submit-btn[disabled] { opacity:.55; }
</style>
