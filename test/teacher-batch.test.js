import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { inspectBatch, writeNewWork } from '../src/teacher/batch.js'

const event = { eventId: 'TW001', studentIdPrefix: 'TW' }
const sample = await readFile(new URL('../public/works/TW001/TW001-A018.webp', import.meta.url))
const story = {
  eventId: 'TW001', id: 'TW1210', projectKey: 'TW1210', classCode: '12', seat: '10',
  schemaVersion: 1, name: '測試角色', lines: { greeting: '你好', story: '一段故事', ending: '再見' },
  privateNote: '不輸出額外欄位',
}
const image = new File([sample], 'TW1210 - 測試名稱.webp')
const json = new File([JSON.stringify(story)], 'TW1210 (1).json')
const decode = async () => ({ width: 1800, height: 600, close() {} })

test('配對 Drive 改名的同 ID 檔案，輸出只含播放器欄位', async () => {
  const { rows, ignored } = await inspectBatch([image, json, new File([], 'TW1210.jpg')], event, decode)
  assert.equal(rows.length, 1)
  assert.deepEqual(ignored, [])
  assert.deepEqual(rows[0].issues, [])
  assert.equal(rows[0].story.privateNote, undefined)
})

test('辨識缺檔、同名版本、錯配及錯誤 WebP', async () => {
  assert.match((await inspectBatch([image], event, decode)).rows[0].issues[0], /缺少 JSON/)
  assert.match((await inspectBatch([image, image, json], event, decode)).rows[0].issues[0], /多份 WebP/)
  const invalid = new File([JSON.stringify({ ...story, seat: '11' })], 'TW1210.json')
  const fakeImage = new File(['invalid'], 'TW1210.webp')
  assert.equal((await inspectBatch([fakeImage, invalid], event, decode)).rows[0].issues.length, 2)
})

test('寫入標準檔名，第二次匯入不覆蓋既有作品', async () => {
  const files = new Map()
  const directory = {
    entries: () => files.entries(),
    getFileHandle: async (name) => ({
      createWritable: async () => ({ write: async (data) => files.set(name, data), close: async () => {} }),
    }),
  }
  const { rows: [row] } = await inspectBatch([image, json], event, decode)
  assert.equal(await writeNewWork(directory, row), '')
  assert.deepEqual([...files.keys()], ['TW1210.webp', 'TW1210.json'])
  assert.match(await writeNewWork(directory, row), /已有同名/)
})
