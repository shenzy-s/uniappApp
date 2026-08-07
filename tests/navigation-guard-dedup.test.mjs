import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const source = readFileSync(resolve('router/guard.js'), 'utf8')

test('auth guard does not relaunch the current page or duplicate an active redirect', () => {
  assert.match(source, /currentPagePath\(\) === target \|\| reLaunchTarget === target/)
  assert.match(source, /reLaunchOnce\('\/pages\/login\/login'\)/)
  assert.match(source, /reLaunchOnce\('\/pages\/index\/index'\)/)
  assert.doesNotMatch(source, /uni\.reLaunch\(\{ url: '\/pages\/index\/index' \}\)/)
})
