import test from 'node:test'
import assert from 'node:assert/strict'
import { buildProjectIdentity, buildPlayUrl, parseProjectParams, validateStory } from '../src/utils/project.js'

const event = { eventId: 'TW001', publicBaseUrl: 'https://example.github.io/repo/', classes: [
  { code: 'A', seats: ['018'] }, { code: 'B', seats: ['018'] },
] }

test('同座號在不同班級產生不同作品 ID', () => {
  assert.equal(buildProjectIdentity(event, 'A', 18).projectKey, 'TW001-A018')
  assert.equal(buildProjectIdentity(event, 'B', 18).projectKey, 'TW001-B018')
})

test('拒絕未設定班級、座號與路徑字元', () => {
  assert.equal(buildProjectIdentity(event, 'A', 19), null)
  assert.equal(parseProjectParams(event, '?event=TW001&id=../secret'), null)
})

test('播放網址正確編碼 event 與 id', () => {
  assert.equal(buildPlayUrl(event, buildProjectIdentity(event, 'A', 18)), 'https://example.github.io/repo/play.html?event=TW001&id=A018')
})

test('故事 JSON 必須與網址 ID 完全一致且限制長度', () => {
  const identity = buildProjectIdentity(event, 'A', 18)
  const valid = { schemaVersion: 1, ...identity, name: '豆漿仔', lines: { greeting: '嗨！', story: '早餐店是我的日常。', ending: 'See you!' }, speechLang: { ending: 'en-US' } }
  assert.equal(validateStory(valid, identity).speechLang.ending, 'en-US')
  assert.equal(validateStory({ ...valid, id: 'B018' }, identity), null)
  assert.equal(validateStory({ ...valid, lines: { ...valid.lines, greeting: 'x'.repeat(51) } }, identity), null)
})
