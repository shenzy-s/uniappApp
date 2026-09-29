import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// 对齐网页端 agent/frontend sessionConversationModel.ts 的 DESIGN_UPLOAD_BUSINESS_TYPES：
// 业务类型文案为「新模 / 修模改模」，选择备料时只保留已锁定的「修模改模」
const pages = {
  设计员: readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8'),
  设计主管: readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
}

function businessToggles(source) {
  return [...source.matchAll(/<view class="business-toggle[^"]*">([\s\S]*?)<\/view>/g)].map((match) => match[1])
}

const moldManagerSource = readFileSync(new URL('../pages/design/moldManagerAiConversation/index.vue', import.meta.url), 'utf8')

test('模具主管工作台业务类型文案与网页端一致', () => {
  const toggles = businessToggles(moldManagerSource)
  assert.equal(toggles.length, 2, '新对话首页和会话输入框各一处')
  for (const toggle of toggles) assert.match(toggle, />修模改模<\/button>/)
  assert.doesNotMatch(moldManagerSource, /修图改图/)
  assert.match(moldManagerSource, /const businessTypeLabel = computed\(\(\) => \{\s*const map = \{ new_model: '新模', repair_other: '修模改模'/)
})

for (const [role, source] of Object.entries(pages)) {
  test(`${role}工作台业务类型文案与网页端一致`, () => {
    const toggles = businessToggles(source)
    assert.ok(toggles.length > 0, '应存在业务类型切换')
    for (const toggle of toggles) {
      assert.match(toggle, />修模改模<\/button>/)
      assert.doesNotMatch(toggle, /修图改图/)
    }
    assert.match(source, /const businessTypeLabel = computed\(\(\) => \{\s*const map = \{ new_model: '新模', repair_other: '修模改模'/)
  })

  test(`${role}工作台选择备料时隐藏新模，只保留禁用的修模改模`, () => {
    for (const toggle of businessToggles(source)) {
      assert.match(toggle, /<button v-if="!isStockPrepareSheetType\(designSheetType\)"[^>]*changeDesignBusinessType\('new_model'\)[^>]*>新模<\/button>/)
      assert.match(toggle, /<button[^>]*:disabled="isStockPrepareSheetType\(designSheetType\)"[^>]*changeDesignBusinessType\('repair_other'\)[^>]*>修模改模<\/button>/)
    }
    assert.match(source, /function changeDesignSheetType\(value\) \{[\s\S]*?if \(isStockPrepareSheetType\(value\)\) designBusinessType\.value = 'repair_other'/)
    assert.match(source, /\.business-toggle button\[disabled\] \{ opacity:\.55; \}/)
  })
}
