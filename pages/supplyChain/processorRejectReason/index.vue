<template><ReasonMaintenancePage title="拒单原因维护" :api="api" :permissions="permissions" /></template>
<script setup>
import ReasonMaintenancePage from '../../../components/supply-chain/ReasonMaintenancePage.vue'
import { processorRejectReasonApi as api } from '../api/processorRejectReason'
const permissions = { list: 'supplyChain:processorRejectReason:list', add: 'supplyChain:processorRejectReason:add', edit: 'supplyChain:processorRejectReason:edit', remove: 'supplyChain:processorRejectReason:remove' }
</script>
