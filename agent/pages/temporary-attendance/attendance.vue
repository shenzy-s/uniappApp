<template>
  <view class="attendance-page">
    <view class="circle-actions">
      <view class="attendance-circle check-in-circle" :class="{ inactive: checkedIn || working }" @tap="beginCheckIn">签到</view>
      <view class="attendance-circle check-out-circle" :class="{ inactive: !checkedIn || working }" @tap="beginCheckOut">签退</view>
    </view>
    <view v-if="showNicknameEntry" class="entry-overlay">
      <view class="entry-panel">
        <text class="entry-title">确认临时签到</text>
        <text class="entry-notice">显示名称由本人选择或填写，系统无法验证其是否为真实微信昵称。仅记录确认的前三字和出勤时间，用于 B 产线临时出勤及工资核算；签退后清除身份校验摘要。</text>
        <input v-model="nickname" class="nickname-input" type="nickname" maxlength="12" placeholder="输入现场显示名称（可填微信昵称）" confirm-type="done" />
        <view class="entry-actions">
          <button class="entry-button cancel-button" @tap="cancelCheckIn">取消</button>
          <button class="entry-button confirm-button" :disabled="working" @tap="confirmCheckIn">确认签到</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  getTemporaryAttendanceStatus,
  temporaryAttendanceCheckIn,
  temporaryAttendanceCheckOut
} from '../../api/temporaryAttendance'

const qrToken = ref('')
const checkedIn = ref(false)
const nickname = ref('')
const showNicknameEntry = ref(false)
const working = ref(false)

onLoad((options = {}) => {
  const scene = String(options.scene || options.qr_token || '')
  try { qrToken.value = decodeURIComponent(scene) } catch (error) { qrToken.value = scene }
  refreshStatus()
})

function miniProgramLoginCode() {
  return new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: (result) => result.code ? resolve(result.code) : reject(new Error('微信登录凭证获取失败')),
      fail: () => reject(new Error('微信登录凭证获取失败'))
    })
  })
}

async function refreshStatus() {
  try {
    checkedIn.value = Boolean((await getTemporaryAttendanceStatus(await miniProgramLoginCode())).checked_in)
  } catch (error) {
    uni.showToast({ title: error.message || '出勤状态读取失败', icon: 'none' })
  }
}

function beginCheckIn() {
  if (working.value) return
  if (checkedIn.value) return uni.showToast({ title: '当前微信账号已签到', icon: 'none' })
  if (qrToken.value.length !== 32) return uni.showToast({ title: '二维码信息无效，请重新扫码', icon: 'none' })
  uni.showModal({
    title: '临时出勤信息说明',
    content: '签到需使用微信登录凭证验证微信账号。显示名称由本人选择或填写，系统无法验证其是否为真实微信昵称。仅记录确认的前三字、签到/签退时间和工资核算信息；签退后删除身份校验摘要，不读取手机号或头像。记录按公司考勤工资档案期限保存，可联系管理员查询、更正或申请删除。',
    confirmText: '继续',
    success: (result) => {
      if (result.confirm) {
        nickname.value = ''
        showNicknameEntry.value = true
      }
    }
  })
}

function cancelCheckIn() {
  showNicknameEntry.value = false
  nickname.value = ''
}

async function confirmCheckIn() {
  if (working.value) return
  const displayName = Array.from(String(nickname.value || '').trim()).slice(0, 3).join('')
  if (!displayName) return uni.showToast({ title: '请输入现场显示名称', icon: 'none' })
  working.value = true
  try {
    const result = await temporaryAttendanceCheckIn({
      qr_token: qrToken.value,
      qr_client: 'fused',
      js_code: await miniProgramLoginCode(),
      display_name: displayName
    })
    checkedIn.value = Boolean(result.checked_in)
    showNicknameEntry.value = false
    nickname.value = ''
    uni.showToast({ title: '签到成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '签到失败', icon: 'none' })
  } finally {
    working.value = false
  }
}

function beginCheckOut() {
  if (working.value) return
  if (!checkedIn.value) return uni.showToast({ title: '当前微信账号尚未签到', icon: 'none' })
  uni.showModal({
    title: '确认签退',
    content: '确认结束本次 B 产线临时出勤吗？工作时长不超过 2.5 小时工资为 0。',
    confirmText: '确认签退',
    success: async (result) => {
      if (!result.confirm || working.value) return
      working.value = true
      try {
        const response = await temporaryAttendanceCheckOut({ js_code: await miniProgramLoginCode() })
        checkedIn.value = false
        uni.showToast({ title: `签退成功，工资 ¥${Number(response.wage_amount || 0).toFixed(2)}`, icon: 'none' })
      } catch (error) {
        uni.showToast({ title: error.message || '签退失败', icon: 'none' })
      } finally {
        working.value = false
      }
    }
  })
}
</script>

<style scoped>
.attendance-page { min-height: 100vh; box-sizing: border-box; padding: 0 40rpx; background: #f6f7f8; display: flex; align-items: center; justify-content: center; }
.circle-actions { width: 100%; display: flex; justify-content: center; gap: 48rpx; }
.attendance-circle { width: min(34vw, 240rpx); aspect-ratio: 1; border-radius: 50%; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 34rpx; font-weight: 600; box-shadow: 0 10rpx 22rpx rgba(30, 45, 55, 0.12); }
.check-in-circle { background: #2b8a63; }
.check-out-circle { background: #347db6; }
.attendance-circle.inactive { opacity: 0.48; }
.entry-overlay { position: fixed; inset: 0; padding: 36rpx; box-sizing: border-box; background: rgba(19, 27, 33, 0.48); display: flex; align-items: center; justify-content: center; }
.entry-panel { width: 100%; padding: 34rpx; box-sizing: border-box; background: #fff; border-radius: 10rpx; display: flex; flex-direction: column; }
.entry-title { color: #17252b; font-size: 34rpx; font-weight: 600; }
.entry-notice { margin-top: 18rpx; color: #64717a; font-size: 25rpx; line-height: 1.6; }
.nickname-input { height: 84rpx; margin-top: 30rpx; padding: 0 22rpx; border: 1rpx solid #dce3e7; border-radius: 8rpx; color: #17252b; font-size: 29rpx; }
.entry-actions { display: flex; gap: 20rpx; margin-top: 28rpx; }
.entry-button { flex: 1; height: 78rpx; line-height: 78rpx; border-radius: 8rpx; font-size: 28rpx; }
.entry-button::after { border: 0; }
.cancel-button { color: #34424b; background: #edf0f2; }
.confirm-button { color: #fff; background: #2b8a63; }
</style>
