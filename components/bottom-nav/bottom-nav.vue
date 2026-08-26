<template>
  <view class="bottom-nav">
    <view class="bottom-nav__bar" :class="canScan ? 'bottom-nav__bar--with-scan' : 'bottom-nav__bar--no-scan'">
      <view
        class="bottom-nav__item"
        :class="{ 'bottom-nav__item--active': current === 'home' }"
        @click="goHome"
      >
        <view class="bottom-nav__icon bottom-nav__icon--grid">
          <text
            v-for="cell in 4"
            :key="cell"
            class="bottom-nav__grid-cell"
          ></text>
        </view>
        <text class="bottom-nav__label">首页</text>
      </view>

      <view v-if="canScan" class="bottom-nav__center-wrap">
        <view class="bottom-nav__center-shadow"></view>
        <view class="bottom-nav__center" @click="handleScan">
          <view class="bottom-nav__scan">
            <text class="bottom-nav__scan-corner bottom-nav__scan-corner--lt"></text>
            <text class="bottom-nav__scan-corner bottom-nav__scan-corner--rt"></text>
            <text class="bottom-nav__scan-corner bottom-nav__scan-corner--lb"></text>
            <text class="bottom-nav__scan-corner bottom-nav__scan-corner--rb"></text>
          </view>
        </view>
      </view>

      <view
        class="bottom-nav__item"
        :class="{ 'bottom-nav__item--active': current === 'profile' }"
        @click="goProfile"
      >
        <view class="bottom-nav__icon bottom-nav__icon--user">
          <text class="bottom-nav__user-head"></text>
          <text class="bottom-nav__user-body"></text>
        </view>
        <text class="bottom-nav__label">我的</text>
      </view>
    </view>
    <view class="bottom-nav__safe"></view>
  </view>
</template>

<script>
import { computed, onMounted } from 'vue'
import { useUserStore } from '../../store/user'
import { canScanBusinessCode, scanBusinessCode } from '../../utils/businessScan'
import { resolveHomePageUrl } from '../../utils/roleHome'

export default {
  props: {
    current: {
      type: String,
      default: 'home',
    },
  },
  setup(props) {
    const userStore = useUserStore()
    const canScan = computed(() => canScanBusinessCode(userStore.userInfo.value || {}))

    onMounted(() => {
      if (userStore.isLoggedIn.value) {
        userStore.getProfile()
      }
    })

    function go(url, key) {
      if (props.current === key) {
        return
      }
      const targetUrl = url === '/pages/index/index' ? resolveHomePageUrl(userStore.userInfo.value || {}) : url
      if (targetUrl === '/pages/index/index' || targetUrl === '/pages/profile/index') {
        uni.switchTab({ url: targetUrl })
        return
      }
      uni.reLaunch({ url: targetUrl })
    }

    function goHome() {
      go('/pages/index/index', 'home')
    }

    function goProfile() {
      go('/pages/profile/index', 'profile')
    }

    function handleScan() {
      scanBusinessCode(userStore.userInfo.value || {})
    }

    return {
      canScan,
      goHome,
      goProfile,
      handleScan,
    }
  },
}
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 99;
  pointer-events: none;
}

.bottom-nav__bar {
  position: relative;
  height: calc(118rpx + env(safe-area-inset-bottom));
  padding: 14rpx 48rpx env(safe-area-inset-bottom);
  background: rgba(255, 255, 255, 0.98);
  border-top: 1rpx solid #e8edf5;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  box-shadow: 0 -8rpx 24rpx rgba(31, 41, 55, 0.04);
  box-sizing: border-box;
  pointer-events: auto;
}

.bottom-nav__bar--with-scan {
  padding-left: 0;
  padding-right: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  justify-items: center;
}

.bottom-nav__bar--no-scan {
  padding-left: 0;
  padding-right: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  justify-items: center;
}

.bottom-nav__item {
  width: 120rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #a0a7b4;
}

.bottom-nav__item--active {
  color: var(--app-primary);
}

.bottom-nav__icon {
  position: relative;
  width: 42rpx;
  height: 42rpx;
  margin-top: 4rpx;
}

.bottom-nav__icon--grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6rpx;
}

.bottom-nav__grid-cell {
  width: 18rpx;
  height: 18rpx;
  border-radius: 4rpx;
  background: currentColor;
}

.bottom-nav__icon--user {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.bottom-nav__user-head,
.bottom-nav__user-body,
.bottom-nav__scan-corner {
  display: block;
}

.bottom-nav__user-head {
  width: 18rpx;
  height: 18rpx;
  border-radius: 50%;
  background: currentColor;
}

.bottom-nav__user-body {
  width: 30rpx;
  height: 14rpx;
  margin-top: 5rpx;
  border-radius: 16rpx 16rpx 8rpx 8rpx;
  background: currentColor;
}

.bottom-nav__label {
  margin-top: 10rpx;
  font-size: 22rpx;
  line-height: 1;
  color: inherit;
}

.bottom-nav__center-wrap {
  position: relative;
  width: 140rpx;
  display: flex;
  justify-content: center;
}

.bottom-nav__center-shadow {
  position: absolute;
  top: -10rpx;
  width: 94rpx;
  height: 94rpx;
  border-radius: 50%;
  background: rgba(47, 125, 246, 0.18);
  filter: blur(10rpx);
}

.bottom-nav__center {
  position: absolute;
  top: -38rpx;
  width: 94rpx;
  height: 94rpx;
  border-radius: 50%;
  background: linear-gradient(180deg, #2f8cff 0%, #0f78f2 100%);
  border: 8rpx solid #f7f9fc;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16rpx 30rpx rgba(47, 125, 246, 0.28);
}

.bottom-nav__scan {
  position: relative;
  width: 34rpx;
  height: 34rpx;
}

.bottom-nav__scan-corner {
  position: absolute;
  width: 12rpx;
  height: 12rpx;
  border-color: #fff;
}

.bottom-nav__scan-corner--lt {
  top: 0;
  left: 0;
  border-top-width: 4rpx;
  border-left-width: 4rpx;
  border-top-style: solid;
  border-left-style: solid;
  border-top-left-radius: 6rpx;
}

.bottom-nav__scan-corner--rt {
  top: 0;
  right: 0;
  border-top-width: 4rpx;
  border-right-width: 4rpx;
  border-top-style: solid;
  border-right-style: solid;
  border-top-right-radius: 6rpx;
}

.bottom-nav__scan-corner--lb {
  bottom: 0;
  left: 0;
  border-bottom-width: 4rpx;
  border-left-width: 4rpx;
  border-bottom-style: solid;
  border-left-style: solid;
  border-bottom-left-radius: 6rpx;
}

.bottom-nav__scan-corner--rb {
  right: 0;
  bottom: 0;
  border-right-width: 4rpx;
  border-bottom-width: 4rpx;
  border-right-style: solid;
  border-bottom-style: solid;
  border-bottom-right-radius: 6rpx;
}

.bottom-nav__safe {
  height: env(safe-area-inset-bottom);
  background: rgba(255, 255, 255, 0.98);
  pointer-events: none;
}


/* #ifdef APP-PLUS */
.bottom-nav__icon--grid {
  gap: 0;
}

.bottom-nav__icon--grid > *:not(:nth-child(2n + 1)) {
  margin-left: 6rpx;
}

.bottom-nav__icon--grid > *:nth-child(n + 3) {
  margin-top: 6rpx;
}
/* #endif */
</style>
