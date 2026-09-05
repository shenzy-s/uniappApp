<template><ReasonMaintenancePage title="收料异常原因维护" :api="api" :permissions="permissions" /></template>
<script setup>
import ReasonMaintenancePage from '../../../components/supply-chain/ReasonMaintenancePage.vue'
import { processorMaterialReceiptReasonApi as api } from '../api/processorMaterialReceiptExceptionReason'
const permissions = { list: 'supplyChain:processorMaterialReceiptExceptionReason:list', add: 'supplyChain:processorMaterialReceiptExceptionReason:add', edit: 'supplyChain:processorMaterialReceiptExceptionReason:edit', remove: 'supplyChain:processorMaterialReceiptExceptionReason:remove' }
</script>
