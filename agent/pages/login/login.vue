<template>
  <view class="login-page" :style="safeAreaStyle">
    <view class="back-home" @tap="goMainLogin">
      <uni-icons type="arrow-left" size="18" color="#4d6bfe" />
      <text>返回主登录</text>
    </view>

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
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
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

function goMainLogin() {
  uni.reLaunch({ url: '/pages/login/login' })
}
</script>

<style>
.login-page {
  position: relative;
  min-height: 100vh;
  box-sizing: border-box;
  background: #f7f8fa;
  padding: 24rpx 32rpx 48rpx;
  padding-top: calc(24rpx + env(safe-area-inset-top));
  padding-top: calc(24rpx + var(--agent-safe-area-top, 0px));
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
  padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px));
  display: flex;
  flex-direction: column;
}

.back-home {
  align-self: flex-start;
  min-height: 68rpx;
  padding: 0 18rpx 0 12rpx;
  display: flex;
  align-items: center;
  gap: 6rpx;
  border: 1rpx solid #d9e4ff;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 8rpx 20rpx rgba(55, 84, 150, 0.06);
  color: #4d6bfe;
  font-size: 26rpx;
  font-weight: 600;
}

.back-home:active {
  background: #edf2ff;
  transform: scale(0.98);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72rpx 0 44rpx;
}

.brand::before {
  content: 'AI';
  width: 96rpx;
  height: 96rpx;
  border-radius: 28rpx;
  background: #1f2937;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 24rpx;
  box-shadow: 0 16rpx 28rpx rgba(31, 41, 55, 0.16);
}

.brand-name {
  font-size: 40rpx;
  line-height: 1.25;
  font-weight: 700;
  color: #111827;
  letter-spacing: 1rpx;
}

.form {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1rpx solid #e7edf5;
  border-radius: 24rpx;
  padding: 34rpx 28rpx 32rpx;
  box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.07);
}

.field {
  display: flex;
  flex-direction: column;
  margin-bottom: 24rpx;
}

.field-label {
  display: block;
  margin-bottom: 12rpx;
  color: #374151;
  font-size: 26rpx;
  font-weight: 600;
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  height: 88rpx;
  border: 1rpx solid #e5eaf2;
  border-radius: 14rpx;
  background: #f8fafc;
  padding: 0 24rpx;
  color: #111827;
  font-size: 29rpx;
  line-height: 88rpx;
}

.field-input:focus {
  border-color: #a9bfff;
  background: #ffffff;
}

.ph {
  color: #9aa5b5;
}

.pwd-row {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
}

.pwd-input {
  flex: 1;
  padding-right: 94rpx;
}

.pwd-toggle {
  position: absolute;
  right: 14rpx;
  width: 64rpx;
  height: 64rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pwd-toggle:active {
  background: #edf2ff;
}

.eye-icon {
  width: 36rpx;
  height: 36rpx;
  opacity: 0.72;
}

.login-btn {
  width: 100%;
  box-sizing: border-box;
  height: 88rpx;
  margin-top: 18rpx;
  border-radius: 16rpx;
  background: #1f2937;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 14rpx 24rpx rgba(31, 41, 55, 0.16);
}

.login-btn:active {
  background: #111827;
  transform: translateY(1rpx);
  box-shadow: 0 8rpx 16rpx rgba(31, 41, 55, 0.14);
}

.memory-section {
  margin-top: 2rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #eef1f6;
}

.memory-title {
  display: block;
  margin-bottom: 12rpx;
  color: #7c8799;
  font-size: 23rpx;
  font-weight: 600;
}

.memory-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.memory-item {
  flex: 1 1 220rpx;
  min-width: 0;
  height: 62rpx;
  padding: 0 16rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1rpx solid #dfe7f7;
  border-radius: 12rpx;
  background: #f8faff;
  color: #4d6bfe;
  font-size: 24rpx;
}

.memory-item:active {
  background: #edf2ff;
}

.memory-item > text:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.memory-arrow {
  margin-left: 12rpx;
  color: #aeb4bd;
  font-size: 30rpx;
}

.reg-row {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 26rpx;
}

.reg-text {
  color: #8994a6;
  font-size: 25rpx;
}

.reg-link {
  margin-left: 10rpx;
  padding: 6rpx;
  color: #3f5ed7;
  font-size: 25rpx;
  font-weight: 600;
}

.reg-link:active {
  color: #2946b6;
}

@media (max-width: 360px) {
  .login-page {
    padding-left: 24rpx;
    padding-right: 24rpx;
  }

  .brand {
    padding-top: 56rpx;
  }

  .form {
    padding-left: 22rpx;
    padding-right: 22rpx;
  }
}
</style>
