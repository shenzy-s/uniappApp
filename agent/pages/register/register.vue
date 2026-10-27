<template>
  <view class="reg-page">
    <view class="head">
      <view class="head-title">人员注册</view>
    </view>

    <view class="form">
      <view class="field">
        <text class="field-label">账号（姓名）<text class="req">*</text></text>
        <input class="field-input" v-model="account" placeholder="请输入姓名作为账号" placeholder-class="ph" />
      </view>

      <view class="field">
        <text class="field-label">上级领导</text>
        <input class="field-input" v-model="leader" placeholder="请输入上级领导姓名" placeholder-class="ph" />
      </view>

      <view class="field">
        <text class="field-label">密码<text class="req">*</text></text>
        <input class="field-input" v-model="password" password placeholder="请设置登录密码" placeholder-class="ph" />
      </view>

      <view class="field">
        <text class="field-label">手机号<text class="req">*</text></text>
        <view class="phone-row">
          <input class="field-input phone-input" v-model="phone" type="number" maxlength="11" placeholder="请输入11位手机号" placeholder-class="ph" />
          <view class="code-btn" :class="{ disabled: sending }" @tap="sendCode">{{ codeBtnText }}</view>
        </view>
      </view>

      <view class="field">
        <text class="field-label">验证码<text class="req">*</text></text>
        <input class="field-input" v-model="code" type="number" maxlength="6" placeholder="请输入验证码" placeholder-class="ph" />
      </view>

      <view class="submit-btn" @tap="doRegister">提交注册</view>

      <view class="back-row">
        <text class="back-link" @tap="goLogin">已有账号？返回登录</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { initUserStore } from '../../store/userStore'
import { authRegister, authSendSmsCode } from '../../api/agentback'

initUserStore()

const account = ref('')
const leader = ref('')
const password = ref('')
const phone = ref('')
const code = ref('')

const sentPhone = ref('')
const sentCodeExpiresAt = ref(0)
const sending = ref(false)
const codeBtnText = ref('发送验证码')
let codeTimer = null

async function sendCode() {
  if (sending.value) return

  const p = phone.value.trim()
  if (!/^1\d{10}$/.test(p)) {
    return uni.showToast({ title: '请输入正确的11位手机号', icon: 'none' })
  }

  sending.value = true
  try {
    const result = await authSendSmsCode(p)
    sentPhone.value = p
    sentCodeExpiresAt.value = Date.now() + Number(result.expires_in_seconds || 180) * 1000
    uni.showToast({ title: '验证码已发送', icon: 'success' })
    codeBtnText.value = '60s'
    let s = 60
    codeTimer = setInterval(() => {
      s--
      if (s <= 0) {
        clearInterval(codeTimer)
        sending.value = false
        codeBtnText.value = '发送验证码'
      } else {
        codeBtnText.value = s + 's'
      }
    }, 1000)
  } catch (error) {
    sending.value = false
    codeBtnText.value = '发送验证码'
    uni.showToast({ title: error.message || '短信发送失败，请稍后重试', icon: 'none' })
  }
}

async function doRegister() {
  const a = account.value.trim()
  const pwd = password.value
  const p = phone.value.trim()
  const c = code.value.trim()

  if (!a) return uni.showToast({ title: '请输入账号（姓名）', icon: 'none' })
  if (!pwd) return uni.showToast({ title: '请设置密码', icon: 'none' })
  if (!/^1\d{10}$/.test(p)) return uni.showToast({ title: '请输入正确的11位手机号', icon: 'none' })
  if (!sentPhone.value) return uni.showToast({ title: '请先发送验证码', icon: 'none' })
  if (p !== sentPhone.value) return uni.showToast({ title: '手机号已变更，请重新获取验证码', icon: 'none' })
  if (Date.now() > sentCodeExpiresAt.value) {
    sentPhone.value = ''
    return uni.showToast({ title: '验证码已过期，请重新获取', icon: 'none' })
  }
  if (!c) return uni.showToast({ title: '请输入短信验证码', icon: 'none' })

  uni.showLoading({ title: '提交中' })
  try {
    await authRegister({
      account: a,
      name: a,
      password: pwd,
      phone: p,
      leader: leader.value.trim(),
      verificationCode: c,
      client: 'wechat_mini_program'
    })
  } catch (error) {
    uni.hideLoading()
    return uni.showToast({ title: error.message || '申请提交失败，请稍后重试', icon: 'none' })
  }
  uni.hideLoading()

  uni.showModal({
    title: '注册成功',
    content: '您的账号申请已提交，待管理员审核通过后即可登录。',
    showCancel: false,
    success: () => {
      setTimeout(() => {
        uni.navigateBack()
      }, 300)
    }
  })
}

function goLogin() {
  uni.navigateBack()
}
</script>

<style>
.reg-page {
  min-height: 100vh;
  background: #ffffff;
  padding: 0 40rpx 60rpx;
}

.head {
  padding: 44rpx 0 32rpx;
}

.head-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #1a1a1a;
}

.head-sub {
  font-size: 26rpx;
  color: #9aa0a6;
  margin-top: 12rpx;
}

.field {
  display: flex;
  flex-direction: column;
  margin-bottom: 24rpx;
}

.field-label {
  font-size: 28rpx;
  color: #333333;
  margin-bottom: 14rpx;
}

.req {
  color: #f56c6c;
  margin-left: 4rpx;
}

.field-input {
  height: 88rpx;
  background: #f5f6f7;
  border-radius: 12rpx;
  padding: 0 30rpx;
  font-size: 30rpx;
  color: #1a1a1a;
}

.ph {
  color: #b0b3ba;
}

.picker-box {
  height: 88rpx;
  background: #f5f6f7;
  border-radius: 12rpx;
  padding: 0 30rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 30rpx;
  color: #b0b3ba;
}

.picker-box .v {
  color: #1a1a1a;
}

.arrow {
  font-size: 32rpx;
  color: #c3c9d4;
}

.field-hint {
  font-size: 22rpx;
  color: #c3c9d4;
  margin-top: 10rpx;
}

.phone-row {
  display: flex;
  gap: 20rpx;
}

.phone-input {
  flex: 1;
}

.code-btn {
  width: 184rpx;
  height: 88rpx;
  background: #eef2ff;
  border-radius: 12rpx;
  color: #4d6bfe;
  font-size: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.code-btn.disabled {
  color: #9aa0a6;
  background: #f5f6f7;
}

.submit-btn {
  height: 88rpx;
  background: #1f2329;
  border-radius: 12rpx;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 30rpx;
}

.back-row {
  display: flex;
  justify-content: center;
  margin-top: 40rpx;
}

.back-link {
  font-size: 28rpx;
  color: #4d6bfe;
}
</style>
