import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('planner approval groups expose a mold due-date editor for independent and shared boards', () => {
  assert.match(page, /v-for="boardGroup in activeApprovalBoardGroups"[\s\S]*v-for="group in boardGroup\.moldGroups"/)
  assert.match(page, /class="preplan-mold-due-button"[\s\S]*@click\.stop="openPreplanMoldDueEditor\(group\)"[\s\S]*更改交期/)
  assert.match(page, /<uni-popup ref="preplanMoldDueDialog"[\s\S]*更改模具交期[\s\S]*确认并刷新建议/)
})

test('planner refreshes the target mold suggestions and keeps the new due date for approval', () => {
  assert.match(page, /async function refreshPreplanMoldDueSuggestions\(\)[\s\S]*previewCostSheetOutsourceSuggestions\([\s\S]*moldDueOverrides/)
  assert.match(page, /preplanDueDateMap\.value = nextDueDateMap[\s\S]*activePreplanSection\.value = \{ \.\.\.activePreplanSection\.value, rows: nextRows \}/)
  assert.match(api, /async previewCostSheetOutsourceSuggestions\(payload = \{\}\)[\s\S]*\/production\/preplanOrder\/cost-sheet\/outsource-suggestions\/preview/)
})
