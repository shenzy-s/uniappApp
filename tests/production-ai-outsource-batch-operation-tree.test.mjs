import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('production AI batch outsource keeps due date to whole hour', () => {
  assert.match(page, /计划交期小时/)
  assert.match(page, /outsourceBatchDueHourOptions/)
  assert.match(page, /due_date: `\$\{outsourceBatchDueDate\.value\} \$\{outsourceBatchDueHour\.value\}:00:00`/)
  assert.match(page, /计划交期不能早于当前小时/)
})

test('production AI batch outsource renders operation rows with face and process in one leaf', () => {
  assert.match(page, /function outsourceBatchOperationTitle\(row = \{\}\)/)
  assert.match(page, /function outsourceBatchOperationDisplayTitle\(operationType = '', operationName = ''\)/)
  assert.match(page, /return \[type, name\]\.join\(' \/ '\)/)
  assert.match(page, /operationName: operationTitle \|\| first\.operationName \|\| ''/)
  assert.match(page, /const processType = firstText\(node\.processType, node\.process_type, node\.operationType, node\.operation_type\)/)
  assert.match(page, /const title = type === 'operation'[\s\S]*?outsourceBatchOperationDisplayTitle\(processType, processName\)/)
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

test('production AI batch outsource search applies current filters', () => {
  assert.match(page, /@click="applyOutsourceBatchSearch"/)
  assert.match(page, /if \(outsourceBatchProjectNo\.value\) params\.project_no = outsourceBatchProjectNo\.value/)
  assert.match(page, /if \(outsourceBatchMoldNo\.value\) params\.mold_no = outsourceBatchMoldNo\.value/)
  assert.match(page, /params\.order_no = outsourceBatchOrderNo\.value[\s\S]*?params\.work_order_no = outsourceBatchOrderNo\.value/)
  assert.match(page, /const isFilterLevel = \['project', 'mold', 'order'\]\.includes\(node\.type\)/)
  assert.match(page, /if \(children\.length \|\| !hasFilter \|\| !isFilterLevel\) return \{ \.\.\.node, children \}/)
  assert.match(page, /async function applyOutsourceBatchSearch\(\) \{[\s\S]*?await loadOutsourceBatchCandidates\(\{ keepSelection: false \}\)[\s\S]*?collapseAllOutsourceBatchNodes\(\)/)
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
