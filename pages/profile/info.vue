<template>
  <view class="profile-info-page">
    <workbench-reminder />
    <view class="profile-info-shell">
      <view class="profile-card">
        <view class="profile-head">
          <view class="avatar-wrap">
            <image v-if="avatarUrl" :src="avatarUrl" mode="aspectFill" />
            <text v-else>{{ userInitial }}</text>
          </view>
          <view class="head-copy">
            <text class="display-name">{{ displayName }}</text>
            <text class="user-name">{{ userName }}</text>
          </view>
        </view>

        <view class="summary-grid">
          <view class="summary-item">
            <text>部门</text>
            <text>{{ departmentName }}</text>
          </view>
          <view class="summary-item">
            <text>岗位</text>
            <text>{{ postGroup }}</text>
          </view>
        </view>
      </view>

      <view class="section-card">
        <view class="section-title">个人信息</view>
        <view v-if="loading && !profileLoaded" class="loading-block">加载中...</view>
        <view v-else class="info-list">
          <view v-for="item in infoRows" :key="item.label" class="info-row">
            <view class="row-label">
              <uni-icons :type="item.icon" size="17" color="#64748b" />
              <text>{{ item.label }}</text>
            </view>
            <text class="row-value">{{ item.value }}</text>
          </view>
        </view>
      </view>

      <view class="section-card">
        <view class="section-title">基本资料</view>
        <view class="info-list">
          <view v-for="item in basicRows" :key="item.label" class="info-row">
            <view class="row-label">
              <uni-icons :type="item.icon" size="17" color="#64748b" />
              <text>{{ item.label }}</text>
            </view>
            <text class="row-value">{{ item.value }}</text>
          </view>
        </view>
      </view>

      <view class="action-bar">
        <button class="ghost-button" @click="goPassword">修改密码</button>
        <button class="primary-button" @click="goEdit">编辑资料</button>
      </view>
    </view>
  </view>
</template>

<script>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { BASE_URL, STORAGE_KEY_USER_INFO } from '../../constants/app'
import { userApi } from '../../api/system/user'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'
import { useUserStore } from '../../store/user'

export default {
  setup() {
    const toast = useToast()
    const userStore = useUserStore()
    const loading = ref(false)
    const profile = ref(userStore.userInfo.value || uni.getStorageSync(STORAGE_KEY_USER_INFO) || {})
    const profileLoaded = ref(Boolean(Object.keys(profile.value || {}).length))
    const roleGroup = ref('')
    const postGroup = ref('')
    const lastProfileLoadAt = ref(profileLoaded.value ? Date.now() : 0)
    let profileRequest = null

    const userName = computed(() => profile.value.username || profile.value.userName || '-')
    const nickName = computed(() => profile.value.nickName || profile.value.nick_name || userName.value)
    const displayName = computed(() => nickName.value || userName.value)
    const departmentName = computed(() => {
      const dept = profile.value.dept || {}
      return text(dept.deptName || dept.name || profile.value.departmentName || profile.value.department)
    })
    const userInitial = computed(() => String(displayName.value || userName.value || '用').slice(0, 1).toUpperCase())
    const avatarUrl = computed(() => resolveAssetUrl(profile.value.avatar))
    const sexText = computed(() => {
      const sex = String(profile.value.sex ?? '')
      if (sex === '0') return '男'
      if (sex === '1') return '女'
      return '-'
    })

    const infoRows = computed(() => [
      { label: '用户名称', value: text(profile.value.userName || profile.value.username), icon: 'person' },
      { label: '手机号码', value: text(profile.value.phonenumber || profile.value.phone), icon: 'phone' },
      { label: '用户邮箱', value: text(profile.value.email), icon: 'email' },
      { label: '所属部门', value: departmentName.value, icon: 'home' },
      { label: '所属岗位', value: text(postGroup.value), icon: 'staff' },
      { label: '所属角色', value: text(roleGroup.value), icon: 'auth' },
      { label: '创建日期', value: text(profile.value.createTime || profile.value.create_time), icon: 'calendar' },
    ])

    const basicRows = computed(() => [
      { label: '用户昵称', value: text(nickName.value), icon: 'person-filled' },
      { label: '性别', value: sexText.value, icon: 'contact' },
      { label: '登录账号', value: text(userName.value), icon: 'locked' },
    ])

    function text(value, fallback = '-') {
      const normalized = String(value ?? '').trim()
      return normalized || fallback
    }

    function normalizeProfileResponse(res = {}) {
      const data = res.data || res.user || {}
      return {
        user: data.user || data,
        roleGroup: res.roleGroup || data.roleGroup || '',
        postGroup: res.postGroup || data.postGroup || '',
      }
    }

    function resolveAssetUrl(value) {
      const path = String(value || '').trim()
      if (!path) return ''
      if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) return path
      return `${String(BASE_URL || '').replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`
    }

    function applyProfile(normalized = {}) {
      profile.value = normalized.user || {}
      roleGroup.value = normalized.roleGroup || ''
      postGroup.value = normalized.postGroup || ''
      profileLoaded.value = Boolean(Object.keys(profile.value || {}).length)
      userStore.setUserInfo({
        ...(userStore.userInfo.value || {}),
        ...profile.value,
      })
    }

    async function loadProfile(options = {}) {
      if (profileRequest) return profileRequest
      const now = Date.now()
      const force = Boolean(options.force)
      if (!force && profileLoaded.value && now - lastProfileLoadAt.value < 30000) return null
      const showLoading = !profileLoaded.value && !options.silent
      if (showLoading) loading.value = true
      profileRequest = (async () => {
        const res = await userApi.getUserProfile()
        if (res.code === 200) {
          const normalized = normalizeProfileResponse(res)
          applyProfile(normalized)
          lastProfileLoadAt.value = Date.now()
        } else {
          toast.showErrorToast(res.msg || res.message || '获取个人信息失败')
        }
        return res
      })()
      try {
        return await profileRequest
      } catch (error) {
        toast.showErrorToast(error.message || '获取个人信息失败')
      } finally {
        if (showLoading) loading.value = false
        profileRequest = null
      }
    }

    function goEdit() {
      uni.navigateTo({ url: '/pages/profile-sub/edit' })
    }

    function goPassword() {
      uni.navigateTo({ url: '/pages/profile-sub/password' })
    }

    onMounted(async () => {
      const canAccess = await authGuard()
      if (canAccess) loadProfile({ force: true })
    })

    onShow(() => {
      if (userStore.token.value) loadProfile({ silent: true })
    })

    return {
      avatarUrl,
      basicRows,
      departmentName,
      displayName,
      goEdit,
      goPassword,
      infoRows,
      loading,
      postGroup,
      profileLoaded,
      userInitial,
      userName,
    }
  },
}
</script>

<style scoped>
.profile-info-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #f7f9fc 0%, #eef3f9 100%);
}

.profile-info-shell {
  min-height: 100vh;
  padding: 28rpx 28rpx calc(44rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.profile-card,
.section-card {
  border: 2rpx solid #e2e8f0;
  border-radius: 20rpx;
  background: #ffffff;
  box-shadow: 0 12rpx 28rpx rgba(15, 23, 42, 0.05);
}

.profile-card {
  padding: 30rpx;
}

.profile-head {
  display: flex;
  align-items: center;
  min-width: 0;
}

.avatar-wrap {
  width: 112rpx;
  height: 112rpx;
  border-radius: 26rpx;
  background: #eaf2ff;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  font-weight: 900;
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-wrap image {
  width: 100%;
  height: 100%;
}

.head-copy {
  min-width: 0;
  margin-left: 22rpx;
  display: grid;
  gap: 8rpx;
}

.display-name {
  color: #0f172a;
  font-size: 34rpx;
  font-weight: 900;
  line-height: 1.25;
  word-break: break-all;
}

.user-name {
  color: #64748b;
  font-size: 24rpx;
  line-height: 1.35;
  word-break: break-all;
}

.summary-grid {
  margin-top: 26rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}

.summary-item {
  min-width: 0;
  padding: 18rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  display: grid;
  gap: 8rpx;
}

.summary-item text:first-child {
  color: #64748b;
  font-size: 22rpx;
}

.summary-item text:last-child {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 800;
  word-break: break-all;
}

.section-card {
  margin-top: 22rpx;
  overflow: hidden;
}

.section-title {
  padding: 26rpx 28rpx;
  border-bottom: 1rpx solid #edf2f7;
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
}

.loading-block {
  padding: 48rpx 28rpx;
  color: #64748b;
  font-size: 25rpx;
  text-align: center;
}

.info-list {
  padding: 0 28rpx;
}

.info-row {
  min-height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.info-row + .info-row {
  border-top: 1rpx solid #edf2f7;
}

.row-label {
  display: flex;
  align-items: center;
  gap: 12rpx;
  color: #64748b;
  font-size: 25rpx;
  flex-shrink: 0;
}

.row-value {
  min-width: 0;
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.4;
  text-align: right;
  word-break: break-all;
}

.action-bar {
  margin-top: 24rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx;
}

.ghost-button,
.primary-button {
  height: 84rpx;
  margin: 0;
  border-radius: 18rpx;
  font-size: 27rpx;
  font-weight: 800;
  line-height: 84rpx;
}

.ghost-button {
  border: 2rpx solid #dbeafe;
  background: #ffffff;
  color: #2563eb;
}

.primary-button {
  border: 0;
  background: #2563eb;
  color: #ffffff;
}
</style>
