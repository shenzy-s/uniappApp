<template>
  <view class="project-tree">
    <view class="project-tree-head">
      <button class="project-tree-toggle" @click="projectsExpanded = !projectsExpanded">
        <text>项目</text>
        <uni-icons :type="projectsExpanded ? 'up' : 'down'" size="15" color="#64748b" />
      </button>
      <button class="project-tree-refresh app-refresh-button" :disabled="loading" @click="$emit('refresh')">
        <uni-icons type="refreshempty" size="15" color="#64748b" />
        <text>刷新</text>
      </button>
    </view>

    <view v-if="projectsExpanded" class="project-tree-body">
      <view v-if="loading && !projects.length" class="project-tree-state">正在读取项目...</view>
      <view v-else-if="error && !projects.length" class="project-tree-state error">
        <text>{{ error }}</text>
        <button @click="$emit('refresh')">重试</button>
      </view>
      <view v-else-if="!projects.length" class="project-tree-state">暂无项目</view>

      <view v-for="project in projects" :key="projectKey(project)" class="tree-project">
        <button class="tree-row project-row" @click="toggleNode(projectKey(project))">
          <view class="tree-row-main">
            <view class="tree-icon project-icon"><uni-icons type="folder-add" size="15" color="#b7791f" /></view>
            <text>{{ projectTitle(project) }}</text>
            <uni-icons :type="nodeExpanded(projectKey(project)) ? 'down' : 'right'" size="13" color="#94a3b8" />
          </view>
          <view class="tree-row-meta">
            <text v-if="progressLabel(project)" class="progress-badge">{{ progressLabel(project) }}</text>
            <text v-if="deliveryDate(project)">{{ deliveryDate(project) }}</text>
          </view>
        </button>

        <view v-if="nodeExpanded(projectKey(project))" class="tree-children">
          <view v-for="mold in projectMolds(project)" :key="moldKey(project, mold)" class="tree-mold">
            <button class="tree-row mold-row" @click="toggleNode(moldKey(project, mold))">
              <view class="tree-row-main">
                <view class="tree-icon"><uni-icons type="folder" size="14" color="#64748b" /></view>
                <text>{{ moldTitle(mold) }}</text>
                <uni-icons :type="nodeExpanded(moldKey(project, mold)) ? 'down' : 'right'" size="12" color="#94a3b8" />
              </view>
              <view class="tree-row-meta">
                <text v-if="progressLabel(mold)" class="progress-badge">{{ progressLabel(mold) }}</text>
                <text v-if="deliveryDate(mold)">{{ deliveryDate(mold) }}</text>
              </view>
            </button>

            <view v-if="nodeExpanded(moldKey(project, mold))" class="tree-children">
              <view v-for="category in moldCategories(mold)" :key="categoryKey(project, mold, category)" class="tree-category">
                <button class="tree-row category-row" @click="toggleNode(categoryKey(project, mold, category))">
                  <view class="tree-row-main">
                    <view class="tree-icon"><uni-icons type="bars" size="13" color="#64748b" /></view>
                    <text>{{ categoryTitle(category) }}</text>
                    <uni-icons :type="nodeExpanded(categoryKey(project, mold, category)) ? 'down' : 'right'" size="12" color="#94a3b8" />
                  </view>
                  <text class="category-count">{{ categoryActiveCount(category) }} 项</text>
                </button>

                <view v-if="nodeExpanded(categoryKey(project, mold, category))" class="tree-children">
                  <view v-for="group in categoryGroups(category)" :key="groupKey(project, mold, category, group)" class="tree-group">
                    <button class="tree-row group-row" @click="toggleNode(groupKey(project, mold, category, group))">
                      <view class="tree-row-main">
                        <view class="tree-icon"><uni-icons type="list" size="13" color="#64748b" /></view>
                        <text>{{ groupTitle(group) }}</text>
                        <uni-icons :type="nodeExpanded(groupKey(project, mold, category, group)) ? 'down' : 'right'" size="12" color="#94a3b8" />
                      </view>
                      <text class="category-count">{{ groupSuppliers(group).length }} 家</text>
                    </button>

                    <view v-if="nodeExpanded(groupKey(project, mold, category, group))" class="tree-suppliers">
                      <view v-if="!groupSuppliers(group).length" class="unassigned-row">待匹配供应商</view>
                      <button
                        v-for="supplier in groupSuppliers(group)"
                        :key="supplierKey(group, supplier)"
                        :class="supplierSessionId(supplier) === activeSessionId ? 'supplier-row active' : 'supplier-row'"
                        :disabled="openingKey === supplierKey(group, supplier)"
                        @click="$emit('open-session', leafPayload(project, mold, category, group, supplier))"
                      >
                        <view>
                          <uni-icons type="staff" size="13" color="#64748b" />
                          <text>{{ supplierTitle(supplier) }}</text>
                          <view v-if="supplier.hasUnread || supplier.has_unread" class="unread-dot" />
                        </view>
                        <view>
                          <text>{{ openingKey === supplierKey(group, supplier) ? '打开中' : supplierStatus(supplier) }}</text>
                          <text v-if="progressLabel(supplier)" class="progress-badge">{{ progressLabel(supplier) }}</text>
                        </view>
                      </button>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view v-if="error && projects.length" class="project-tree-inline-error">{{ error }}</view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  roleKey: { type: String, required: true },
  tree: { type: Object, default: () => ({ projects: [] }) },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  activeSessionId: { type: String, default: '' },
  openingKey: { type: String, default: '' }
})

defineEmits(['refresh', 'open-session'])

const projectsExpanded = ref(true)
const expandedNodes = ref({})
const projects = computed(() => Array.isArray(props.tree?.projects) ? props.tree.projects : [])

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function storageKey() {
  return `procurement_project_tree_expanded:${props.roleKey}`
}

function restoreExpansion() {
  const stored = uni.getStorageSync(storageKey())
  expandedNodes.value = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {}
}

function toggleNode(key) {
  expandedNodes.value = { ...expandedNodes.value, [key]: !expandedNodes.value[key] }
  uni.setStorageSync(storageKey(), expandedNodes.value)
}

function nodeExpanded(key) {
  return Boolean(expandedNodes.value[key])
}

function projectKey(project = {}) {
  return `project:${firstText(project.projectNo, project.project_no, project.label)}`
}

function moldKey(project = {}, mold = {}) {
  return `${projectKey(project)}/mold:${firstText(mold.moldNo, mold.mold_no, mold.label)}`
}

function categoryKey(project = {}, mold = {}, category = {}) {
  return `${moldKey(project, mold)}/category:${firstText(category.key, category.materialCategory, category.material_category, category.label)}`
}

function groupKey(project = {}, mold = {}, category = {}, group = {}) {
  return `${categoryKey(project, mold, category)}/group:${firstText(group.groupId, group.group_id, group.groupNo, group.group_no, group.label)}`
}

function supplierKey(group = {}, supplier = {}) {
  return [
    firstText(group.groupId, group.group_id, group.groupNo, group.group_no),
    firstText(supplier.orderSupplierId, supplier.order_supplier_id, supplier.supplierId, supplier.supplier_id, supplier.label)
  ].join(':')
}

function projectTitle(project = {}) {
  return firstText(project.label, project.projectNo, project.project_no, '未关联项目')
}

function moldTitle(mold = {}) {
  return firstText(mold.label, mold.moldNo, mold.mold_no, '未关联模具')
}

function categoryTitle(category = {}) {
  return firstText(category.label, category.materialCategory, category.material_category, '物料分类')
}

function groupTitle(group = {}) {
  return firstText(group.label, group.groupNo, group.group_no, group.requestNo, group.request_no, '拆单组')
}

function supplierTitle(supplier = {}) {
  return firstText(supplier.supplierShortName, supplier.supplier_short_name, supplier.supplierName, supplier.supplier_name, supplier.label, '供应商')
}

function supplierStatus(supplier = {}) {
  return firstText(supplier.statusLabel, supplier.status_label, supplier.status, '查看会话')
}

function progressLabel(node = {}) {
  const raw = node.progressPercent ?? node.progress_percent
  const value = Number(raw)
  if (!Number.isFinite(value)) return ''
  const clamped = Math.min(Math.max(value, 0), 100)
  return `${Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}%`
}

function deliveryDate(node = {}) {
  return firstText(node.deliveryDate, node.delivery_date).slice(0, 10)
}

function projectMolds(project = {}) {
  return Array.isArray(project.molds) ? project.molds : []
}

function moldCategories(mold = {}) {
  return Array.isArray(mold.categories) ? mold.categories : []
}

function categoryGroups(category = {}) {
  return Array.isArray(category.splitGroups)
    ? category.splitGroups
    : Array.isArray(category.split_groups) ? category.split_groups : []
}

function groupSuppliers(group = {}) {
  return Array.isArray(group.suppliers) ? group.suppliers : []
}

function categoryActiveCount(category = {}) {
  const count = Number(category.activeCount ?? category.active_count)
  return Number.isFinite(count) ? count : categoryGroups(category).length
}

function supplierSessionId(supplier = {}) {
  return firstText(supplier.sessionId, supplier.session_id, supplier.conversationId, supplier.conversation_id)
}

function leafPayload(project = {}, mold = {}, category = {}, group = {}, supplier = {}) {
  const context = {
    projectNo: firstText(project.projectNo, project.project_no),
    projectLabel: projectTitle(project),
    moldNo: firstText(mold.moldNo, mold.mold_no),
    moldLabel: moldTitle(mold),
    categoryKey: firstText(category.key),
    categoryName: categoryTitle(category),
    materialCategory: firstText(category.materialCategory, category.material_category),
    groupId: group.groupId ?? group.group_id ?? null,
    groupNo: firstText(group.groupNo, group.group_no),
    requestNo: firstText(supplier.requestNo, supplier.request_no, group.requestNo, group.request_no),
    supplierId: supplier.supplierId ?? supplier.supplier_id ?? null,
    supplierCode: firstText(supplier.supplierCode, supplier.supplier_code),
    supplierName: firstText(supplier.supplierName, supplier.supplier_name, supplier.label),
    supplierShortName: firstText(supplier.supplierShortName, supplier.supplier_short_name, supplier.label),
    orderSupplierId: firstText(supplier.orderSupplierId, supplier.order_supplier_id),
    orderId: supplier.orderId ?? supplier.order_id ?? null,
    orderNo: firstText(supplier.orderNo, supplier.order_no, group.orderNo, group.order_no),
    buyerId: supplier.buyerId ?? supplier.buyer_id ?? null,
    buyerName: firstText(supplier.buyerName, supplier.buyer_name),
    responsibleBuyerId: supplier.responsibleBuyerId ?? supplier.responsible_buyer_id ?? null,
    responsibleBuyerName: firstText(supplier.responsibleBuyerName, supplier.responsible_buyer_name),
    dispatchId: supplier.dispatchId ?? supplier.dispatch_id ?? null,
    externalSessionId: firstText(supplier.externalSessionId, supplier.external_session_id),
    contextScopeKey: firstText(supplier.contextScopeKey, supplier.context_scope_key),
    orderScopeKey: firstText(supplier.orderScopeKey, supplier.order_scope_key),
    businessStage: firstText(supplier.businessStage, supplier.business_stage),
    status: firstText(supplier.status),
    statusLabel: supplierStatus(supplier),
    source: 'procurement_sidebar_supplier'
  }
  return {
    key: supplierKey(group, supplier),
    node: supplier,
    context,
    title: [context.orderNo || context.groupNo || context.requestNo, context.supplierShortName || context.supplierName]
      .filter(Boolean)
      .join(' · ') || '采购项目对话'
  }
}

watch(() => props.roleKey, restoreExpansion, { immediate: true })
</script>

<style scoped>
.project-tree{padding:18rpx 0;border-bottom:1rpx solid #e2e8f0}.project-tree-head{display:flex;align-items:center;gap:8rpx}.project-tree-toggle{flex:1;height:56rpx;margin:0;padding:0 12rpx;border:0;background:transparent;color:#64748b;font-size:24rpx;display:flex;align-items:center;justify-content:space-between}.project-tree-refresh{flex:0 0 48rpx;width:48rpx;height:48rpx;margin:0;padding:0;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:center}.project-tree-body{display:grid;gap:4rpx}.project-tree-state{padding:18rpx 14rpx;color:#94a3b8;font-size:22rpx}.project-tree-state.error{display:flex;align-items:center;justify-content:space-between;gap:10rpx;color:#dc2626}.project-tree-state button{width:auto;margin:0;padding:7rpx 13rpx;border:0;border-radius:999rpx;background:#fee2e2;color:#b91c1c;font-size:20rpx}.tree-row{width:100%;min-height:66rpx;margin:0;padding:10rpx 12rpx;border:0;border-radius:11rpx;background:transparent;display:flex;align-items:center;justify-content:space-between;gap:10rpx;text-align:left;box-sizing:border-box}.tree-row:active,.supplier-row:active{background:#eef4fb}.tree-row-main{min-width:0;display:flex;align-items:center;gap:8rpx}.tree-row-main>text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:23rpx;font-weight:800;color:#0f172a}.tree-icon{flex:0 0 30rpx;width:30rpx;height:30rpx;border-radius:8rpx;background:#eef2f7;display:flex;align-items:center;justify-content:center}.project-icon{background:#fff4dc}.tree-row-meta{flex:0 0 auto;display:flex;align-items:center;gap:8rpx;color:#64748b;font-size:18rpx}.progress-badge{padding:3rpx 7rpx;border-radius:999rpx;background:#dcfce7;color:#15803d!important;font-size:17rpx!important;font-weight:900}.tree-children{padding-left:18rpx;border-left:1rpx solid #e2e8f0}.mold-row .tree-row-main>text{font-size:22rpx}.category-row .tree-row-main>text,.group-row .tree-row-main>text{font-size:21rpx}.category-count{flex:0 0 auto;color:#64748b;font-size:18rpx}.tree-suppliers{display:grid;gap:3rpx;padding:2rpx 0 6rpx 16rpx}.supplier-row{width:100%;min-height:62rpx;margin:0;padding:9rpx 11rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:space-between;gap:8rpx;text-align:left}.supplier-row.active{background:#dbeafe}.supplier-row>view{min-width:0;display:flex;align-items:center;gap:7rpx}.supplier-row>view:first-child>text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:20rpx;font-weight:800;color:#334155}.supplier-row>view:last-child{flex:0 0 auto;color:#64748b;font-size:17rpx}.unread-dot{flex:0 0 10rpx;width:10rpx;height:10rpx;border-radius:50%;background:#ef4444}.unassigned-row{padding:13rpx;color:#94a3b8;font-size:19rpx}.project-tree-inline-error{padding:10rpx 12rpx;color:#dc2626;font-size:19rpx}
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
