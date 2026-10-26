<template>
  <view class="card">
    <view v-if="card.type !== 'table'" class="card-title">{{ card.title }}</view>

    <view v-if="card.type === 'metrics'" class="metrics">
      <view class="metric" v-for="(item, i) in card.items" :key="i">
        <view class="metric-value">{{ item.value }}</view>
        <view class="metric-label">{{ item.label }}</view>
      </view>
    </view>

    <view v-else-if="card.type === 'table'" class="table-card">
      <view class="table-card-head">
        <view class="table-card-title">{{ card.title }}</view>
        <view class="table-export" @tap.stop="exportCard">瀵煎嚭Excel</view>
      </view>
      <scroll-view class="table-scroll" scroll-x>
        <view class="table">
          <view class="tr th">
            <view
              class="td"
              v-for="(col, i) in card.columns"
              :key="i"
              :style="{ flex: col.width || 1 }"
            >{{ col.text }}</view>
          </view>
          <view class="tr" v-for="(row, r) in card.rows" :key="r">
            <view
              class="td"
              v-for="(cell, i) in row"
              :key="i"
              :style="{ flex: (card.columns[i] && card.columns[i].width) || 1 }"
            >{{ cell }}</view>
          </view>
        </view>
      </scroll-view>
    </view>

    <view v-else-if="card.type === 'progress'">
      <view class="prog" v-for="(item, i) in card.items" :key="i">
        <view class="prog-head">
          <text class="prog-label">{{ item.label }}</text>
          <text class="prog-num">{{ item.value }}/{{ item.total }}{{ item.unit || '' }}</text>
        </view>
        <view class="prog-track">
          <view class="prog-bar" :style="{ width: percent(item) + '%' }"></view>
        </view>
      </view>
    </view>

    <view v-else-if="card.type === 'list'" class="plist">
      <view class="prow" v-for="(item, i) in card.items" :key="i">
        <view class="dot" :class="{ off: !item.active }"></view>
        <text class="pname">{{ item.name }}</text>
        <text class="psub">{{ item.sub }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { downloadBackendTableExcel } from '../api/agentback'

const props = defineProps({
  card: {
    type: Object,
    required: true
  }
})

async function exportCard() {
  const card = props.card || {}
  const headers = (card.columns || []).map((column) => column.text || '')
  const rows = Array.isArray(card.rows) ? card.rows : []
  if (!headers.length || !rows.length) {
    uni.showToast({ title: '鏆傛棤鍙鍑虹殑琛ㄦ牸鏁版嵁', icon: 'none' })
    return
  }
  uni.showLoading({ title: '姝ｅ湪鐢熸垚Excel' })
  try {
    const filePath = await downloadBackendTableExcel({ title: card.title || '鎶ヨ〃', headers, rows })
    await new Promise((resolve, reject) => {
      uni.openDocument({ filePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  } catch (error) {
    uni.showToast({ title: error.message || 'Excel瀵煎嚭澶辫触', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

function percent(item) {
  if (!item.total) return 0
  return Math.min(100, Math.round((item.value / item.total) * 100))
}
</script>

<style>
.card {
  background: #f8f9fb;
  border: 1rpx solid #eceef2;
  border-radius: 12rpx;
  padding: 18rpx 20rpx;
  margin-top: 14rpx;
}

.card-title {
  font-size: 24rpx;
  color: #8c8c8c;
  font-weight: 600;
  margin-bottom: 16rpx;
}

.metrics {
  display: flex;
  flex-wrap: wrap;
}

.metric {
  width: 33.33%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12rpx 0;
}

.metric-value {
  font-size: 30rpx;
  font-weight: 700;
  color: #4d6bfe;
}

.metric-label {
  font-size: 22rpx;
  color: #8c8c8c;
  margin-top: 6rpx;
}

.table {
  width: max-content;
  min-width: 100%;
}

.table-scroll { width: 100%; }

.table-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 12rpx;
}

.table-card-title {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  color: #8c8c8c;
  font-weight: 600;
}

.table-export {
  flex: 0 0 auto;
  padding: 8rpx 12rpx;
  border: 1rpx solid #b9cafc;
  border-radius: 6rpx;
  color: #3563d9;
  font-size: 21rpx;
  line-height: 1.2;
}

.tr {
  display: flex;
  align-items: stretch;
  width: max-content;
  min-width: 680rpx;
  box-sizing: border-box;
  overflow: visible;
  padding: 14rpx 0;
  border-bottom: 1rpx solid #efeff2;
}

.tr:last-child {
  border-bottom: none;
}

.th {
  padding-top: 0;
}

.th .td {
  color: #8c8c8c;
  font-size: 22rpx;
}

.td {
  min-width: 140rpx;
  box-sizing: border-box;
  font-size: 25rpx;
  color: #333333;
  overflow: visible;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}

.prog {
  margin-bottom: 20rpx;
}

.prog:last-child {
  margin-bottom: 4rpx;
}

.prog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10rpx;
}

.prog-label {
  font-size: 24rpx;
  color: #333333;
}

.prog-num {
  font-size: 24rpx;
  color: #4d6bfe;
  font-weight: 600;
}

.prog-track {
  height: 14rpx;
  background: #edeff5;
  border-radius: 999rpx;
  overflow: hidden;
}

.prog-bar {
  height: 14rpx;
  background: linear-gradient(90deg, #4d6bfe, #7a9bff);
  border-radius: 999rpx;
}

.plist {
  width: 100%;
}

.prow {
  display: flex;
  align-items: center;
  padding: 14rpx 0;
  border-bottom: 1rpx solid #efeff2;
}

.prow:last-child {
  border-bottom: none;
}

.dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #22c55e;
  margin-right: 16rpx;
}

.dot.off {
  background: #d1d5db;
}

.pname {
  min-width: 0;
  font-size: 26rpx;
  color: #333333;
  width: 120rpx;
  overflow: hidden;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.psub {
  min-width: 0;
  font-size: 24rpx;
  color: #8c8c8c;
  flex: 1;
  overflow: hidden;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}
</style>

