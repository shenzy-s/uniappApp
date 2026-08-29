import { ref } from 'vue'
import { userApi } from '../api/system/user'
import { STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { syncPushClientId, unbindPushClientId } from '../utils/pushClient'

export function useUserStore() {
  const token = ref(uni.getStorageSync(STORAGE_KEY_TOKEN) || '')
  const userInfo = ref(uni.getStorageSync(STORAGE_KEY_USER_INFO) || null)

  const isLoggedIn = ref(token.value.length > 0)

  function resolveProfileResponse(res) {
    const profile = res?.data || res || null
    const user = profile?.user || res?.user || null
    if (user) {
      return {
        ...user,
        permissions: profile.permissions ?? profile.perms ?? user.permissions ?? user.perms ?? [],
        roles: profile.roles ?? user.roles ?? [],
      }
    }
    return profile
  }

  function syncCurrentPushClient(profile) {
    // #ifdef APP-PLUS
    syncPushClientId({ userInfo: profile }).catch((error) => {
      console.error('Sync push client failed:', error)
    })
    // #endif
  }

  function unbindCurrentPushClient(profile) {
    // #ifdef APP-PLUS
    unbindPushClientId({ userInfo: profile }).catch((error) => {
      console.error('Unbind push client failed:', error)
    })
    // #endif
  }

  function isTransientRequestError(error) {
    const message = String(error?.message || error?.errMsg || error || '')
    return /request:fail|timeout|timed out|network|failed to fetch|econn/i.test(message)
  }

  function keepCachedLoginState() {
    const cachedToken = token.value || uni.getStorageSync(STORAGE_KEY_TOKEN) || ''
    if (!cachedToken) return false
    token.value = cachedToken
    if (!userInfo.value) {
      userInfo.value = uni.getStorageSync(STORAGE_KEY_USER_INFO) || null
    }
    isLoggedIn.value = true
    return true
  }

  async function login(credentials) {
    try {
      const res = await userApi.login(
        credentials.username,
        credentials.password,
        credentials.code,
        credentials.uuid
      )
      
      if (res.code === 200) {
        const tokenValue = res.token || res.access_token || res.data?.token || res.data?.access_token
        if (!tokenValue) {
          return false
        }

        token.value = tokenValue
        isLoggedIn.value = true
        
        uni.setStorageSync(STORAGE_KEY_TOKEN, tokenValue)
        
        const userInfoRes = await userApi.getProfile()
        const profile = resolveProfileResponse(userInfoRes)
        if (userInfoRes.code === 200 && profile) {
          userInfo.value = profile
          uni.setStorageSync(STORAGE_KEY_USER_INFO, profile)
          syncCurrentPushClient(profile)
        }
        
        return true
      }
      return false
    } catch (error) {
      console.error('Login failed:', error)
      return false
    }
  }

  async function logout() {
    try {
      await userApi.logout()
    } catch (error) {
      console.error('Logout failed:', error)
    } finally {
      unbindCurrentPushClient(userInfo.value || uni.getStorageSync(STORAGE_KEY_USER_INFO) || {})
      token.value = ''
      userInfo.value = null
      isLoggedIn.value = false
      uni.removeStorageSync(STORAGE_KEY_TOKEN)
      uni.removeStorageSync(STORAGE_KEY_USER_INFO)
    }
  }

  async function checkLoginStatus(options = {}) {
    const allowCached = options.allowCached !== false
    if (!token.value) {
      return false
    }

    try {
      const res = await userApi.getProfile()
      const profile = resolveProfileResponse(res)
      if (res.code === 200 && profile) {
        userInfo.value = profile
        isLoggedIn.value = true
        uni.setStorageSync(STORAGE_KEY_USER_INFO, profile)
        syncCurrentPushClient(profile)
        return true
      }
      return false
    } catch (error) {
      if (allowCached && isTransientRequestError(error) && keepCachedLoginState()) {
        console.warn('Check login status skipped because ERP is temporarily unavailable:', error)
        return true
      }
      console.error('Check login status failed:', error)
      return false
    }
  }

  async function getProfile() {
    try {
      const res = await userApi.getProfile()
      const profile = resolveProfileResponse(res)
      if (res.code === 200 && profile) {
        userInfo.value = profile
        uni.setStorageSync(STORAGE_KEY_USER_INFO, profile)
        syncCurrentPushClient(profile)
        return profile
      }
      return null
    } catch (error) {
      console.error('Get profile failed:', error)
      return null
    }
  }

  function setUserInfo(profile) {
    userInfo.value = profile
    uni.setStorageSync(STORAGE_KEY_USER_INFO, profile)
    syncCurrentPushClient(profile)
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    login,
    logout,
    checkLoginStatus,
    getProfile,
    setUserInfo
  }
}
