<template>
  <view class="login-page">
    <view class="brand">
      <view class="brand-name">组装线agent</view>
    </view>

    <view class="form">
      <view class="field">
        <text class="field-label">账号（姓名）</text>
        <input
          class="field-input"
          v-model="account"
          placeholder="请输入您的姓名"
          placeholder-class="ph"
        />
      </view>
      <view class="field">
        <text class="field-label">密码</text>
        <view class="pwd-row">
          <input
            class="field-input pwd-input"
            v-model="password"
            :password="!showPwd"
            placeholder="请输入密码"
            placeholder-class="ph"
          />
          <view class="pwd-toggle" @tap="togglePwd">
            <image class="eye-icon" :src="showPwd ? '/static/agent/icons/eye.svg' : '/static/agent/icons/eye-off.svg'" mode="aspectFit"></image>
          </view>
        </view>
      </view>

      <view v-if="recentCredentials.length" class="memory-section">
        <view class="memory-title">最近使用</view>
        <view class="memory-list">
          <view
            v-for="item in recentCredentials"
            :key="item.account"
            class="memory-item"
            @tap="useRecentCredential(item)"
          >
            <text>{{ item.account }}</text>
            <text class="memory-arrow">›</text>
          </view>
        </view>
      </view>

      <view class="login-btn" @tap="doLogin">登 录</view>

      <view class="reg-row">
        <text class="reg-text">还没有账号？</text>
        <text class="reg-link" @tap="goRegister">立即注册</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { initUserStore, isLoggedIn, markCurrentUserDisabled, setBackendUser } from '../../store/userStore'
import { reloadForUser } from '../../store/chatStore'
import { authLogin, getCurrentBackendAttendance } from '../../api/agentback'

const account = ref('')
const password = ref('')
const showPwd = ref(false)
const loggingIn = ref(false)
const recentCredentials = ref([])
const LOGIN_MEMORY_KEY = 'zjx_login_credentials'

initUserStore()
reloadForUser()
if (isLoggedIn() && uni.getStorageSync('zjx_token')) {
  getCurrentBackendAttendance().catch((error) => {
    if (String(error && error.message || '').includes('账号已停用')) {
      markCurrentUserDisabled()
      uni.showToast({ title: '账号已停用，无法签到', icon: 'none' })
    }
  })
}

try {
  const stored = uni.getStorageSync(LOGIN_MEMORY_KEY)
  recentCredentials.value = Array.isArray(stored)
    ? stored.filter((item) => item && item.account && item.password).slice(0, 3)
    : []
} catch (error) {
  recentCredentials.value = []
}

function useRecentCredential(item) {
  account.value = item.account
  password.value = item.password
}

function rememberCredential(accountValue, passwordValue) {
  const next = [
    { account: accountValue, password: passwordValue },
    ...recentCredentials.value.filter((item) => item.account !== accountValue)
  ].slice(0, 3)
  recentCredentials.value = next
  uni.setStorageSync(LOGIN_MEMORY_KEY, next)
}

function togglePwd() {
  showPwd.value = !showPwd.value
}

async function doLogin() {
  if (loggingIn.value) return
  const a = account.value.trim()
  const p = password.value
  if (!a) return uni.showToast({ title: '请输入账号（姓名）', icon: 'none' })
  if (!p) return uni.showToast({ title: '请输入密码', icon: 'none' })

  loggingIn.value = true
  uni.showLoading({ title: '登录中' })
  try {
    initUserStore()
    const result = await authLogin(a, p)
    rememberCredential(a, p)
    setBackendUser(result.person)
    reloadForUser()
    uni.showToast({ title: '登录成功', icon: 'success' })
    setTimeout(() => uni.reLaunch({ url: '/agent/pages/chat/chat' }), 400)
  } catch (error) {
    uni.showToast({ title: error.message || '登录失败，请稍后重试', icon: 'none' })
  } finally {
    uni.hideLoading()
    loggingIn.value = false
  }
}

function goRegister() {
  uni.navigateTo({ url: '/agent/pages/register/register' })
}
</script>

<style>
.login-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding: 0 40rpx;
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 180rpx;
  padding-bottom: 64rpx;
}

.brand::before {
  content: 'AI';
  width: 88rpx;
  height: 88rpx;
  border-radius: 28rpx;
  background: #1f2329;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 28rpx;
}

.brand-name {
  font-size: 42rpx;
  font-weight: 700;
  color: #1a1a1a;
  letter-spacing: 2rpx;
}

.form {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 28rpx 24rpx 32rpx;
  box-shadow: 0 8rpx 26rpx rgba(31, 35, 41, 0.04);
}

.field {
  display: flex;
  flex-direction: column;
  margin-bottom: 28rpx;
}

.field-label {
  font-size: 28rpx;
  color: #333333;
  margin-bottom: 16rpx;
}

.field-input {
  height: 88rpx;
  background: #f5f6f7;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 30rpx;
  color: #1a1a1a;
}

.ph {
  color: #b0b3ba;
}

.pwd-row {
  position: relative;
  display: flex;
  align-items: center;
}

.pwd-input {
  flex: 1;
  padding-right: 130rpx;
}

.pwd-toggle {
  position: absolute;
  right: 22rpx;
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.eye-icon {
  width: 40rpx;
  height: 40rpx;
}

.login-btn {
  height: 88rpx;
  background: #1f2329;
  border-radius: 12rpx;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 20rpx;
}

.memory-section {
  margin-top: -8rpx;
  margin-bottom: 4rpx;
}

.memory-title {
  color: #8c8c8c;
  font-size: 23rpx;
  margin-bottom: 10rpx;
}

.memory-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.memory-item {
  min-width: 150rpx;
  height: 54rpx;
  padding: 0 16rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
  color: #4d6bfe;
  font-size: 24rpx;
}

.memory-arrow {
  margin-left: 12rpx;
  color: #aeb4bd;
  font-size: 30rpx;
}

.reg-row {
  display: flex;
  justify-content: center;
  margin-top: 32rpx;
}

.reg-text {
  font-size: 28rpx;
  color: #8c8c8c;
}

.reg-link {
  font-size: 28rpx;
  color: #4d6bfe;
  font-weight: 600;
}
</style>
