import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const partApi = readFileSync(new URL('../api/system/part.js', import.meta.url), 'utf8')

test('mobile part outsource sends a valid JSON body to the ERP endpoint', () => {
  assert.match(
    partApi,
    /http\.post\(`\/system\/part\/\$\{encodeURIComponent\(partId \|\| ''\)\}\/launch-part-outsource`, \{\}\)/,
  )
})
