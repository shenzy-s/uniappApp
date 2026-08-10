import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('production AI batch outsource renders operation rows with face and process in one leaf', () => {
  assert.match(page, /function outsourceBatchOperationTitle\(row = \{\}\)/)
  assert.match(page, /\[face, operation\]\.filter\(Boolean\)\.join\(' \/ '\)/)
  assert.match(page, /operationName: operationTitle \|\| first\.operationName \|\| ''/)
  assert.match(page, /type: 'operation'[\s\S]*?row: group\.row \|\| normalizeList\(group\.rows\)\[0\] \|\| null,[\s\S]*?children: \[\]/)
  assert.doesNotMatch(page, /type: 'face'[\s\S]*?title: row\.faceDetail/)
})

test('production AI batch outsource prefers backend tree over flattened rows', () => {
  assert.match(page, /const serverTree = normalizeList\(outsourceBatchTree\.value\)/)
  assert.match(page, /const sourceTree = serverTree\.length \? buildOutsourceBatchHierarchyTree\(serverTree\) : buildBatchOutsourceTree\(outsourceBatchGroups\.value\)/)
})

test('production AI batch outsource does not treat face as selectable operation target', () => {
  assert.match(page, /if \(outsourceBatchScope\.value === 'operation'\) return \['part', 'operation'\]\.includes\(type\)/)
  assert.doesNotMatch(page, /return \['part', 'operation', 'face'\]\.includes\(type\)/)
  assert.match(page, /工序已选/)
  assert.doesNotMatch(page, /工序\/面别/)
})

test('production AI batch outsource collapses all detail nodes by default', () => {
  assert.match(page, /function collectOutsourceBatchExpandableKeys\(nodes = \[\]\)/)
  assert.match(page, /function collapseAllOutsourceBatchNodes\(\) \{[\s\S]*?outsourceBatchCollapsedKeys\.value = collectOutsourceBatchExpandableKeys\(outsourceBatchTreeData\.value\)[\s\S]*?\}/)
  assert.match(page, /outsourceBatchRows\.value = rows\s+collapseAllOutsourceBatchNodes\(\)/)
  assert.match(page, /function changeOutsourceBatchProject\(event\) \{[\s\S]*?outsourceBatchCheckedKeys\.value = \[\]\s+collapseAllOutsourceBatchNodes\(\)/)
  assert.match(page, /function changeOutsourceBatchMold\(event\) \{[\s\S]*?outsourceBatchCheckedKeys\.value = \[\]\s+collapseAllOutsourceBatchNodes\(\)/)
  assert.match(page, /function changeOutsourceBatchOrder\(event\) \{[\s\S]*?outsourceBatchCheckedKeys\.value = \[\]\s+collapseAllOutsourceBatchNodes\(\)/)
})

test('production AI batch outsource part selection selects child operations', () => {
  assert.match(page, /function hasOutsourceBatchOperationDescendant\(node = \{\}\)/)
  assert.match(page, /const bulkSelectablePart = outsourceBatchScope\.value === 'operation' && nodeType === 'part' && hasOutsourceBatchOperationDescendant\(\{ children \}\)/)
  assert.match(page, /selectable: \(Boolean\(node\.selectable\) \|\| bulkSelectablePart\) && isOutsourceBatchNodeTypeSelectable\(nodeType\)/)
  assert.match(page, /function canToggleOutsourceBatchRow\(row = \{\}\) \{\s+if \(outsourceBatchScope\.value === 'operation' && row\.type === 'part'\) \{\s+return collectOutsourceBatchOperationLeafKeys\(row\.children\)\.length > 0\s+\}/)
  assert.match(page, /if \(outsourceBatchScope\.value === 'operation' && row\.type === 'part'\) \{\s+return collectOutsourceBatchOperationLeafKeys\(row\.children\)\s+\}/)
  assert.match(page, /const shouldClearChildTargetKeys = row\.type === 'operation' \|\| \(row\.type === 'part' && outsourceBatchScope\.value !== 'operation'\)/)
  assert.match(page, /if \(shouldClearChildTargetKeys && !allChecked\)/)
  assert.match(page, /function collectOutsourceBatchOperationLeafKeys\(nodes = \[\]\)/)
  assert.match(page, /node\.type === 'operation' && isOutsourceBatchSelectableTarget\(node\)/)
  assert.match(page, /const outsourceBatchLeafKeySet = computed\(\(\) => new Set\(outsourceBatchLeafKeys\.value\)\)/)
  assert.match(page, /outsourceBatchScope\.value !== 'operation' && node\.type === 'part'/)
})

test('production AI batch outsource hides face layer in operation scope', () => {
  assert.match(page, /if \(outsourceBatchScope\.value === 'operation' && nodeType === 'face'\) return \[\]/)
  assert.match(page, /const visibleChildren = outsourceBatchScope\.value === 'operation' && nodeType === 'operation' \? \[\] : children/)
  assert.match(page, /children: visibleChildren/)
})
