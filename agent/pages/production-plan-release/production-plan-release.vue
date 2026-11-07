<template>
  <ProductionScheduleBoard
    ref="scheduleBoard"
    mode="unified"
    :refresh-sequence="refreshSequence"
  />
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { onLoad, onReady, onShow, onUnload } from '@dcloudio/uni-app'
import ProductionScheduleBoard from '../../components/ProductionScheduleBoard.vue'

const scheduleBoard = ref(null)
const refreshSequence = ref(0)
let refreshTimer = null

function refreshScheduleBoard(attempt = 0) {
  if (attempt === 0) refreshSequence.value += 1
  if (refreshTimer) {
    clearTimeout(refreshTimer)
    refreshTimer = null
  }
  nextTick(() => {
    if (scheduleBoard.value && typeof scheduleBoard.value.refresh === 'function') {
      void scheduleBoard.value.refresh(true)
      return
    }
    if (attempt < 10) {
      refreshTimer = setTimeout(() => refreshScheduleBoard(attempt + 1), 50)
    }
  })
}

onLoad(() => refreshScheduleBoard())
onReady(() => refreshScheduleBoard())
onShow(() => refreshScheduleBoard())
onUnload(() => {
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = null
})
</script>

