import { ref, onMounted, onUnmounted } from 'vue'

export function useNetwork() {
  const isConnected = ref(true)
  const networkType = ref('unknown')

  function handleNetworkChange(res) {
    isConnected.value = res.isConnected
    networkType.value = res.networkType
  }

  onMounted(() => {
    uni.getNetworkType({
      success: (res) => {
        networkType.value = res.networkType
        isConnected.value = res.networkType !== 'none'
      }
    })

    uni.onNetworkStatusChange(handleNetworkChange)
  })

  onUnmounted(() => {
    uni.offNetworkStatusChange(handleNetworkChange)
  })

  return {
    isConnected,
    networkType
  }
}
