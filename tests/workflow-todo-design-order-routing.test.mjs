import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (relative) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8')
const navigationSource = read('pages/workflow/utils/designApprovalNavigation.js')
const navigation = await import(`data:text/javascript;base64,${Buffer.from(navigationSource).toString('base64')}`)
const purchaseNavigationSource = read('pages/workflow/utils/purchaseApprovalNavigation.js')
const purchaseNavigation = await import(`data:text/javascript;base64,${Buffer.from(purchaseNavigationSource).toString('base64')}`)
const pageSource = read('pages/workflow/todo/index.vue')
const purchaseManagerPageSource = read('pages/purchase/managerAiConversation/index.vue')

test('design manager task is selected from nested workflow tasks by task ID', () => {
  const context = navigation.resolveDesignOrderTodoContext({
    business_type: 'design_order',
    task_id: 41,
    instance_id: 31,
    payload: { request_id: 51, request_no: 'DO-51' },
    pending_tasks: [
      { id: 40, node_code: 'MOLD_MANAGER_APPROVAL', node_name: '模具总经理审批' },
      { id: 41, node_code: 'DESIGN_MANAGER_APPROVAL', node_name: '设计主管审批' },
    ],
  })

  assert.equal(context.isDesignOrder, true)
  assert.equal(context.isDedicatedApproval, true)
  assert.equal(context.taskId, '41')
  assert.equal(context.businessId, '51')
  assert.equal(context.instanceId, '31')
  assert.equal(context.nodeCode, 'DESIGN_MANAGER_APPROVAL')
  assert.equal(context.roleResident, 'design_manager')
})

test('a list row without node metadata is promoted to a dedicated route after workflow detail loads', () => {
  const row = {
    businessType: 'design_order',
    taskId: 46,
    businessId: 56,
  }
  const detail = {
    instance: { processInstanceId: 36 },
    pendingTasks: [
      { id: 46, node_code: 'DESIGN_MANAGER_APPROVAL', node_name: '设计主管审批' },
    ],
  }
  const context = navigation.resolveDesignOrderTodoContext(row, detail)
  const route = navigation.resolveDesignOrderApprovalRoute(
    { ...row, ...detail, businessType: context.businessType },
    { mode: 'approve', from: 'workflow-todo' },
  )

  assert.equal(context.isDedicatedApproval, true)
  assert.equal(context.roleResident, 'design_manager')
  assert.equal(route.canRoute, true)
  assert.match(route.url, /roleResident=design_manager/)
  assert.match(route.url, /taskId=46/)
  assert.match(route.url, /businessId=56/)
})

test('mold manager route carries the complete approval identity to the dedicated workbench', () => {
  const route = navigation.resolveDesignOrderApprovalRoute({
    taskId: 61,
    businessId: 71,
    instanceId: 81,
    businessType: 'design_order',
    nodeCode: 'MOLD_MANAGER_APPROVAL',
  }, { mode: 'view', from: 'workflow-todo' })

  assert.equal(route.canRoute, true)
  assert.equal(route.roleResident, 'mold_manager')
  assert.equal(route.path, '/pages/design/moldManagerAiConversation/index')
  const parsed = new URL(`https://mobile.example${route.url}`)
  assert.equal(parsed.searchParams.get('roleResident'), 'mold_manager')
  assert.equal(parsed.searchParams.get('taskId'), '61')
  assert.equal(parsed.searchParams.get('businessId'), '71')
  assert.equal(parsed.searchParams.get('instanceId'), '81')
  assert.equal(parsed.searchParams.get('mode'), 'view')
  assert.equal(parsed.searchParams.get('autoOpen'), '1')
})

test('Chinese design approval node names use the dedicated role route', () => {
  const design = navigation.resolveDesignOrderApprovalRoute({
    id: 62,
    business_id: 72,
    business_type: 'design_order',
    node_name: '设计主管审批',
  })
  const mold = navigation.resolveDesignOrderApprovalRoute({
    id: 63,
    business_id: 73,
    business_type: 'design_order',
    current_node_name: '模具总经理审批',
  })

  assert.equal(design.canRoute, true)
  assert.equal(design.roleResident, 'design_manager')
  assert.equal(mold.canRoute, true)
  assert.equal(mold.roleResident, 'mold_manager')
})

test('dedicated nodes with missing IDs are blocked and ordinary design nodes stay generic', () => {
  const incomplete = navigation.resolveDesignOrderApprovalRoute({
    taskId: 64,
    businessType: 'design_order',
    nodeCode: 'DESIGN_MANAGER_APPROVAL',
  })
  assert.equal(incomplete.isDedicatedApproval, true)
  assert.equal(incomplete.canRoute, false)
  assert.equal(incomplete.url, '')

  const general = navigation.resolveDesignOrderApprovalRoute({
    taskId: 65,
    businessId: 75,
    businessType: 'design_order',
    nodeCode: 'GENERAL_MANAGER_APPROVAL',
    nodeName: '总经理审批',
  })
  assert.equal(general.isDedicatedApproval, false)
  assert.equal(general.canRoute, false)
  assert.equal(general.url, '')
})

test('Agent design_order_transfer state key is not treated as ERP workflow business type', () => {
  const route = navigation.resolveDesignOrderApprovalRoute({
    taskId: 66,
    businessId: 76,
    businessType: 'design_order_transfer',
    nodeCode: 'DESIGN_MANAGER_APPROVAL',
  })
  assert.equal(route.isDesignOrder, false)
  assert.equal(route.isDedicatedApproval, false)
  assert.equal(route.canRoute, false)
  assert.equal(route.url, '')
})

test('design order todo stays in the workflow detail popup instead of opening the manager workbench', () => {
  assert.match(pageSource, /@click\.stop="openDetail\(item, 'approve'\)"/)
  assert.match(pageSource, /async function openDetail\(row, mode = 'view'\) \{[\s\S]*?detailPopup\.value\?\.open\(\)[\s\S]*?await loadCurrentDetail\(\)/)
  assert.match(pageSource, /const context = resolveDesignOrderTodoContext\(item, detailData\.value\)/)
  assert.doesNotMatch(pageSource, /resolveDesignOrderApprovalRoute/)
  assert.doesNotMatch(pageSource, /pages\/design\/managerAiConversation\/index/)
  assert.doesNotMatch(pageSource, /url: designTarget\.url/)
})

test('purchase manager approval routes to the purchase manager ERP approval workbench', () => {
  const route = purchaseNavigation.resolvePurchaseManagerApprovalRoute({
    businessType: 'design_order',
    businessNo: 'PR20260924152522',
    businessId: 901,
    taskId: 902,
    instanceId: 903,
    nodeCode: 'PURCHASE_MANAGER_APPROVAL',
    nodeName: '采购主管审批',
  }, { mode: 'approve', from: 'workflow-todo' })

  assert.equal(route.isPurchaseManagerApproval, true)
  assert.equal(route.canRoute, true)
  assert.equal(route.businessId, '901')
  assert.equal(route.taskId, '902')
  assert.match(route.url, /pages%2Fpurchase|pages\/purchase/)
  assert.match(route.url, /businessId=901/)
  assert.match(route.url, /taskId=902/)
  assert.match(route.url, /instanceId=903/)
  assert.match(route.url, /businessNo=PR20260924152522/)
  assert.match(route.url, /mode=approve/)
  assert.match(pageSource, /resolvePurchaseManagerApprovalRoute\(item[\s\S]*?uni\.navigateTo\(\{ url: purchaseApprovalRoute\.url \}\)/)
  assert.match(purchaseManagerPageSource, /maybeAutoOpenApprovalFromRoute/)
  assert.match(purchaseManagerPageSource, /openApprovalDetail\(target,[\s\S]*?readOnly:/)
  assert.match(purchaseManagerPageSource, /readOnly: approvalReadOnly\.value \? 1 : undefined/)
})

test('purchase manager route requires the real business ID instead of the request number', () => {
  const route = purchaseNavigation.resolvePurchaseManagerApprovalRoute({
    businessType: 'design_order',
    businessNo: 'PR20260924152522',
    businessId: 'PR20260924152522',
    taskId: 902,
    nodeCode: 'PURCHASE_MANAGER_APPROVAL',
  })

  assert.equal(route.isPurchaseManagerApproval, true)
  assert.equal(route.canRoute, false)
  assert.equal(route.url, '')
})

test('purchase manager approval can be identified from workflow detail when the list row omits node metadata', () => {
  const row = {
    businessType: 'design_order',
    businessNo: 'PR20260924152522',
    taskId: 902,
    instanceId: 903,
  }
  const detail = {
    request: {
      businessId: 901,
      businessNo: 'PR20260924152522',
    },
    pendingTasks: [
      { id: 901, nodeCode: 'DESIGN_MANAGER_APPROVAL', nodeName: '设计主管审批' },
      { id: 902, nodeCode: 'PURCHASE_MANAGER_APPROVAL', nodeName: '采购主管审批' },
    ],
  }
  const context = purchaseNavigation.resolvePurchaseManagerApprovalContext(row, detail)
  const route = purchaseNavigation.resolvePurchaseManagerApprovalRoute(
    { ...row, detail },
    { mode: 'approve', from: 'workflow-todo' },
  )

  assert.equal(context.isPurchaseManagerApproval, true)
  assert.equal(context.taskId, '902')
  assert.equal(context.businessId, '901')
  assert.equal(context.nodeCode, 'PURCHASE_MANAGER_APPROVAL')
  assert.equal(route.canRoute, true)
  assert.match(route.url, /businessId=901/)
  assert.match(route.url, /taskId=902/)
  assert.match(pageSource, /normalizeWorkflowDetail\(await workflowTodoApi\.detail\(item\.instanceId\)\)/)
  assert.match(pageSource, /detailPurchaseApprovalRoute = resolvePurchaseManagerApprovalRoute\(\{[\s\S]*detail: prefetchedDetail/)
  assert.match(pageSource, /loadCurrentDetail\(prefetchedDetail, prefetchedDetailError\)/)
})

test('generic detail loading failures render an error instead of empty flow records', () => {
  assert.match(pageSource, /v-else-if="detailLoadError" class="detail-load-error"/)
  assert.match(pageSource, /!Object\.keys\(nextDetail\)\.length/)
  assert.match(pageSource, /detailLoadError\.value = error\?\.message \|\| '加载待办详情失败，请重试'/)
  assert.match(pageSource, /!detailLoading && !detailLoadError && detailMode === 'approve'/)
})

test('detail response keeps the generic approval popup and preserves the workflow task identity', () => {
  const loadDetailSource = pageSource.slice(
    pageSource.indexOf('async function loadCurrentDetail()'),
    pageSource.indexOf('async function retryDetail()'),
  )
  assert.match(pageSource, /const context = resolveDesignOrderTodoContext\(item, detailData\.value\)/)
  assert.match(pageSource, /approveForm\.taskId = context\.taskId \|\| approveForm\.taskId/)
  assert.match(pageSource, /approveForm\.approvalVersion = resolveApprovalVersion\(detailData\.value, item\)/)
  assert.match(pageSource, /await loadOutsourcePricingDetail\(\)/)
  assert.doesNotMatch(loadDetailSource, /detailPopup\.value\?\.close\(\)|uni\.navigateTo\(/)
})
