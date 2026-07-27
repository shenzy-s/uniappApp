import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pageSource = readFileSync(
  new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url),
  'utf8'
)

test('purchase manager approval version is required only for manual dispatch', () => {
  assert.match(
    pageSource,
    /const approvalRequiresVersion = computed\(\(\) => \{[\s\S]*purchase_manual_dispatch[\s\S]*purchase_manual_dispatch_approval[\s\S]*\}\)/,
    'page should explicitly scope the approvalVersion guard to manual dispatch approvals'
  )
  assert.match(
    pageSource,
    /\(approvalRequiresVersion\.value && !approvalVersion\.value\)/,
    'action disabled state should use the scoped version guard'
  )
  assert.doesNotMatch(
    pageSource,
    /detailStale\.value \|\| !approvalVersion\.value \|\| !canOpenApproval/,
    'ordinary ERP workflow approvals should not be disabled only because version is absent'
  )
})
