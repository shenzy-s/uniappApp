import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('planner approval groups expose a mold due-date editor for independent and shared boards', () => {
  assert.match(page, /v-for="projectGroup in activeApprovalProjectGroups"[\s\S]*项目号：\{\{ projectGroup\.projectNo \}\}[\s\S]*v-for="moldGroup in projectGroup\.moldGroups"[\s\S]*模具号：\{\{ moldGroup\.moldNo \}\}[\s\S]*v-for="boardGroup in moldGroup\.boardGroups"/)
  assert.match(page, /class="preplan-mold-due-button"[\s\S]*@click\.stop="openPreplanMoldDueEditor\(moldGroup\)"[\s\S]*更改交期/)
  assert.match(page, /<uni-popup ref="preplanMoldDueDialog"[\s\S]*更改模具交期[\s\S]*确认并刷新建议/)
})

test('planner approval only displays shared-board parents while retaining all rows for submission', () => {
  const boardGroups = page.slice(page.indexOf('function costSheetApprovalBoardType'), page.indexOf('function costSheetApprovalRowToggleKey'))
  assert.match(boardGroups, /function costSheetApprovalIsSharedBoardChild\(row = \{\}, relatedRows = \[\]\)/)
  assert.match(boardGroups, /\.filter\(\(row\) => !costSheetApprovalIsSharedBoardChild\(row, relatedRows\)\)/)
  assert.match(page, /const activePreplanRows = computed\(\(\) => normalizeList\(activePreplanSection\.value\?\.rows\)\)/)
  assert.match(page, /const rows = preplanActionableDueRows\(activePreplanRows\.value\)/)
})

test('planner approval only preselects mandatory outsource operations', () => {
  const selection = page.slice(page.indexOf('function costSheetMatchingOutsourceItem'), page.indexOf('function costSheetSelectedOperationKeys'))
  assert.match(selection, /function costSheetMandatoryOutsourceItem\(item = \{\}\)/)
  assert.match(selection, /const mandatorySuggestions = costSheetOutsourceItems\(row\)\.filter\(costSheetMandatoryOutsourceItem\)/)
  assert.match(selection, /costSheetOperationSuggested\(row, operation, mandatorySuggestions\)/)
  assert.doesNotMatch(selection, /\.map\(\(operation, index\) => costSheetOperationSuggested\(row, operation\) \? costSheetOperationKey/)
})

test('planner refreshes the target mold suggestions and keeps the new due date for approval', () => {
  assert.match(page, /async function refreshPreplanMoldDueSuggestions\(\)[\s\S]*previewCostSheetOutsourceSuggestions\([\s\S]*moldDueOverrides/)
  assert.match(page, /preplanDueDateMap\.value = nextDueDateMap[\s\S]*activePreplanSection\.value = \{ \.\.\.activePreplanSection\.value, rows: nextRows \}/)
  assert.match(api, /async previewCostSheetOutsourceSuggestions\(payload = \{\}\)[\s\S]*\/production\/preplanOrder\/cost-sheet\/outsource-suggestions\/preview/)
})
