import { computed, onMounted, ref } from 'vue'

function readWindowInfo() {
  if (typeof uni === 'undefined') return {}
  try {
    if (typeof uni.getWindowInfo === 'function') return uni.getWindowInfo()
    if (typeof uni.getSystemInfoSync === 'function') return uni.getSystemInfoSync()
  } catch (error) {
    return {}
  }
  return {}
}

function readSafeAreaBottom(info) {
  const insetBottom = Number(info && info.safeAreaInsets && info.safeAreaInsets.bottom)
  if (info && info.safeAreaInsets && Number.isFinite(insetBottom)) return Math.max(insetBottom, 0)

  const screenHeight = Number(info && info.screenHeight)
  const safeAreaBottom = Number(info && info.safeArea && info.safeArea.bottom)
  if (Number.isFinite(screenHeight) && Number.isFinite(safeAreaBottom) && screenHeight > safeAreaBottom) {
    return screenHeight - safeAreaBottom
  }
  return 0
}

export function useAgentSafeArea() {
  const statusBarHeight = ref(0)
  const safeAreaBottom = ref(0)
  const safeAreaStyle = computed(() => {
    return {
      '--agent-safe-area-top': statusBarHeight.value > 0
        ? `${statusBarHeight.value}px`
        : 'env(safe-area-inset-top)',
      '--agent-safe-area-bottom': safeAreaBottom.value > 0
        ? `${safeAreaBottom.value}px`
        : 'env(safe-area-inset-bottom)'
    }
  })

  function updateSafeArea() {
    const info = readWindowInfo()
    statusBarHeight.value = Number(info.statusBarHeight || 0)
    safeAreaBottom.value = readSafeAreaBottom(info)
  }

  onMounted(updateSafeArea)

  return {
    statusBarHeight,
    safeAreaBottom,
    safeAreaStyle,
    updateSafeArea
  }
}
