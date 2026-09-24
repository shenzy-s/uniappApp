<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head"><view class="title">基础数据变更记录</view><view class="sub">记录新增、修改、删除及系统自动处理</view></view>
    <view class="filters">
      <picker mode="date" :value="workDate" @change="onDateChange"><view class="picker">日期：{{ workDate }}<text>›</text></view></picker>
      <input class="search" v-model="actorName" placeholder="按操作者筛选（可选）" @confirm="load" />
      <button class="refresh" @tap="load">查询</button>
    </view>
    <view v-if="loading" class="empty">正在读取记录...</view>
    <view v-else-if="!records.length" class="empty">当天暂无变更记录</view>
    <view v-for="item in records" :key="item.id" class="record">
      <view class="record-head"><text>{{ item.actor_name || '系统' }}</text><text>{{ formatDate(item.created_at) }}</text></view>
      <view class="record-title">{{ actionLabel(item.action) }} {{ item.table_name }} #{{ item.record_id }}</view>
      <view class="record-detail" v-if="item.before">修改前：{{ compact(item.before) }}</view>
      <view class="record-detail" v-if="item.after">修改后：{{ compact(item.after) }}</view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendAuditLogs } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'manager'].includes(user.role)))
const workDate = ref(localDate())
const actorName = ref('')
const records = ref([])
const loading = ref(false)
onShow(load)
function localDate() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
function onDateChange(event) { workDate.value = event.detail.value; load() }
async function load() {
  if (!canAccess.value) return uni.navigateBack()
  loading.value = true
  try { records.value = await getBackendAuditLogs({ startDate: workDate.value, endDate: workDate.value, actorName: actorName.value, limit: 100 }) }
  catch (error) { uni.showToast({ title: error.message || '变更记录加载失败', icon: 'none' }) }
  finally { loading.value = false }
}
function actionLabel(value) { return ({ create: '新增', update: '修改', delete: '删除', system: '系统处理' }[value] || value || '操作') }
function formatDate(value) { return value ? String(value).replace('T', ' ').slice(0, 19) : '' }
function compact(value) { try { return JSON.stringify(value, null, 0) } catch (error) { return String(value) } }
</script>

<style>
.page { min-height: 100vh; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }.title { color: #1f2329; font-size: 34rpx; font-weight: 700; }.sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; }
.filters { display: flex; gap: 12rpx; margin-bottom: 18rpx; }.picker, .search { height: 72rpx; box-sizing: border-box; padding: 0 16rpx; border-radius: 10rpx; background: #fff; color: #333; font-size: 24rpx; }.picker { display: flex; align-items: center; justify-content: space-between; width: 260rpx; }.picker text { color: #aaa; font-size: 32rpx; }.search { min-width: 0; flex: 1; }.refresh { width: 112rpx; height: 72rpx; line-height: 72rpx; padding: 0; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 24rpx; }.refresh::after { border: 0; }
.record { margin-bottom: 12rpx; padding: 20rpx; border-radius: 10rpx; background: #fff; }.record-head { display: flex; justify-content: space-between; color: #8c959f; font-size: 21rpx; }.record-title { margin-top: 12rpx; color: #1f2329; font-size: 26rpx; font-weight: 600; }.record-detail { margin-top: 8rpx; color: #66707a; font-size: 21rpx; word-break: break-all; }.empty { padding: 60rpx 0; color: #9aa0a6; text-align: center; font-size: 24rpx; }
</style>
