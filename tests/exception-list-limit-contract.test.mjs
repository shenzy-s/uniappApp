import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')
const normalizeNewlines = (value) => value.replace(/\r\n/g, '\n')
const scriptOf = (source) => source.match(/<script setup>([\s\S]*?)<\/script>/)?.[1] || ''

test('root and exception-package API wrappers expose the same exception contract', () => {
  const rootApi = read('api/quality/exception.js')
  const packageApi = read('pages/exception/api/quality/exception.js')

  assert.equal(normalizeNewlines(rootApi), normalizeNewlines(packageApi))
  assert.match(rootApi, /export const EXCEPTION_LIST_LIMIT = 500/)
  assert.match(rootApi, /async ensureQualityDispatch\(exceptionId\)/)
  assert.match(rootApi, /\/system\/repair\/quality\/from-exception\/\$\{encodeURIComponent\(exceptionId\)\}/)
})

test('mobile exception views honor the backend list cap without pretending to paginate', () => {
  const listPage = read('pages/exception/index.vue')
  const centerPage = read('pages/exception/center/index.vue')

  for (const source of [listPage, centerPage]) {
    assert.match(source, /limit: EXCEPTION_LIST_LIMIT/)
    assert.match(source, /可能还有更早记录/)
    assert.doesNotMatch(scriptOf(source), /\b(?:window|document|localStorage)\b/)
  }

  assert.match(listPage, /接口未返回总数/)
  assert.match(listPage, /list\.length >= EXCEPTION_LIST_LIMIT/)
  assert.match(centerPage, /exceptions\.value\.length >= EXCEPTION_LIST_LIMIT/)
  assert.doesNotMatch(listPage, /exceptionApi\.list\(\{[\s\S]{0,200}page(?:Num|Size)/)
  assert.doesNotMatch(centerPage, /exceptionApi\.centerList\(\{[\s\S]{0,200}page(?:Num|Size)/)
})
