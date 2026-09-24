<template>
  <view class="reg-page" :style="safeAreaStyle">
    <view class="head">
      <view class="head-title">人员注册</view>
      <view class="head-sub">填写信息申请账号，审核通过后可登录</view>
    </view>

    <view class="form">
      <view class="field">
        <text class="field-label">账号（姓名）<text class="req">*</text></text>
        <input class="field-input" v-model="account" placeholder="请输入姓名作为账号" placeholder-class="ph" />
      </view>

      <view class="field">
        <text class="field-label">角色<text class="req">*</text></text>
        <picker :range="roleLabels" @change="onRoleChange">
          <view class="picker-box">
            <text class="v">{{ roleLabels[roleIndex] }}</text>
            <text class="arrow">›</text>
          </view>
        </picker>
        <text class="field-hint">员工由系统管理员或管理员审核，管理员只能由系统管理员审核</text>
      </view>

      <view class="field">
        <text class="field-label">部门<text class="req">*</text></text>
        <view class="picker-box readonly-box">
          <text class="v">{{ departmentName }}</text>
        </view>
        <text class="field-hint">默认部门为组装车间，审核通过后由管理员设置班组和产线</text>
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
import { computed, ref } from 'vue'
import { initUserStore } from '../../store/userStore'
import { authRegister, authSendSmsCode } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()

const account = ref('')
const roleIndex = ref(0)
const departmentName = ref('组装车间')
const leader = ref('')
const password = ref('')
const phone = ref('')
const code = ref('')

const roleLabels = ['员工', '管理员']
const selectedRole = computed(() => roleLabels[roleIndex.value] === '管理员' ? 'manager' : 'employee')

const sentPhone = ref('')
const sentCodeExpiresAt = ref(0)
const sending = ref(false)
const codeBtnText = ref('发送验证码')
let codeTimer = null

function onRoleChange(e) {
  roleIndex.value = Number(e.detail.value)
}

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
      role: selectedRole.value,
      departmentName: departmentName.value,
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
    content: selectedRole.value === 'manager'
      ? '您的管理员账号申请已提交，待系统管理员审核通过后即可登录。'
      : '您的员工账号申请已提交，待系统管理员或管理员审核通过后即可登录。',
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
  padding: 16rpx 40rpx 60rpx;
  padding-top: calc(16rpx + env(safe-area-inset-top));
  padding-top: calc(16rpx + var(--agent-safe-area-top, 0px));
  padding-bottom: calc(60rpx + env(safe-area-inset-bottom));
  padding-bottom: calc(60rpx + var(--agent-safe-area-bottom, 0px));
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
