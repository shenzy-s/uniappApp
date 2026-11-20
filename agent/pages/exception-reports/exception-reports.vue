<template>
  <view v-if="canAccess" class="page">
    <view class="tabs">
      <view class="tab" :class="{ active: activePage === 'entry' }" @tap="activePage = 'entry'">异常上报</view>
      <view class="tab" :class="{ active: activePage === 'list' }" @tap="showList">历史报单</view>
    </view>

    <view v-if="activePage === 'entry'" class="entry-panel">
      <textarea v-model="content" class="content-input" maxlength="5000" placeholder="请输入异常上报内容" />
      <view class="entry-actions">
        <view class="confirm-button" :class="{ disabled: submitting }" @tap="submitReport">确认</view>
      </view>
    </view>

    <view v-else class="list-panel">
      <view class="filters">
        <picker mode="date" :value="workDate" @change="onDateChange"><view class="date-picker">{{ workDate }}</view></picker>
        <view class="query-button" :class="{ disabled: loading }" @tap="loadRecords">查询</view>
      </view>
      <view class="list-heading">
        <text>历史报单</text>
        <text class="count">{{ records.length }} 条</text>
      </view>
      <scroll-view class="record-list" scroll-y>
        <view v-for="item in records" :key="item.id" class="record">
          <view class="record-top">
            <text class="document-no"><text class="field-label">单据号：</text>{{ item.document_no || '—' }}</text>
            <view class="delete-button" :class="{ disabled: !dateState.editable || deletingId === item.id }" @tap="confirmDelete(item)">删除</view>
          </view>
          <view class="record-content"><text class="field-label">异常上报内容：</text>{{ item.remark || '—' }}</view>
          <view class="record-meta">
            <text>录入人：{{ item.created_by_name || '系统' }}</text>
            <text>录入时间：{{ formatDateTime(item.reported_at || item.created_at) }}</text>
          </view>
        </view>
        <view v-if="!loading && !records.length" class="empty">暂无历史报单</view>
        <view v-if="loading" class="empty">正在读取异常上报数据…</view>
      </scroll-view>
    </view>
  </view>
  <view v-else class="forbidden">当前账号没有异常上报权限</view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendExceptionReports,
  getBackendExceptionReportDateState,
  createBackendExceptionReport,
  deleteBackendExceptionReport
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const workDate = ref(localDateText())
const records = ref([])
const dateState = ref({ editable: false, settled: false })
const content = ref('')
const activePage = ref('entry')
const loading = ref(false)
const submitting = ref(false)
const deletingId = ref(null)
onShow(() => {
  if (canAccess.value) loadRecords()
})

function localDateText() {
  const value = new Date()
  const pad = (part) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function showList() {
  activePage.value = 'list'
  loadRecords()
}

function onDateChange(event) {
  workDate.value = event.detail.value
  loadRecords()
}

async function loadRecords() {
  if (loading.value) return
  loading.value = true
  try {
    const [result, stateResult] = await Promise.all([
      getBackendExceptionReports(workDate.value),
      getBackendExceptionReportDateState(workDate.value)
    ])
    records.value = (Array.isArray(result) ? result : []).map((item) => ({ ...item }))
    dateState.value = stateResult || { editable: false, settled: false }
  } catch (error) {
    records.value = []
    dateState.value = { editable: false, settled: false }
    uni.showToast({ title: error.message || '异常上报查询失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function submitReport() {
  const remark = String(content.value || '').trim()
  if (!remark) {
    uni.showToast({ title: '请输入异常上报内容', icon: 'none' })
    return
  }
  if (submitting.value) return
  submitting.value = true
  try {
    await createBackendExceptionReport({ work_date: localDateText(), remark })
    content.value = ''
    workDate.value = localDateText()
    activePage.value = 'list'
    await loadRecords()
    uni.showToast({ title: '异常上报单已提交', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '异常上报单提交失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

function confirmDelete(item) {
  if (!dateState.value.editable || deletingId.value) return
  uni.showModal({
    title: '删除异常上报单',
    content: '是否将此异常上报单删除？',
    confirmText: '确认',
    cancelText: '取消',
    success: async (result) => {
      if (!result.confirm) return
      deletingId.value = item.id
      try {
        await deleteBackendExceptionReport(item.id)
        await loadRecords()
        uni.showToast({ title: '异常上报单已删除', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error.message || '异常上报单删除失败', icon: 'none' })
      } finally {
        deletingId.value = null
      }
    }
  })
}
</script>

<style>
.page{display:flex;min-height:100vh;box-sizing:border-box;flex-direction:column;padding:28rpx 24rpx calc(36rpx + env(safe-area-inset-bottom));background:#f5f6f8}.tabs{display:flex;margin-bottom:18rpx;border-bottom:1rpx solid #e8ebef}.tab{flex:1;padding:18rpx 8rpx;border-bottom:4rpx solid transparent;color:#6b7280;text-align:center;font-size:27rpx}.tab.active{border-bottom-color:#1677ff;color:#1677ff;font-weight:700}.entry-panel,.list-panel{display:flex;min-height:0;flex:1;flex-direction:column}.entry-panel{flex:0 0 auto}.content-input{box-sizing:border-box;width:100%;height:360rpx;min-height:300rpx;max-height:420rpx;flex:0 0 auto;padding:20rpx;border:1rpx solid #e1e5ea;border-radius:12rpx;background:#fff;color:#1f2329;font-size:26rpx;line-height:1.55}.entry-actions{display:flex;justify-content:flex-end;padding-top:18rpx}.confirm-button,.query-button{min-width:116rpx;height:68rpx;box-sizing:border-box;padding:0 24rpx;border-radius:10rpx;background:#1677ff;color:#fff;text-align:center;font-size:25rpx;line-height:68rpx}.disabled{opacity:.45;pointer-events:none}.filters{display:flex;align-items:center;gap:14rpx;margin-bottom:20rpx}.date-picker{min-width:220rpx;height:64rpx;box-sizing:border-box;padding:0 18rpx;border:1rpx solid #e1e5ea;border-radius:10rpx;background:#fff;color:#344054;font-size:24rpx;line-height:64rpx}.query-button{min-width:100rpx;height:64rpx;line-height:64rpx}.list-heading{display:flex;align-items:center;justify-content:space-between;color:#1f2329;font-size:29rpx;font-weight:700}.count{color:#8c959f;font-size:22rpx;font-weight:400}.record-list{min-height:0;flex:1}.record{margin-bottom:14rpx;padding:20rpx;border:1rpx solid #edf0f2;border-radius:12rpx;background:#fff}.record-top{display:flex;align-items:center;justify-content:space-between;gap:14rpx}.document-no{min-width:0;overflow-wrap:anywhere;color:#263445;font-size:25rpx;font-weight:700}.field-label{color:#8c959f;font-weight:400}.delete-button{flex-shrink:0;padding:10rpx 18rpx;border-radius:8rpx;background:#fff1f0;color:#d4382d;font-size:22rpx}.record-content{margin-top:16rpx;color:#344054;font-size:25rpx;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.record-meta{display:flex;flex-direction:column;gap:8rpx;margin-top:18rpx;padding-top:14rpx;border-top:1rpx solid #f0f1f3;color:#89919c;font-size:21rpx}.empty{padding:48rpx 10rpx;color:#9aa0a6;text-align:center;font-size:24rpx}.forbidden{padding:100rpx 30rpx;color:#8a949e;text-align:center;font-size:28rpx}
</style>
