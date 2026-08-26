<template>
  <view class="role-entry-page" />
</template>

<script setup>
import { onLoad } from '@dcloudio/uni-app'

onLoad(() => {
  uni.setStorageSync('manager_ai_role_resident', 'mold_manager')
  uni.redirectTo({
    url: '/pages/design/managerAiConversation/index?roleResident=mold_manager'
  })
})
</script>

<style scoped>
.role-entry-page {
  min-height: 100vh;
  background: #f4f7fb;
}
</style>
