import test from 'node:test'
import assert from 'node:assert/strict'
import { buildProjectIdentity, buildPlayUrl, buildStudentIdentity, parseProjectParams, validateStory } from '../src/utils/project.js'
import { clearWhiteBorder } from '../src/utils/spriteBackground.js'

test('學生編號接受數字並固定座號長度，正式掃碼保留原編號', () => {
  const config = { eventId: 'TW001', studentIdPrefix: 'TW' }
  const student = buildStudentIdentity(config, '1', '2', '10')
  assert.equal(student.projectKey, 'TW1210')
  assert.deepEqual(parseProjectParams(config, '?event=TW001&id=TW1210'), student)
  assert.equal(buildStudentIdentity(config, '1', '12', '3').projectKey, 'TW11203')
  assert.equal(buildStudentIdentity(config, '1', 'A', '10'), null)
  assert.equal(buildStudentIdentity(config, '1', '2', '00'), null)
})

test('去背只清除相連的白色邊界，保留角色內部白色', () => {
  const data = new Uint8ClampedArray(5 * 5 * 4).fill(255)
  for (const pixel of [6, 7, 8, 11, 13, 16, 17, 18]) data.fill(0, pixel * 4, pixel * 4 + 3)
  clearWhiteBorder({ data, width: 5, height: 5 })
  assert.equal(data[3], 0)
  assert.equal(data[12 * 4 + 3], 255)
  assert.equal(data[7 * 4 + 3], 255)
})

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
