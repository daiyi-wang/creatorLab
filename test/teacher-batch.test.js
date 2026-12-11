import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectBatch } from '../src/teacher/batch.js'
import { writeLocalWork } from '../src/teacher/local-publish.js'
import { mkdir, mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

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

test('寫入實體檔案，第二次匯入不覆蓋既有作品', async () => {
  const root = await mkdtemp(join(tmpdir(), 'petal-test-'))
  const target = join(root, 'public', 'works', 'TW001')
  await mkdir(target, { recursive: true })
  const imagePath = join(target, 'TW1210.webp')
  const storyPath = join(target, 'TW1210.json')
  try {
    const payload = { id: story.id, story, image: sample.toString('base64') }
    assert.equal((await writeLocalWork(root, event, payload))[0], 201)
    const firstStory = await readFile(storyPath)
    assert.equal((await writeLocalWork(root, event, { ...payload, story: { ...story, name: '禁止覆蓋' } }))[0], 409)
    assert.deepEqual(await readFile(storyPath), firstStory)
    assert.deepEqual(await readFile(imagePath), sample)
  } finally {
    await Promise.allSettled([unlink(imagePath), unlink(storyPath)])
    for (const directory of [target, join(root, 'public', 'works'), join(root, 'public'), root]) await rmdir(directory)
  }
})
