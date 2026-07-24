<template>
  <view class="profile-page">
    <workbench-reminder />
    <view class="profile-shell">
      <view class="profile-hero">
        <view class="hero-top">
          <view class="profile-avatar">
            <text class="profile-avatar-text">{{ userInitial }}</text>
          </view>
          <view class="profile-main">
            <text class="profile-title">{{ displayName }}</text>
            <text class="profile-subtitle">{{ userName }}</text>
          </view>
        </view>
        <view class="hero-meta">
          <view class="meta-item">
            <uni-icons type="phone-filled" size="16" color="#2f7df6" />
            <text class="meta-text">{{ profileInfo.phonenumber || '-' }}</text>
          </view>
          <view class="meta-item">
            <uni-icons type="home-filled" size="16" color="#2f7df6" />
            <text class="meta-text">{{ departmentName }}</text>
          </view>
        </view>
      </view>

      <view class="menu-panel">
        <view class="menu-item" @click="goEditProfile">
          <view class="menu-icon">
            <uni-icons type="person-filled" size="20" color="#2f7df6" />
          </view>
          <view class="menu-copy">
            <text class="menu-title">修改基本资料</text>
            <text class="menu-desc">昵称、手机号码、邮箱</text>
          </view>
          <uni-icons type="right" size="18" color="#b3bdcc" />
        </view>
        <view class="menu-item" @click="goChangePassword">
          <view class="menu-icon">
            <uni-icons type="locked-filled" size="20" color="#2f7df6" />
          </view>
          <view class="menu-copy">
            <text class="menu-title">修改密码</text>
            <text class="menu-desc">定期更新账号密码</text>
          </view>
          <uni-icons type="right" size="18" color="#b3bdcc" />
        </view>
        <view class="menu-item menu-item--static">
          <view class="menu-icon menu-icon--muted">
            <uni-icons type="info-filled" size="20" color="#8a94a6" />
          </view>
          <view class="menu-copy">
            <text class="menu-title">当前版本</text>
            <text class="menu-desc">{{ versionName }}</text>
          </view>
        </view>
        <view class="menu-item menu-item--cid">
          <view class="menu-icon menu-icon--muted">
            <uni-icons type="notification-filled" size="20" color="#8a94a6" />
          </view>
          <view class="menu-copy">
            <text class="menu-title">推送 CID</text>
            <text class="menu-desc cid-text">{{ pushCid || (pushCidLoading ? '正在获取...' : '暂未获取到 CID') }}</text>
          </view>
          <button class="copy-cid-button" :disabled="!pushCid" @click="copyPushCid">复制</button>
        </view>
      </view>

      <view class="setting-panel">
        <button class="logout-button" @click="openLogoutConfirm">退出登录</button>
      </view>
    </view>

    <bottom-nav current="profile" />

    <uni-popup ref="logoutPopupRef" type="center" :is-mask-click="true" @maskClick="closeLogoutConfirm">
      <view class="logout-popup-content">
        <view class="logout-dialog">
          <view class="logout-dialog__icon">
            <uni-icons type="info-filled" size="30" color="#ef4444" />
          </view>
          <text class="logout-dialog__title">退出登录</text>
          <text class="logout-dialog__content">确定要退出当前账号吗？</text>
          <view class="logout-dialog__actions">
            <button class="logout-dialog__btn logout-dialog__btn--cancel" @click="closeLogoutConfirm">取消</button>
            <button class="logout-dialog__btn logout-dialog__btn--confirm" @click="handleLogout">退出</button>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { userApi } from '../../api/system/user'
import BottomNav from '../../components/bottom-nav/bottom-nav.vue'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'
import { useUserStore } from '../../store/user'

const FALLBACK_VERSION_NAME = '1.0.1'

export default {
  components: {
    BottomNav,
  },
  setup() {
    const userStore = useUserStore()
    const toast = useToast()
    const versionName = ref(FALLBACK_VERSION_NAME)
    const profileInfo = ref({})
    const logoutPopupRef = ref(null)
    const pushCid = ref('')
    const pushCidLoading = ref(false)

    const userInfo = computed(() => (
      Object.keys(profileInfo.value || {}).length > 0 ? profileInfo.value : userStore.userInfo.value || {}
    ))
    const userName = computed(() => userInfo.value.username || userInfo.value.userName || '访客')
    const nickName = computed(() => userInfo.value.nickName || userInfo.value.nick_name || userName.value)
    const displayName = computed(() => nickName.value || userName.value)
    const departmentName = computed(() => {
      const dept = userInfo.value.dept || {}
      return dept.deptName || dept.name || userInfo.value.departmentName || userInfo.value.department || '-'
    })
    const userInitial = computed(() => String(displayName.value || userName.value).slice(0, 1).toUpperCase())

    function normalizeProfileResponse(res) {
      return res?.data || res?.user || {}
    }

    async function loadUserProfile() {
      try {
        const res = await userApi.getUserProfile()
        if (res.code === 200) {
          const user = normalizeProfileResponse(res)
          profileInfo.value = user
          userStore.setUserInfo({
            ...(userStore.userInfo.value || {}),
            ...user,
          })
        }
      } catch (error) {
        toast.showErrorToast(error.message || '获取个人信息失败')
      }
    }

    function loadVersionName() {
      try {
        const baseInfo = typeof uni.getAppBaseInfo === 'function' ? uni.getAppBaseInfo() : {}
        const systemInfo = typeof uni.getSystemInfoSync === 'function' ? uni.getSystemInfoSync() : {}
        versionName.value = baseInfo.appVersion || systemInfo.appVersion || FALLBACK_VERSION_NAME
      } catch (error) {
        versionName.value = FALLBACK_VERSION_NAME
      }
    }

    function getPushCidFromPlus() {
      try {
        if (typeof plus === 'undefined' || !plus.push || typeof plus.push.getClientInfo !== 'function') return ''
        const clientInfo = plus.push.getClientInfo() || {}
        return clientInfo.clientid || clientInfo.clientId || clientInfo.cid || ''
      } catch (error) {
        return ''
      }
    }

    async function loadPushCid() {
      pushCidLoading.value = true
      try {
        const plusCid = getPushCidFromPlus()
        if (plusCid) {
          pushCid.value = plusCid
          return
        }
        if (typeof uni.getPushClientId === 'function') {
          await new Promise((resolve) => {
            uni.getPushClientId({
              success: (res = {}) => {
                pushCid.value = res.cid || res.clientid || res.clientId || ''
                resolve()
              },
              fail: () => resolve()
            })
          })
        }
      } finally {
        pushCidLoading.value = false
      }
    }

    function copyPushCid() {
      if (!pushCid.value) {
        toast.showErrorToast('暂无可复制的 CID')
        return
      }
      uni.setClipboardData({
        data: pushCid.value,
        success: () => toast.showSuccessToast('CID 已复制'),
        fail: () => toast.showErrorToast('复制失败')
      })
    }

    async function checkAuth() {
      const canAccess = await authGuard()
      if (!canAccess) {
        return
      }
      loadUserProfile()
    }

    function goEditProfile() {
      uni.navigateTo({ url: '/pages/profile/edit' })
    }

    function goChangePassword() {
      uni.navigateTo({ url: '/pages/profile/password' })
    }

    function openLogoutConfirm() {
      logoutPopupRef.value?.open?.()
    }

    function closeLogoutConfirm() {
      logoutPopupRef.value?.close?.()
    }

    async function handleLogout() {
      try {
        closeLogoutConfirm()
        await userStore.logout()
        toast.showSuccessToast('已退出登录')
        uni.redirectTo({ url: '/pages/login/login' })
      } catch (error) {
        toast.showErrorToast('退出失败')
      }
    }

    onMounted(() => {
      checkAuth()
      loadVersionName()
      loadPushCid()
    })

    onShow(() => {
      uni.hideTabBar()
      if (userStore.token.value) {
        loadUserProfile()
      }
      loadPushCid()
    })

    return {
      departmentName,
      displayName,
      goChangePassword,
      goEditProfile,
      handleLogout,
      closeLogoutConfirm,
      logoutPopupRef,
      openLogoutConfirm,
      profileInfo,
      pushCid,
      pushCidLoading,
      copyPushCid,
      userInitial,
      userName,
      versionName,
    }
  },
}
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at top right, rgba(47, 125, 246, 0.14), transparent 30%),
    linear-gradient(180deg, #f7f9fc 0%, #f2f5fb 100%);
}

.profile-shell {
  min-height: 100vh;
  padding: 30rpx 28rpx 180rpx;
}

.profile-hero,
.hero-top,
.hero-meta,
.meta-item,
.menu-item {
  display: flex;
  align-items: center;
}

.profile-hero {
  flex-direction: column;
  align-items: stretch;
  padding: 34rpx 30rpx 28rpx;
  border-radius: 28rpx;
  background: linear-gradient(135deg, #ffffff 0%, #eef6ff 100%);
  border: 2rpx solid rgba(225, 232, 243, 0.9);
  box-shadow: 0 18rpx 36rpx rgba(15, 23, 42, 0.06);
}

.hero-top {
  min-width: 0;
}

.profile-avatar {
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #2f7df6, #5aa7ff);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 14rpx 28rpx rgba(47, 125, 246, 0.2);
  flex-shrink: 0;
}

.profile-avatar-text {
  font-size: 42rpx;
  font-weight: 700;
  color: #fff;
}

.profile-main {
  min-width: 0;
  margin-left: 24rpx;
  display: flex;
  flex-direction: column;
}

.profile-title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--app-text);
}

.profile-subtitle {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--app-text-muted);
}

.hero-meta {
  margin-top: 28rpx;
  gap: 14rpx;
  flex-wrap: wrap;
}

.meta-item {
  min-width: 0;
  max-width: 100%;
  padding: 10rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.78);
  border: 1rpx solid rgba(214, 226, 241, 0.9);
}

.meta-text {
  min-width: 0;
  margin-left: 8rpx;
  font-size: 23rpx;
  color: var(--app-text-secondary);
  word-break: break-all;
}

.menu-panel {
  margin-top: 26rpx;
  border-radius: 24rpx;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.92);
  border: 2rpx solid rgba(225, 232, 243, 0.88);
  box-shadow: 0 14rpx 30rpx rgba(15, 23, 42, 0.04);
}

.menu-item {
  min-height: 118rpx;
  padding: 0 24rpx;
}

.menu-item + .menu-item {
  border-top: 1rpx solid #eef2f7;
}

.menu-icon {
  width: 56rpx;
  height: 56rpx;
  border-radius: 18rpx;
  background: var(--app-primary-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.menu-icon--muted {
  background: #eef2f7;
}

.menu-item--static {
  color: var(--app-text);
}

.menu-item--cid {
  align-items: flex-start;
  padding-top: 24rpx;
  padding-bottom: 24rpx;
}

.menu-copy {
  min-width: 0;
  flex: 1;
  margin-left: 20rpx;
  display: flex;
  flex-direction: column;
}

.menu-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--app-text);
  line-height: 1.2;
}

.menu-desc {
  margin-top: 8rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
  line-height: 1.2;
}

.cid-text {
  line-height: 1.45;
  word-break: break-all;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
}

.copy-cid-button {
  flex-shrink: 0;
  min-width: 104rpx;
  height: 56rpx;
  min-height: 56rpx;
  margin: 0 0 0 16rpx;
  padding: 0 18rpx;
  border: 0;
  border-radius: 16rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 56rpx;
}

.copy-cid-button[disabled] {
  color: #94a3b8;
  background: #f1f5f9;
  opacity: 1;
}

.setting-panel {
  margin-top: 26rpx;
}

.logout-button {
  width: 100%;
  height: 92rpx;
  margin-top: 18rpx;
  border-radius: 22rpx;
  background: rgba(255, 245, 245, 0.95);
  border: 2rpx solid rgba(255, 222, 222, 0.95);
  color: var(--app-danger);
  font-size: 28rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logout-popup-content {
  width: 650rpx;
  max-width: calc(100vw - 80rpx);
}

:deep(.uni-popup) {
  z-index: 1000;
}

.logout-dialog {
  width: 100%;
  box-sizing: border-box;
  padding: 42rpx 34rpx 30rpx;
  border-radius: 26rpx;
  background: #ffffff;
  box-shadow: 0 24rpx 80rpx rgba(15, 23, 42, 0.22);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.logout-dialog__icon {
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  background: #fef2f2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logout-dialog__title {
  margin-top: 22rpx;
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}

.logout-dialog__content {
  margin-top: 14rpx;
  font-size: 26rpx;
  line-height: 1.45;
  color: var(--app-text-muted);
  text-align: center;
}

.logout-dialog__actions {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx;
  margin-top: 34rpx;
}

.logout-dialog__btn {
  height: 78rpx;
  margin: 0;
  border: 0;
  border-radius: 18rpx;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 78rpx;
}

.logout-dialog__btn::after {
  border: 0;
}

.logout-dialog__btn--cancel {
  background: #f1f5f9;
  color: #334155;
}

.logout-dialog__btn--confirm {
  background: #ef4444;
  color: #ffffff;
}

button::after {
  border: none;
}

/* #ifdef APP-PLUS */
.hero-meta {
  gap: 0;
}

.hero-meta > * + * {
  margin-left: 14rpx;
}
/* #endif */
</style>
