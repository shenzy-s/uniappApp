<template>
  <view class="workbench-reminder" :style="safeAreaStyle">
    <button v-if="props.showTrigger" class="workbench-reminder-trigger" @click.stop="openPanel">
      <uni-icons type="notification-filled" size="20" color="#28725f" />
      <text v-if="triggerBadgeCount" class="workbench-reminder-badge">{{ triggerBadgeText }}</text>
    </button>

    <view v-if="layerVisible" :class="expanded ? 'message-layer expanded' : 'message-layer'" :style="messageLayerStyle">
      <view v-if="expanded" class="message-mask"></view>
      <view class="message-box">
        <view class="message-wrap">
          <view class="message-summary" @click="toggleInline">
            <view class="message-icon">
              <uni-icons type="notification-filled" size="18" color="#ffffff" />
            </view>
            <view class="message-main">
              <view class="message-title-row">
                <text class="message-title">待办提醒</text>
                <uni-badge :text="reminderStore.total.value" type="warning" size="small" />
              </view>
              <text class="message-desc">{{ bannerText }}</text>
            </view>
            <view :class="expanded ? 'message-arrow expanded' : 'message-arrow'">
              <uni-icons type="right" size="18" color="#c2410c" />
            </view>
          </view>

          <view :class="expanded ? 'inline-panel expanded' : 'inline-panel collapsed'" :style="expanded ? { maxHeight: panelMaxHeight } : {}">
            <view class="inline-panel-inner">
              <view class="inline-head">
                <button v-if="isDetailMode" class="back-btn" @click.stop="showList">
                  <uni-icons type="left" size="16" color="#475569" />
                </button>
                <view class="panel-title-wrap">
                  <text class="panel-title">{{ panelTitle }}</text>
                  <text class="panel-subtitle">{{ panelSubtitle }}</text>
                </view>
              </view>

              <scroll-view scroll-y class="inline-scroll" :style="{ maxHeight: scrollMaxHeight }">
                <view v-if="!isDetailMode" class="todo-list">
                  <view
                    v-for="item in items"
                    :key="item.id"
                    class="todo-item"
                    @click.stop="openItemDetail(item)"
                  >
                    <view class="todo-item-main">
                      <view class="todo-item-title-row">
                        <text class="todo-item-title">{{ item.title || '待处理事项' }}</text>
                        <text :class="['todo-badge', badgeClass(item)]">{{ item.badge || item.label || '待处理' }}</text>
                      </view>
                      <text class="todo-item-subtitle">{{ item.subtitle || item.groupLabel || '请及时处理' }}</text>
                      <text class="todo-item-meta">{{ item.raw?.activityText || item.groupLabel || item.label || '待处理' }}</text>
                    </view>
                    <uni-icons type="right" size="16" color="#94a3b8" />
                  </view>
                </view>

                <view v-else-if="isApprovalItem" class="detail-section">
                  <view class="detail-grid">
                    <view class="detail-row">
                      <text class="detail-label">采购申请</text>
                      <text class="detail-value">{{ approvalBusinessNo }}</text>
                    </view>
                    <view class="detail-row">
                      <text class="detail-label">当前节点</text>
                      <text class="detail-value">{{ approvalNodeName }}</text>
                    </view>
                    <view class="detail-row">
                      <text class="detail-label">流程类型</text>
                      <text class="detail-value">采购申请审批</text>
                    </view>
                    <view class="detail-row">
                      <text class="detail-label">处理动作</text>
                      <text class="detail-value">{{ actionMode === 'reject' ? '驳回' : '通过' }}</text>
                    </view>
                  </view>

                  <view class="action-switch">
                    <button :class="actionMode === 'approve' ? 'switch-btn active' : 'switch-btn'" @click.stop="actionMode = 'approve'">通过</button>
                    <button :class="actionMode === 'reject' ? 'switch-btn danger active' : 'switch-btn danger'" @click.stop="actionMode = 'reject'">驳回</button>
                  </view>

                  <textarea
                    v-model="comment"
                    class="comment-input"
                    :placeholder="actionMode === 'reject' ? '驳回时必须填写处理意见' : '可填写处理意见'"
                    placeholder-class="placeholder"
                    maxlength="200"
                  />
                  <text class="comment-count">{{ comment.length }} / 200</text>
                </view>

                <view v-else class="detail-section">
                  <view class="workbench-card">
                    <text class="workbench-title">{{ activeItemTitle }}</text>
                    <text class="workbench-subtitle">{{ activeItemSubtitle }}</text>
                    <text v-if="activeItem?.badge" class="workbench-badge">{{ activeItem.badge }}</text>
                  </view>
                  <view class="detail-grid compact-grid">
                    <view class="detail-row">
                      <text class="detail-label">事项类型</text>
                      <text class="detail-value">{{ activeItemLabel }}</text>
                    </view>
                    <view class="detail-row">
                      <text class="detail-label">当前状态</text>
                      <text class="detail-value">{{ activeItemStatusText }}</text>
                    </view>
                  </view>
                  <text class="workbench-tip">该事项需要进入对应业务页面继续处理。</text>
                </view>
              </scroll-view>

              <view class="panel-actions">
                <button class="later-action" @click.stop="handleLaterFromPanel">稍后处理</button>
                <button
                  v-if="isDetailMode && isApprovalItem"
                  :class="[actionMode === 'reject' ? 'primary-action danger' : 'primary-action', submitting ? 'is-disabled' : '']"
                  :disabled="submitting"
                  @click.stop="submitApproval"
                >
                  {{ submitting ? '处理中...' : actionMode === 'reject' ? '确认驳回' : '确认通过' }}
                </button>
                <button v-else-if="isDetailMode" class="primary-action" @click.stop="navigateToActive">去处理</button>
                <button v-else class="primary-action" @click.stop="openFirstItem">查看事项</button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { purchaseApprovalApi } from '../../api/purchase/approval'
import { useToast } from '../../hooks/useToast'
import { useWorkbenchReminderStore } from '../../store/workbenchReminder'

const toast = useToast()
const reminderStore = useWorkbenchReminderStore()
const props = defineProps({
  showTrigger: {
    type: Boolean,
    default: false
  }
})
const messagePopup = ref(null)
const activeItem = ref(null)
const actionMode = ref('approve')
const comment = ref('')
const submitting = ref(false)
const expanded = ref(false)
const viewMode = ref('list')
const viewportHeight = ref(0)
const statusBarHeight = ref(0)
const currentRoute = ref('')
let isH5Runtime = false
// #ifdef H5
isH5Runtime = true
// #endif

const items = computed(() => reminderStore.items.value)
const bannerVisible = computed(() => reminderStore.bannerVisible.value)
const layerVisible = computed(() => bannerVisible.value || (props.showTrigger && reminderStore.panelOpen.value))
const triggerBadgeCount = computed(() => Number(reminderStore.total.value || 0))
const triggerBadgeText = computed(() => (triggerBadgeCount.value > 99 ? '99+' : String(triggerBadgeCount.value)))
const bannerText = computed(() => {
  const groups = reminderGroups.value
  const suffix = groups.length ? `：${groups.map((group) => `${group.label} ${group.count}`).join(' / ')}` : ''
  return `待处理 ${reminderStore.total.value} 条${suffix}`
})
const reminderGroups = computed(() => {
  const groupMap = new Map()
  items.value.forEach((item) => {
    const key = item.category || item.source || 'todo'
    const label = categoryLabel(key, item)
    const current = groupMap.get(key) || { key, label, count: 0 }
    current.count += 1
    groupMap.set(key, current)
  })
  return Array.from(groupMap.values())
})
const isDetailMode = computed(() => viewMode.value === 'detail')
const panelTitle = computed(() => (isDetailMode.value ? activeItemTitle.value : `待处理事项 ${reminderStore.total.value} 条`))
const panelSubtitle = computed(() => (isDetailMode.value ? activeItemSubtitle.value : listSubtitle.value))
const listSubtitle = computed(() => reminderGroups.value.map((group) => `${group.label} ${group.count}`).join(' / ') || '请选择事项处理')
const panelMaxHeight = computed(() => {
  const height = viewportHeight.value || 680
  return `${Math.max(300, height - 210)}px`
})
const scrollMaxHeight = computed(() => {
  const height = viewportHeight.value || 680
  return `${Math.max(150, height - 420)}px`
})
const safeAreaStyle = computed(() => ({
  '--workbench-status-bar-height': `${statusBarHeight.value}px`
}))
const isCustomNavigationPage = computed(() => currentRoute.value === 'pages/index/index')
const messageLayerStyle = computed(() => {
  if (isH5Runtime) {
    return {
      top: '54px',
      bottom: 'auto'
    }
  }
  return {
    top: isCustomNavigationPage.value ? `${statusBarHeight.value + 54}px` : '10px',
    bottom: 'auto'
  }
})
const activeItemTitle = computed(() => activeItem.value?.title || '待处理事项')
const activeItemSubtitle = computed(() => activeItem.value?.subtitle || activeItem.value?.groupLabel || '请及时处理')
const activeItemLabel = computed(() => activeItem.value?.groupLabel || activeItem.value?.label || '待处理事项')
const activeItemStatusText = computed(() => activeItem.value?.raw?.activityText || activeItem.value?.badge || activeItem.value?.label || '待处理')
const isApprovalItem = computed(() => activeItem.value?.type === 'approval')
const approvalBusinessNo = computed(() => activeItem.value?.raw?.businessNo || '-')
const approvalNodeName = computed(() => activeItem.value?.raw?.nodeName || '采购主管审批')

function selectItem(item) {
  activeItem.value = item
  actionMode.value = 'approve'
  comment.value = ''
}

function updateViewportHeight() {
  try {
    const info = typeof uni.getWindowInfo === 'function'
      ? uni.getWindowInfo()
      : (typeof uni.getSystemInfoSync === 'function' ? uni.getSystemInfoSync() : {})
    viewportHeight.value = Number(info.windowHeight || info.screenHeight || 0) || 0
    statusBarHeight.value = Number(info.statusBarHeight || 0)
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    currentRoute.value = pages.length ? (pages[pages.length - 1]?.route || '') : ''
  } catch (error) {
    viewportHeight.value = 0
    statusBarHeight.value = 0
    currentRoute.value = ''
  }
}

function categoryLabel(category, item = {}) {
  if (category === 'purchase') return '采购'
  if (category === 'work_order') return '工单'
  if (category === 'abnormal') return '异常'
  if (category === 'quality') return '质检'
  return item.groupLabel || item.label || '待办'
}

function badgeClass(item = {}) {
  if (item.category === 'abnormal' || item.label === '异常') return 'danger'
  if (item.category === 'quality' || item.label === '待质检') return 'success'
  if (item.category === 'purchase' || item.type === 'approval') return 'warning'
  return 'primary'
}

function showList() {
  viewMode.value = 'list'
}

function openItemDetail(item) {
  selectItem(item)
  viewMode.value = 'detail'
}

function openFirstItem() {
  openItemDetail(activeItem.value || reminderStore.firstItem.value || items.value[0])
}

function handleLater() {
  void reminderStore.suppressCurrent()
  messagePopup.value?.close?.()
}

function setMessageMask(show) {
  if (!messagePopup.value) return
  if (show) {
    messagePopup.value.maskShow = true
    return
  }
  messagePopup.value.closeMask?.()
}

function unlockPageScrollForMessage() {
  // #ifdef H5
  const body = document.body
  const html = document.documentElement
  if (body) {
    body.style.overflow = 'visible'
    body.style.overflowY = 'auto'
  }
  if (html) {
    html.style.overflow = 'visible'
    html.style.overflowY = 'auto'
  }
  // #endif
}

function openMessagePopup(showMask = false) {
  nextTick(() => {
    setMessageMask(showMask)
    messagePopup.value?.open?.('message')
    nextTick(() => {
      setMessageMask(showMask)
      unlockPageScrollForMessage()
    })
  })
}

function toggleInline() {
  if (expanded.value) {
    expanded.value = false
    reminderStore.closePanel()
    openMessagePopup(false)
    return
  }
  selectItem(reminderStore.firstItem.value || items.value[0])
  viewMode.value = 'list'
  reminderStore.openPanel()
  expanded.value = true
  openMessagePopup(true)
}

function handleLaterFromPanel() {
  void reminderStore.suppressCurrent()
  expanded.value = false
  viewMode.value = 'list'
  messagePopup.value?.close?.()
}

function onMessagePopupChange(event) {
  if (!event?.show && bannerVisible.value) {
    openMessagePopup(expanded.value)
  }
  if (event?.show) {
    setMessageMask(expanded.value)
    unlockPageScrollForMessage()
  } else {
    unlockPageScrollForMessage()
  }
}

function navigateToActive() {
  if (!activeItem.value?.appPath) return
  expanded.value = false
  viewMode.value = 'list'
  reminderStore.closePanel()
  messagePopup.value?.close?.()
  uni.navigateTo({ url: activeItem.value.appPath })
}

async function submitApproval() {
  if (!isApprovalItem.value || submitting.value) return
  if (actionMode.value === 'reject' && !comment.value.trim()) {
    toast.showToast('驳回时请填写处理意见')
    return
  }

  const raw = activeItem.value.raw || {}
  submitting.value = true
  try {
    const payload = {
      taskId: raw.taskId || undefined,
      requestId: raw.requestId || undefined,
      sourceMode: raw.sourceMode || undefined,
      expectedDate: raw.expectedDate || undefined,
      comment: comment.value.trim(),
    }
    const response = actionMode.value === 'reject'
      ? await purchaseApprovalApi.reject(payload)
      : await purchaseApprovalApi.approve(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '处理失败')
      return
    }
    toast.showSuccessToast('处理成功')
    reminderStore.clearSuppress()
    await reminderStore.refresh({ force: true })
    if (items.value.length) {
      selectItem(items.value[0])
      viewMode.value = 'list'
      expanded.value = true
    } else {
      expanded.value = false
      viewMode.value = 'list'
      reminderStore.closePanel()
      messagePopup.value?.close?.()
    }
  } finally {
    submitting.value = false
  }
}

async function openPanel() {
  if (!items.value.length && !reminderStore.loading.value) {
    await reminderStore.refresh({ force: true })
  }
  selectItem(reminderStore.firstItem.value || items.value[0])
  viewMode.value = 'list'
  reminderStore.openPanel()
  expanded.value = true
  openMessagePopup(true)
}

function closePanel() {
  expanded.value = false
  viewMode.value = 'list'
  reminderStore.closePanel()
  messagePopup.value?.close?.()
}

defineExpose({
  open: openPanel,
  close: closePanel
})

watch(items, (next) => {
  if (!next.length) {
    activeItem.value = null
    expanded.value = false
    viewMode.value = 'list'
    reminderStore.closePanel()
    messagePopup.value?.close?.()
    return
  }
  if (!activeItem.value || !next.some((item) => item.id === activeItem.value.id)) {
    activeItem.value = next[0]
  }
})

watch(bannerVisible, (next) => {
  if (next) {
    openMessagePopup(expanded.value)
  } else {
    messagePopup.value?.close?.()
  }
})

watch(expanded, (next) => {
  if (bannerVisible.value) {
    setMessageMask(next)
  }
})

onMounted(() => {
  updateViewportHeight()
  reminderStore.refresh()
  if (bannerVisible.value) {
    openMessagePopup(expanded.value)
  }
})

onBeforeUnmount(() => {
  unlockPageScrollForMessage()
})

onShow(() => {
  updateViewportHeight()
  reminderStore.refresh({ force: true })
})
</script>

<style scoped>
.workbench-reminder { flex: 0 0 auto; display: flex; align-items: center; justify-content: center; }
.workbench-reminder-trigger { position: relative; width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 1rpx solid #b7ead8; border-radius: 999rpx; background: #ecfdf5; display: flex; align-items: center; justify-content: center; line-height: 60rpx; box-shadow: 0 8rpx 18rpx rgba(40,114,95,.12); box-sizing: border-box; }
.workbench-reminder-trigger::after { border: 0; }
.workbench-reminder-badge { position: absolute; top: -7rpx; right: -8rpx; min-width: 28rpx; height: 28rpx; padding: 0 7rpx; border-radius: 999rpx; background: #ef4444; color: #fff; font-size: 18rpx; line-height: 28rpx; font-weight: 900; box-sizing: border-box; text-align: center; border: 2rpx solid #fff; }
.message-layer { position:fixed; left:0; right:0; z-index:320; pointer-events:none; }
.message-mask { position:fixed; left:0; right:0; top:0; bottom:0; z-index:0; background:rgba(15,23,42,.36); pointer-events:auto; }
.message-box { position:relative; z-index:1; padding:12rpx 20rpx 0; box-sizing:border-box; pointer-events:auto; }
.message-layer.expanded .message-box { width:100%; max-height:calc(100vh - 180rpx); }
:deep(.uni-popup.top), :deep(.uni-popup.fixforpc-top) { top:calc(var(--workbench-status-bar-height, 0px) + 44px); z-index:320; }
:deep(.uni-popup.top .uni-transition), :deep(.uni-popup.fixforpc-top .uni-transition) { top:calc(var(--workbench-status-bar-height, 0px) + 44px) !important; }
:deep(.uni-popup.top .uni-popup__wrapper), :deep(.uni-popup.fixforpc-top .uni-popup__wrapper) { top:0 !important; }
:deep(.uni-popup-message) { padding:12rpx 20rpx 0; box-sizing:border-box; }
:deep(.uni-popup-message__box) { width:100%; max-width:none; margin:0; padding:0; border:0; border-radius:20rpx; background:transparent; box-shadow:0 16rpx 40rpx rgba(15,23,42,.18); overflow:hidden; }
.message-wrap { padding:0; background:#fff; border:2rpx solid #f1d7b3; border-radius:20rpx; overflow:hidden; box-shadow:0 16rpx 40rpx rgba(15,23,42,.18); }
.message-summary { padding:18rpx 20rpx; display:flex; align-items:center; gap:14rpx; background:#fffaf0; }
.message-summary:active { background:#fff7e6; }
.message-icon { width:44rpx; height:44rpx; border-radius:50%; background:#f59e0b; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 8rpx 16rpx rgba(245,158,11,.24); }
.message-main { flex:1; min-width:0; }
.message-title-row { display:flex; align-items:center; gap:8rpx; }
.message-title { display:block; font-size:25rpx; font-weight:900; color:#1f2937; line-height:1.25; }
.message-desc { display:block; margin-top:5rpx; font-size:22rpx; color:#4b5563; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.message-arrow { flex-shrink:0; width:36rpx; height:36rpx; display:flex; align-items:center; justify-content:center; transform:rotate(0deg); transition:transform .24s ease; }
.message-arrow.expanded { transform:rotate(-90deg); }
.inline-panel {
  background:#ffffff;
  border-top:2rpx solid #f5e6d2;
  overflow:hidden;
  transition:max-height .28s ease, opacity .22s ease;
}
.inline-panel.collapsed {
  max-height:0;
  opacity:0;
  border-top-width:0;
}
.inline-panel.expanded {
  max-height:68vh;
  opacity:1;
}
.inline-panel-inner {
  height:100%;
  padding:0 22rpx 0;
  transform:translateY(-18rpx);
  transition:transform .28s ease, opacity .22s ease;
  opacity:0;
  display:flex;
  flex-direction:column;
  box-sizing:border-box;
  overflow:hidden;
}
.inline-panel.expanded .inline-panel-inner {
  transform:translateY(0);
  opacity:1;
}
.inline-head {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16rpx;
  margin:18rpx 0 16rpx;
  padding:0 0 0 18rpx;
  border-left:8rpx solid #f59e0b;
}
.back-btn { width:54rpx; height:54rpx; min-height:54rpx; padding:0; border-radius:50%; background:#f8fafc; border:2rpx solid #e2e8f0; display:flex; align-items:center; justify-content:center; line-height:54rpx; flex-shrink:0; }
.back-btn:active { background:#eef2f7; }
.panel-title-wrap { flex:1; min-width:0; }
.panel-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#111827; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.panel-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#6b7280; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:58rpx; height:58rpx; border-radius:50%; background:#f8fafc; }
.inline-scroll {
  flex:1;
  min-height:0;
  max-height:58vh;
  padding-bottom:10rpx;
  box-sizing:border-box;
}
.todo-list { display:flex; flex-direction:column; gap:12rpx; padding:2rpx 0 4rpx; }
.todo-item { min-height:118rpx; padding:16rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e8edf5; display:flex; align-items:center; gap:12rpx; }
.todo-item:active { background:#f8fafc; }
.todo-item-main { flex:1; min-width:0; }
.todo-item-title-row { display:flex; align-items:center; gap:10rpx; }
.todo-item-title { flex:1; min-width:0; color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-item-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-item-meta { display:block; margin-top:6rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-badge { flex-shrink:0; max-width:120rpx; padding:6rpx 10rpx; border-radius:999rpx; font-size:20rpx; line-height:1.2; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-badge.primary { background:#eaf2ff; color:#1d64d8; }
.todo-badge.warning { background:#fff7ed; color:#c2410c; }
.todo-badge.danger { background:#fff1f2; color:#dc2626; }
.todo-badge.success { background:#ecfdf5; color:#047857; }
.detail-section {
  margin-top:10rpx;
  padding:0;
  border-radius:0;
  background:transparent;
  border:0;
}
.detail-grid {
  border-radius:18rpx;
  overflow:hidden;
  background:#fff;
  border:2rpx solid #e8edf5;
}
.compact-grid { margin-top:14rpx; }
.detail-row {
  min-height:68rpx;
  padding:0 18rpx;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16rpx;
  background:#fff;
  border-bottom:2rpx solid #f1f5f9;
}
.detail-row:last-child { border-bottom:0; }
.detail-label { color:#6b7280; font-size:22rpx; }
.detail-value { flex:1; min-width:0; text-align:right; color:#111827; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.action-switch {
  display:flex;
  margin-top:16rpx;
  gap:10rpx;
  padding:0;
  border-radius:18rpx;
  background:transparent;
  border:0;
}
.switch-btn { flex:1; height:64rpx; min-height:64rpx; padding:0; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#475569; font-size:24rpx; line-height:64rpx; font-weight:900; display:flex; align-items:center; justify-content:center; text-align:center; }
.switch-btn.active { background:#eaf2ff; border-color:#2f7df6; color:#1d64d8; box-shadow:0 8rpx 18rpx rgba(47,125,246,.12); }
.switch-btn.danger.active { background:#fff1f2; border-color:#ef4444; color:#dc2626; box-shadow:0 8rpx 18rpx rgba(239,68,68,.10); }
.comment-input { width:100%; height:142rpx; margin-top:16rpx; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; font-size:24rpx; line-height:1.45; box-sizing:border-box; }
.placeholder { color:#94a3b8; }
.comment-count { display:block; margin-top:6rpx; text-align:right; color:#94a3b8; font-size:20rpx; }
.workbench-card { padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #edf2f7; }
.workbench-title { display:block; font-size:28rpx; font-weight:900; color:#0f172a; line-height:1.35; }
.workbench-subtitle { display:block; margin-top:8rpx; font-size:23rpx; color:#64748b; line-height:1.45; }
.workbench-badge { display:inline-flex; margin-top:12rpx; padding:7rpx 12rpx; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:21rpx; font-weight:800; }
.workbench-tip { display:block; margin-top:12rpx; color:#64748b; font-size:22rpx; }
.panel-actions {
  flex-shrink:0;
  display:flex;
  gap:14rpx;
  margin-top:12rpx;
  padding:14rpx 0 18rpx;
  border-top:2rpx solid #eef2f7;
  background:#fff;
  box-shadow:0 -10rpx 20rpx rgba(255,255,255,.96);
}
.later-action,.primary-action { flex:1; height:82rpx; min-height:82rpx; padding:0; border-radius:18rpx; font-size:26rpx; line-height:82rpx; font-weight:900; display:flex; align-items:center; justify-content:center; text-align:center; }
.later-action { background:#ffffff; border:2rpx solid #cfd8e6; color:#334155; }
.later-action:active { background:#f1f5f9; }
.primary-action { background:linear-gradient(180deg,#3b82f6 0%,#2563eb 100%); color:#fff; box-shadow:0 14rpx 26rpx rgba(37,99,235,.28); }
.primary-action:active { background:#1d4ed8; }
.primary-action.danger { background:linear-gradient(180deg,#f87171 0%,#ef4444 100%); box-shadow:0 14rpx 26rpx rgba(239,68,68,.20); }
.primary-action.danger:active { background:#dc2626; }
.primary-action.is-disabled { opacity:.65; }
/* #ifdef APP-PLUS */
.message-summary,.inline-head,.todo-list,.todo-item,.todo-item-title-row,.action-switch,.panel-actions { gap:0; }
.message-summary > * + * { margin-left:14rpx; }
.inline-head > * + *,.todo-item > * + *,.todo-item-title-row > * + *,.action-switch > * + *,.panel-actions > * + * { margin-left:12rpx; }
.todo-list > * + * { margin-top:12rpx; }
/* #endif */
</style>
