import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8')
}

const authoritySource = read('pages/design/utils/designUploadAuthority.js')
const authorityModule = await import(`data:text/javascript;base64,${Buffer.from(authoritySource).toString('base64')}`)
const orderTypeSource = read('pages/design/utils/designImportOrderType.js')
const orderTypeModule = await import(`data:text/javascript;base64,${Buffer.from(orderTypeSource).toString('base64')}`)
const approvalPages = [
  read('pages/design/aiConversation/index.vue'),
  read('pages/design/managerAiConversation/index.vue'),
  read('pages/design/moldManagerAiConversation/index.vue'),
]

test('design upload authority unwraps camelCase and snake_case response contracts', () => {
  assert.deepEqual(
    authorityModule.extractDesignUploadAuthority({
      data: {
        import_result: {
          project_id: '18',
          project_no: 'M250238',
          mold_id: 27,
          mold_no: 'M250238-P4'
        }
      }
    }),
    {
      projectId: 18,
      projectNo: 'M250238',
      moldId: 27,
      moldNo: 'M250238-P4'
    }
  )

  assert.deepEqual(
    authorityModule.extractDesignUploadAuthority({
      result: {
        authority: {
          projectId: 19,
          projectNo: 'M250239',
          moldId: 28,
          moldNo: 'M250239-P1'
        }
      }
    }),
    {
      projectId: 19,
      projectNo: 'M250239',
      moldId: 28,
      moldNo: 'M250239-P1'
    }
  )

  assert.deepEqual(
    authorityModule.extractDesignUploadAuthority({
      data: {
        parseResult: {
          project_id: 20,
          project_no: 'M250240',
          mold_id: '29',
          mold_no: 'M250240-P3'
        }
      }
    }),
    {
      projectId: 20,
      projectNo: 'M250240',
      moldId: 29,
      moldNo: 'M250240-P3'
    }
  )
})

test('design upload authority never treats a user mold number as an authoritative binding', () => {
  const target = { moldCode: 'USER-MOLD' }
  assert.deepEqual(authorityModule.applyDesignUploadAuthority(target, {
    data: { moldNo: 'PARSED-MOLD' }
  }), {})
  assert.equal(target.moldCode, 'USER-MOLD')
  assert.deepEqual(authorityModule.extractDesignUploadAuthority({
    data: { projectId: 3, projectNo: 'M260001' }
  }), {})
  assert.deepEqual(authorityModule.extractDesignUploadAuthority({
    data: { moldId: 4, moldNo: 'M260001-P2' }
  }), {})
  assert.deepEqual(authorityModule.extractDesignUploadAuthority({
    data: { projectId: 3, projectNo: 'M260001', moldId: 4 }
  }), {})

  authorityModule.applyDesignUploadAuthority(target, {
    data: {
      projectId: 3,
      projectNo: 'M260001',
      moldId: 4,
      moldNo: 'M260001-P2'
    }
  })
  assert.equal(target.moldCode, 'M260001-P2')
  assert.equal(target.projectId, 3)
  assert.equal(target.moldId, 4)
})

test('design upload authority prefers a complete nested authority over partial outer IDs', () => {
  assert.deepEqual(authorityModule.extractDesignUploadAuthority({
    data: {
      projectId: 999,
      moldId: 999,
      authority: {
        projectId: 31,
        projectNo: 'M260031',
        moldId: 41,
        moldNo: 'M260031-P1'
      }
    }
  }), {
    projectId: 31,
    projectNo: 'M260031',
    moldId: 41,
    moldNo: 'M260031-P1'
  })
})

test('parsed design order types constrain UI choices and remain the effective ERP type', () => {
  const parsedRepair = { design_order_type: 'repair_other' }
  assert.equal(orderTypeModule.effectiveDesignImportOrderType(parsedRepair, 'new_model'), 'repair_other')
  assert.equal(orderTypeModule.designApprovalTypeConflictsWithParsed(parsedRepair, 'new_model'), true)
  assert.equal(orderTypeModule.designApprovalTypeConflictsWithParsed(parsedRepair, 'repair_other'), false)
  assert.equal(orderTypeModule.designApprovalSelectionType(parsedRepair), 'repair_other')

  const parsedNew = { designOrderType: 'new_model' }
  assert.equal(orderTypeModule.effectiveDesignImportOrderType(parsedNew, 'repair_other'), 'new_model')
  assert.equal(orderTypeModule.designApprovalTypeConflictsWithParsed(parsedNew, 'repair_other'), true)
  assert.equal(orderTypeModule.designApprovalSelectionType(parsedNew), 'new_model')

  const parsedSubtype = { designOrderType: 'repair_other', designOrderSubType: 'repair_model' }
  assert.equal(orderTypeModule.designApprovalTypeConflictsWithParsed(parsedSubtype, 'repair_other'), false)
  assert.equal(orderTypeModule.designApprovalSelectionType(parsedSubtype), 'repair_other')
  assert.equal(orderTypeModule.effectiveDesignImportOrderType({}, 'repair_other'), 'repair_other')
  assert.equal(orderTypeModule.designApprovalTypeConflictsWithParsed({}, 'new_model'), false)
})

test('mobile approval configuration shows the upload-authoritative type like the Web drawer', () => {
  // 网页端 DesignApprovalLaunchDrawer 不再提供新模/改模切换，只展示上传结果的业务类型
  assert.equal(orderTypeModule.DESIGN_APPROVAL_TYPE_OPTIONS, undefined)
  assert.equal(orderTypeModule.designApprovalBusinessLabel('new_model'), '新模')
  assert.equal(orderTypeModule.designApprovalBusinessLabel('repair_other'), '修模改模')
  assert.equal(orderTypeModule.designApprovalBusinessLabel('new_model', true), '备料清单')
  for (const page of approvalPages) {
    assert.match(page, /return designApprovalSelectionType\(values\)/)
    assert.doesNotMatch(page, /designApprovalTypeOptions|changeDesignApprovalType|designImportApprovalTypeDisabled/)
    assert.doesNotMatch(page, /design-import-type-group|approval-type-group/)
    assert.match(page, /\{\{ designApprovalBusinessLabel\(activeDesignApprovalType\) \}\}|designApprovalBusinessLabel\(activeDesignApprovalType\.value/)
  }
})

test('mobile design upload exposes change-submit and preserves parsed order types', () => {
  const rootApi = read('api/design/upload.js')
  const packageApi = read('pages/design/api/design/upload.js')
  const directPage = read('pages/design/upload/index.vue')

  for (const source of [rootApi, packageApi]) {
    assert.match(source, /async changeSubmit\(data = \{\}\)/)
    assert.match(source, /\/design\/upload\/change-submit/)
  }
  assert.match(directPage, /currentCard\.importMode === 'change_submit'/)
  assert.match(directPage, /applyDesignUploadAuthority\(currentCard, response\)/)
  assert.match(directPage, /:disabled="Boolean\(currentCard\.moldNo\)"/)
  assert.match(directPage, /function designUploadMoldCode\(card = currentCard\)[\s\S]*?card\?\.moldNo[\s\S]*?card\?\.moldCode/)
  assert.match(directPage, /function validatePayloadFromCard[\s\S]*?moldCode: (?:isStockPrepareSheetType\(card\.sheetType \|\| sheetType\.value\) \? '' : )?designUploadMoldCode\(card\)/)
  assert.equal((directPage.match(/moldCode: designUploadMoldCode\(currentCard\)/g) || []).length, 1)
  assert.match(directPage, /moldCode: isStockPrepare \? '' : designUploadMoldCode\(currentCard\)/)
  assert.match(directPage, /v-if="isChangeSubmit"[\s\S]*?v-model="currentCard\.changeReason"/)
  assert.match(directPage, /isChangeSubmit\.value[\s\S]*?trimText\(currentCard\.changeType\) && trimText\(currentCard\.changeReason\)[\s\S]*?: trimText\(currentCard\.expectedDate\)/)
  assert.match(directPage, /if \(isChangeSubmit\.value && !trimText\(currentCard\.changeType\)\)/)
  assert.match(directPage, /designUploadApi\.changeSubmit\(\{[\s\S]*?changeType: currentCard\.changeType,[\s\S]*?changeSubType: currentCard\.changeSubType \|\| '',[\s\S]*?reason: currentCard\.changeReason/)

  for (const relativePath of [
    'pages/design/aiConversation/index.vue',
    'pages/design/managerAiConversation/index.vue'
  ]) {
    const page = read(relativePath)
    assert.match(page, /const designOrderType = (?:stockPrepare\s*\?\s*'repair_other'\s*:\s*)?parsedDesignOrderType \|\| designApprovalErpType\(activeDesignApprovalType\.value\) \|\| resolveDesignImportOrderType\(interaction\)/)
    assert.match(page, /hasParsedDesignOrderSubType[\s\S]*?firstText\(values\.designOrderSubType, values\.design_order_sub_type\)/)
    assert.match(page, /designImportIsChangeSubmit\(interaction\)/)
    assert.match(page, /designUploadApi\.changeSubmit\(changePayload\)/)
    assert.match(page, /applyDesignImportAuthority\(interaction, res\)/)
    assert.match(page, /const configKey = (?:effectiveDesignImportErpType\(interaction\)|designImportApprovalConfigKey\(interaction\))/)
    assert.match(page, /processCode:\s*(?:stockPrepare\s*\?\s*resolveDesignApprovalProcessCode\(designOrderType,\s*'stock_prepare'\)\s*:\s*)?firstText\(values\.processCode, values\.process_code, resolveDesignApprovalProcessCode\(designOrderType(?:, designImportSheetType\(interaction\))?\)\)/)
    assert.match(page, /if \(!changeSubmit[\s\S]*?effectiveDesignImportErpType\(interaction\) === 'repair_other'/)
  }
})
