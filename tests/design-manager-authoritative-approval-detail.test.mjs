import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (relative) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const helperSource = read('pages/design/utils/designApprovalPurchaseDetail.js')
const helper = await import(`data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`)
const managerPage = read('pages/design/managerAiConversation/index.vue')
const managerApi = read('pages/design/api/design/managerAiConversation.js')

test('设计审批采购明细可从多层 ERP 响应中解包并归一化 snake_case 字段', () => {
  const response = {
    code: 200,
    data: {
      result: {
        business_id: '4201',
        request_no: 'DO-4201',
        approval_version: 'v17',
        details: [{
          detail_id: 17,
          line_no: 2,
          material_no: 'M-02',
          material_name: '镶件',
          material_mark: 'S50C',
          spec_raw: '20*30',
          material_type: '圆环',
          material_shape: '圆料',
          qty: 3,
          unit_name: 'PCS',
          drawing_access_status: 'available',
          drawing_preview_url: '/drawing/17.dxf',
          drawing_download_url: '/drawing/17.dxf',
          drawing_file_name: '17.dxf',
          editable: 1,
          detail_version: 'd9',
          scrap_match_available: true,
          scrap_reserved_quantity: 1
        }]
      }
    }
  }

  const detail = helper.normalizeDesignApprovalPurchaseDetail(response, '4201')
  assert.ok(detail)
  assert.equal(detail.businessId, '4201')
  assert.equal(detail.requestId, '4201')
  assert.equal(detail.requestNo, 'DO-4201')
  assert.equal(detail.approvalVersion, 'v17')
  assert.equal(detail.items.length, 1)
  assert.deepEqual(detail.items[0], {
    ...detail.items[0],
    detailId: 17,
    seq: 2,
    materialNo: 'M-02',
    materialName: '镶件',
    materialMark: 'S50C',
    specification: '20*30',
    materialType: '圆环',
    materialShape: '圆料',
    quantity: 3,
    unit: 'PCS',
    drawingAccessStatus: 'available',
    drawingPreviewUrl: '/drawing/17.dxf',
    drawingDownloadUrl: '/drawing/17.dxf',
    drawingFileName: '17.dxf',
    editable: true,
    detailVersion: 'd9',
    scrapMatchAvailable: true,
    scrapReservedQuantity: 1
  })
})

test('设计审批采购明细拒绝空响应和业务 ID 不匹配响应', () => {
  assert.equal(helper.unwrapDesignApprovalPurchaseDetail({ code: 200, data: {} }), null)
  assert.equal(helper.normalizeDesignApprovalPurchaseDetail({ data: { business_id: '99', items: [] } }, '42'), null)
  assert.equal(helper.normalizeDesignApprovalPurchaseDetail({ data: { items: [] } }, '42'), null)
})

test('设计审批采购明细可读取工作流嵌入明细并保留外层版本', () => {
  const detail = helper.normalizeDesignApprovalPurchaseDetail({
    data: {
      business_id: '42',
      approval_version: 'v8',
      businessData: {
        details: [{ detail_id: 7, material_no: 'M-7', quantity: 1 }]
      }
    }
  }, '42')
  assert.equal(detail?.businessId, '42')
  assert.equal(detail?.approvalVersion, 'v8')
  assert.equal(detail?.items[0]?.detailId, 7)
})

test('设计审批采购明细兼容模具总经理工作流返回的待处理明细容器', () => {
  const detail = helper.normalizeDesignApprovalPurchaseDetail({
    request_id: '42',
    pendingDetails: [{ requestDetailId: 8, line_no: 3, material_name: '导柱', qty: 2 }]
  }, '42')
  assert.equal(detail?.businessId, '42')
  assert.equal(detail?.items.length, 1)
  assert.equal(detail?.items[0]?.detailId, 8)
  assert.equal(detail?.items[0]?.materialName, '导柱')
})

test('设计审批采购明细兼容直接 approvalState 和委外明细字段', () => {
  const detail = helper.normalizeDesignApprovalPurchaseDetail({
    approvalState: {
      profile: 'mold_manager_approval',
      detail: {
        request_id: '42',
        outsource_items: [{ requestDetailId: 18, material_name: '方料', qty: 4 }]
      }
    }
  }, '42')
  assert.equal(detail?.items.length, 1)
  assert.equal(detail?.items[0]?.detailId, 18)
  assert.equal(detail?.items[0]?.materialName, '方料')
})

test('空 detail 不会遮蔽 approvalState 中的采购明细', () => {
  const source = {
    data: {
      detail: {},
      approvalState: { detail: { businessId: '42', items: [{ requestDetailId: 20, materialName: '圆料' }] } }
    }
  }
  const detail = helper.normalizeDesignApprovalPurchaseDetail(source, '42')
  assert.equal(detail?.items[0]?.detailId, 20)
})

test('审批状态缺少 profile 时使用当前角色作为兼容归属', () => {
  assert.match(managerApi, /approvalState\.profile \|\| currentRoleContext\(\)\.key/)
  assert.match(managerApi, /setManagerAiRoleContext\(roleKey/)
})

test('设计审批采购明细可从同审批单 Widget 回退，且过滤流程区段和错单', () => {
  const widget = {
    requestId: '42',
    requestNo: 'PR-42',
    sections: [
      { title: '审批流程', columns: [{ key: 'status' }], rows: [{ status: '待处理' }] },
      {
        title: '采购明细',
        columns: [{ key: 'materialNo' }, { key: 'materialName' }, { key: 'specification' }, { key: 'quantity' }],
        rows: [{ requestDetailId: 19, materialNo: 'M-19', materialName: '方料', specification: '20*30', quantity: 2 }]
      }
    ]
  }
  const detail = helper.normalizeDesignApprovalWidgetPurchaseDetail(widget, { businessId: '42', requestNo: 'PR-42' })
  assert.equal(detail?.items.length, 1)
  assert.equal(detail?.items[0]?.detailId, 19)
  assert.equal(helper.normalizeDesignApprovalWidgetPurchaseDetail({ ...widget, requestId: '99' }, { businessId: '42', requestNo: 'PR-42' }), null)
  assert.equal(helper.normalizeDesignApprovalWidgetPurchaseDetail({ ...widget, requestNo: 'PR-99' }, { businessId: '42', requestNo: 'PR-42' }), null)
})

test('设计审批采购明细为重复行生成稳定且唯一的 key', () => {
  const detail = helper.normalizeDesignApprovalPurchaseDetail({
    businessId: '42',
    items: [
      { id: 7, seq: 1, materialNo: 'A' },
      { id: 7, seq: 1, materialNo: 'A' },
      { is_draft_item: true, draft_id: 'draft-1', line_no: 3, material_no: 'B' },
      { is_draft_item: true, draft_id: 'draft-1', line_no: 3, material_no: 'B' }
    ]
  })
  const keys = detail.items.map((row) => row.__approvalRowKey)
  assert.equal(new Set(keys).size, keys.length)
  assert.equal(keys[0], 'detail:7')
  assert.equal(keys[1], 'detail:7:duplicate-2')
  assert.equal(keys[2], 'draft:draft-1:3')
  assert.equal(keys[3], 'draft:draft-1:3:duplicate-2')
})

test('设计审批采购明细按 60 条增量分页且不改变原始行顺序', () => {
  const rows = Array.from({ length: 125 }, (_, index) => ({ id: index + 1 }))
  assert.equal(helper.DESIGN_APPROVAL_PURCHASE_PAGE_SIZE, 60)
  assert.equal(helper.paginateDesignApprovalPurchaseRows(rows, 1).length, 60)
  assert.equal(helper.paginateDesignApprovalPurchaseRows(rows, 2).length, 120)
  assert.equal(helper.paginateDesignApprovalPurchaseRows(rows, 3).length, 125)
  assert.equal(helper.paginateDesignApprovalPurchaseRows(rows, 0)[0], rows[0])
  assert.equal(helper.paginateDesignApprovalPurchaseRows(rows, 2)[119], rows[119])
})

test('设计审批深链同时携带 taskId 和 businessId，且不把 taskId 当作业务 ID', () => {
  const context = helper.resolveDesignApprovalPurchaseContext({
    task_id: 9001,
    payload: {
      business_id: 4201,
      business_type: 'design_order',
      node_code: 'DESIGN_MANAGER_APPROVAL',
      node_name: '设计主管审批',
      instance_id: 77
    }
  })
  assert.equal(context.taskId, '9001')
  assert.equal(context.businessId, '4201')
  assert.equal(context.instanceId, '77')
  assert.equal(context.nodeCode, 'DESIGN_MANAGER_APPROVAL')
  assert.equal(context.nodeName, '设计主管审批')
  assert.equal(context.isDesignOrder, true)

  const transferState = helper.resolveDesignApprovalPurchaseContext({
    task_id: 9001,
    business_id: 4201,
    business_type: 'design_order_transfer',
    node_code: 'DESIGN_MANAGER_APPROVAL'
  })
  assert.equal(transferState.isDesignOrder, false)

  const rows = [
    { task_id: 9000, business_id: 4201, node_code: 'DESIGN_MANAGER_APPROVAL' },
    { task_id: 9001, business_id: 4201, node_code: 'MOLD_MANAGER_APPROVAL' }
  ]
  assert.equal(helper.findDesignApprovalRouteRow(rows, { taskId: 9001, businessId: 4201 })?.task_id, 9001)
  const routeRow = helper.buildDesignApprovalRouteRow(context)
  assert.equal(routeRow.taskId, '9001')
  assert.equal(routeRow.businessId, '4201')
  assert.equal(routeRow.requestId, '4201')
})

test('设计主管审批页接入 ERP 权威明细、错误重试、稳定分页和版本提交契约', () => {
  assert.match(managerPage, /getDesignOrderDetail\(/)
  assert.match(managerPage, /normalizeDesignApprovalPurchaseDetail\(/)
  assert.match(managerPage, /normalizeDesignApprovalWidgetPurchaseDetail\(/)
  assert.match(managerPage, /approvalPurchaseDetailLoading/)
  assert.match(managerPage, /approvalPurchaseDetailError/)
  assert.match(managerPage, /loadAuthoritativeApprovalPurchaseDetail/)
  assert.match(managerPage, /if \(approvalPurchaseDetail\.value\) \{[\s\S]*?buildAuthoritativeApprovalMaterialSections\(approvalPurchaseDetail\.value\)/)
  assert.match(managerPage, /function openApprovalMaterial\([\s\S]*?isDesignManagerPurchaseApproval\(source\).*?approvalPurchaseDetailRequired\.value = true/)
  assert.match(managerPage, /retryApprovalDetail/)
  assert.match(managerPage, /DESIGN_APPROVAL_PURCHASE_PAGE_SIZE/)
  assert.match(managerPage, /paginateDesignApprovalPurchaseRows\(/)
  assert.match(managerPage, /designApprovalPurchaseRowKey\(/)
  assert.match(managerPage, /approvalMaterialCanLoadMore/)
  assert.match(managerPage, /class="reject-btn"[^>]*:disabled="[^"]*approvalRejectActionBlocked/)
  assert.match(managerPage, /class="approve-btn"[^>]*:disabled="[^"]*approvalApproveActionBlocked/)

  const submitSection = managerPage.slice(managerPage.indexOf('async function submitApproval'))
  assert.match(submitSection, /approvalVersion/)
  assert.match(submitSection, /approvalPurchaseDetail/)
  assert.match(submitSection, /approvalActionBlocked/)
  assert.match(submitSection, /if \(action === 'approve' && requiresApprovalVersion && !businessVersion\)/)
  assert.doesNotMatch(submitSection, /if \(requiresApprovalVersion && !businessVersion\)/)

  assert.match(managerPage, /authoritativeApprovalDrawingColumn\(/)
  assert.match(managerPage, /category !== 'steel'/)
  assert.match(managerPage, /options\.taskId|options\['taskId'\]|resolveDesignApprovalPurchaseContext\(options\)/)
  assert.match(managerPage, /options\.businessId|options\['businessId'\]|resolveDesignApprovalPurchaseContext\(options\)/)
  assert.match(managerPage, /resolveDesignApprovalPurchaseContext|findDesignApprovalRouteRow/)
  assert.match(managerPage, /columns\.push\(\{ key: 'supplierName', label: '供应商'[\s\S]*?columns\.push\(\{ key: 'modifyReason', label: '修改原因'/)
  assert.doesNotMatch(managerPage, /if \(category !== 'hardware'\) columns\.push\(\{ key: 'modifyReason'/)
})

test('主管审批深链只读、防重、身份和权威刷新契约保持严格', () => {
  const identitySection = managerPage.slice(
    managerPage.indexOf('function approvalIdentity'),
    managerPage.indexOf('function sameApprovalIdentity')
  )
  assert.doesNotMatch(identitySection, /numericText\(source\.id\)|numericText\(payload\.id\)/)
  assert.match(identitySection, /source\.designOrderId/)

  assert.match(managerPage, /const approvalActionBlocked = computed\(\(\) => Boolean\([\s\S]*?approvalActionLoading\.value/)
  assert.match(managerPage, /const approvalApproveActionBlocked = computed\(\(\) => Boolean\([\s\S]*?approvalBusinessVersionMissing\.value/)
  assert.match(managerPage, /const approvalRejectActionBlocked = computed\(\(\) => approvalActionBlocked\.value/)
  assert.match(managerPage, /<view v-if="!approvalReadOnly && !approvalDetailLoading" class="approval-actions">/)
  assert.match(managerPage, /approvalExpectedDateRequired && !approvalReadOnly/)
  assert.match(managerPage, /async function submitApproval\(action\) \{[\s\S]*?if \(approvalReadOnly\.value\)/)
  assert.match(managerPage, /openApprovalDetail\(target, \{[\s\S]*?readOnly: firstText\(options\.mode\)\.toLowerCase\(\) === 'view'/)
  assert.match(managerPage, /openApprovalDetail\(activeApprovalSelected\.value \|\| activeApprovalDetail\.value, \{ readOnly: approvalReadOnly\.value \}\)/)
  assert.match(managerPage, /function approvalItemEditable\(row = \{\}\) \{[\s\S]*?!approvalReadOnly\.value/)
  assert.match(managerPage, /function canOperateIdleDecision\(row = \{\}\) \{[\s\S]*?if \(approvalReadOnly\.value\) return false/)

  const refreshSection = managerPage.slice(
    managerPage.indexOf('async function refreshActiveApprovalDetail'),
    managerPage.indexOf('async function refreshIdleDecisionContext')
  )
  assert.match(refreshSection, /if \(!row\) throw new Error\('未找到当前审批任务，无法刷新审批详情'\)/)
  assert.match(refreshSection, /if \(!id\) throw new Error\(`缺少\$\{managerLabel\.value\}会话，审批详情刷新失败`\)/)
  assert.match(refreshSection, /if \(currentHasMaterial && !nextHasMaterial\)[\s\S]*?if \(approvalPurchaseDetailRequired\.value\) await loadAuthoritativeApprovalPurchaseDetail\(\)/)
  assert.doesNotMatch(refreshSection, /currentHasMaterial && !nextHasMaterial[\s\S]*?return/)
  assert.match(managerPage, /isDesignApprovalVersionRequired\(managerRoleKey\.value, values, resolvedRow, detail\)/)
  assert.match(managerPage, /const requiresApprovalVersion = managerRoleKey\.value === 'design_manager'/)
})

test('审批版本只约束设计主管设计订单，模具总经理沿用无版本后台契约', () => {
  assert.equal(helper.isDesignApprovalVersionRequired('design_manager', {
    businessType: 'design_order',
    nodeCode: 'DESIGN_MANAGER_APPROVAL'
  }), true)
  assert.equal(helper.isDesignApprovalVersionRequired('mold_manager', {
    businessType: 'design_order',
    nodeCode: 'MOLD_MANAGER_APPROVAL'
  }), false)
  assert.equal(helper.isDesignApprovalVersionRequired('design_manager', {
    businessType: 'design_order_transfer',
    nodeCode: 'DESIGN_MANAGER_APPROVAL'
  }), false)
})

test('审批详情刷新覆盖最新标量状态但不因状态响应丢失已有明细', () => {
  const current = {
    approvalVersion: 'v1',
    status: 'pending',
    items: [{ id: 1, status: 'pending' }]
  }
  const refreshed = helper.mergeRefreshedDesignApprovalDetail(current, {
    approvalVersion: 'v2',
    status: 'approved'
  })
  assert.equal(refreshed.approvalVersion, 'v2')
  assert.equal(refreshed.status, 'approved')
  assert.deepEqual(refreshed.items, current.items)

  const explicitlyEmpty = helper.mergeRefreshedDesignApprovalDetail(current, { items: [] })
  assert.deepEqual(explicitlyEmpty.items, [])
})

test('模具总经理从独立工作流状态读取受控明细且图纸状态不混淆', () => {
  const loaderSection = managerPage.slice(
    managerPage.indexOf('async function loadAuthoritativeApprovalPurchaseDetail'),
    managerPage.indexOf('function retryApprovalDetail')
  )
  const stateDetailSection = managerPage.slice(
    managerPage.indexOf('function approvalStateFromState'),
    managerPage.indexOf('function approvalRowsFromSection')
  )
  assert.match(loaderSection, /usesWorkflowEmbeddedDetail = managerRoleKey\.value === 'mold_manager'/)
  assert.match(loaderSection, /usesWorkflowEmbeddedDetail[\s\S]*?\? \{ code: API_CODE_SUCCESS, data: source \}[\s\S]*?: await designManagerAiConversationApi\.getDesignOrderDetail\(businessId\)/)
  assert.match(stateDetailSection, /const primaryStateKey = activeApprovalStateKey\(\)/)
  assert.match(stateDetailSection, /'mold_manager_approval'/)
  assert.match(stateDetailSection, /'design_order_transfer'/)
  assert.match(stateDetailSection, /procurement_approval/)
  assert.match(loaderSection, /approvalWidgetMaterialFallbackTrusted\.value/)
  assert.match(managerPage, /const responseMatches = Boolean\(detailMatches \|\| stateSelectedMatches \|\| taskId\)/)
  assert.match(managerPage, /function approvalDrawingIsNoDrawing[\s\S]*?'no_drawing'[\s\S]*?function approvalDrawingIsUnavailable/)
  assert.match(managerPage, /if \(approvalDrawingIsNoDrawing\(row\)\) return '无图'[\s\S]*?if \(approvalDrawingIsUnavailable\(row\)\) return '图纸不可用'/)
  assert.match(managerPage, /row\.__approvalRowKey[\s\S]*?approvalPurchaseDetail\.value \|\| activeApprovalDetail\.value/)
})
