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
    /const approvalVersionRequired = computed\(\(\) => \{[\s\S]*approvalRequiresVersion\(approvalDetail\.value\)[\s\S]*approvalRequiresVersion\(row\)[\s\S]*purchase_manual_dispatch_approval[\s\S]*\}\)/,
    'page should explicitly scope the approvalVersion guard to manual dispatch approvals'
  )
  assert.match(
    pageSource,
    /\(approvalVersionRequired\.value && !approvalVersion\.value\)/,
    'action disabled state should use the scoped version guard'
  )
  assert.doesNotMatch(
    pageSource,
    /detailStale\.value \|\| !approvalVersion\.value \|\| !canOpenApproval/,
    'ordinary ERP workflow approvals should not be disabled only because version is absent'
  )
})

test('purchase manager reads the reviewed version from every supported ERP detail shape', async () => {
  const adapterSource = readFileSync(
    new URL('../api/purchase/managerAiConversationAdapter.js', import.meta.url),
    'utf8'
  )
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(adapterSource).toString('base64')}`)

  assert.match(pageSource, /approvalReviewedVersion\([\s\S]*approvalDetail\.value,[\s\S]*approvalInteraction\.value,[\s\S]*selectedApproval\.value[\s\S]*\)/)
  assert.equal(adapter.approvalReviewedVersion({ approvalVersion: '7' }), '7')
  assert.equal(adapter.approvalReviewedVersion({ task: { approval_version: 8 } }), '8')
  assert.equal(adapter.approvalReviewedVersion({ statusVersion: 9 }), '9')
  assert.equal(adapter.approvalReviewedVersion({}, { values: { approvalVersion: '10' } }), '10')
  assert.equal(adapter.approvalReviewedVersion({}, {}, { version: '11' }), '11')
  assert.equal(adapter.approvalReviewedVersion({ approvalVersion: '12' }, {}, { version: 'stale' }), '12')
})
