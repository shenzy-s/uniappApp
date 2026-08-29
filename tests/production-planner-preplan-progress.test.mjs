import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('planner preplan progress falls back to the durable ERP task endpoint', () => {
  const method = api.slice(api.indexOf('async getCostSheetPreplanTask'), api.indexOf('async previewCostSheetOutsourceSuggestions'))
  assert.match(method, /sessionRouteError/)
  assert.match(method, /http\.get\(`\/production\/preplanOrder\/cost-sheet\/auto-preplan\/task\//)
  assert.match(method, /return success\(data\)/)
})

test('planner preplan progress keeps polling until completion and cancels on page unload', () => {
  const method = page.slice(page.indexOf('async function finishCostSheetUpload'), page.indexOf('async function finishMoldZipUpload'))
  assert.match(method, /const pollToken = \+\+costSheetPreplanPollToken/)
  assert.match(method, /for \(let attempt = 0; pollToken === costSheetPreplanPollToken; attempt \+= 1\)/)
  assert.doesNotMatch(method, /attempt < 45/)
  assert.match(page, /costSheetPreplanPollToken \+= 1/)
})
