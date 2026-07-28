<template>
  <view class="legacy-page">
    <view class="legacy-card">
      <uni-icons :type="errorMessage ? 'info' : 'spinner-cycle'" size="32" :color="errorMessage ? '#dc2626' : '#2563eb'" />
      <text class="legacy-title">{{ errorMessage ? '无法打开委外采购 AI' : '正在进入采购人员 AI' }}</text>
      <text class="legacy-message">
        {{ errorMessage || '委外 AI 已合并到采购人员 AI，正在校验当前账号权限。' }}
      </text>
      <button v-if="errorMessage" @click="goHome">返回首页</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { procurementRoleContextApi } from '../../../api/purchase/procurementRoleContext'
import { entrustLogApi } from '../../../api/entrust/log'

const errorMessage = ref('')

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

function targetQuery(options = {}) {
  const query = {
    supplier_id: text(options.supplier_id || options.supplierId),
    supplierName: text(options.supplierName || options.supplier_name)
  }
  const suffix = Object.entries(query)
    .filter(([, value]) => value)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
  return suffix ? `?${suffix}` : ''
}

function goHome() {
  uni.reLaunch({ url: '/pages/index/index' })
}

onLoad(async (options = {}) => {
  void entrustLogApi.recordClientMigrationEvent({
    event: 'legacy_outsource_ai_route_hit',
    client_surface: 'uniapp',
    target_path: '/pages/purchase/aiConversation/index'
  })
  const result = await procurementRoleContextApi.get('purchase_user')
  if (result.code !== API_CODE_SUCCESS) {
    errorMessage.value = result.message || 'ERP 角色上下文读取失败，请重新登录后再试。'
    return
  }
  if (!result.data?.roleAvailable) {
    errorMessage.value = '当前账号没有采购人员 AI 权限。'
    return
  }
  uni.redirectTo({
    url: `/pages/purchase/aiConversation/index${targetQuery(options)}`,
    fail: () => {
      errorMessage.value = '采购人员 AI 页面打开失败，请返回首页后重试。'
    }
  })
})
</script>

<style scoped>
.legacy-page{min-height:100vh;padding:120rpx 34rpx;background:#f3f6fb;box-sizing:border-box}
.legacy-card{padding:44rpx 30rpx;border:1rpx solid #dbe4ef;border-radius:24rpx;background:#fff;display:flex;flex-direction:column;align-items:center;text-align:center}
.legacy-title,.legacy-message{display:block}.legacy-title{margin-top:20rpx;color:#0f172a;font-size:31rpx;font-weight:900}
.legacy-message{margin-top:12rpx;color:#64748b;font-size:24rpx;line-height:1.7}
.legacy-card button{margin-top:28rpx;padding:0 34rpx;height:72rpx;border:0;border-radius:14rpx;background:#2563eb;color:#fff;font-size:25rpx}
</style>
