import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')

const base = 'http://127.0.0.1:4186'
const directory = 'public/works/TW001'
const key = 'TW1907'
const path = (id, extension) => join(directory, `${id}.${extension}`)
const fixture = await readFile(path('TW001-A018', 'webp'))
const protectedWebp = await readFile(path('TW1205', 'webp'))
const protectedJson = await readFile(path('TW1205', 'json'))
const story = {
  schemaVersion: 1, eventId: 'TW001', id: key, projectKey: key, classCode: '19', seat: '07',
  name: '本機驗證', lines: { greeting: '你好', story: '測試故事', ending: '再見' },
}
for (const ext of ['webp', 'json']) {
  await assert.rejects(readFile(path(key, ext)), { code: 'ENOENT' })
}

const browser = await chromium.launch({ headless: true, channel: 'chrome' })
let wrote = false
try {
  const page = await browser.newPage()
  await page.goto(`${base}/teacher.html`, { waitUntil: 'networkidle' })
  await page.getByRole('option', { name: /TW001/ }).waitFor({ state: 'attached' })
  const files = page.getByLabel('選擇收件檔案')
  const button = page.getByRole('button', { name: /整理 .*件作品到專案/ })
  await files.setInputFiles({ name: `${key}.webp`, mimeType: 'image/webp', buffer: fixture })
  await page.getByText('缺少 JSON').waitFor()
  await files.setInputFiles({ name: `${key}.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(story)) })
  await page.getByRole('checkbox', { name: '已核對內容與公開同意' }).waitFor()
  assert.equal(await button.isEnabled(), false)
  await page.getByRole('checkbox', { name: '已核對內容與公開同意' }).check()
  const completed = page.waitForResponse(response => response.url().endsWith('/__petal/prepare-work'))
  await button.click()
  const writeResponse = await completed
  wrote = writeResponse.status() === 201
  assert.equal(writeResponse.status(), 201)
  await page.getByText(/已整理 1／1 件/).waitFor()
  assert.deepEqual(await readFile(path(key, 'webp')), fixture)
  assert.equal(JSON.parse(await readFile(path(key, 'json'), 'utf8')).id, key)
  await page.reload({ waitUntil: 'networkidle' })
  await files.setInputFiles([
    { name: 'TW1205.webp', mimeType: 'image/webp', buffer: fixture },
    { name: 'TW1205.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...JSON.parse(protectedJson), name: '禁止覆蓋' })) },
  ])
  await page.getByRole('checkbox', { name: '已核對內容與公開同意' }).check()
  await button.click()
  await page.getByText('已有同名檔案，已保留原有作品').waitFor()
  assert.deepEqual(await readFile(path('TW1205', 'webp')), protectedWebp)
  assert.deepEqual(await readFile(path('TW1205', 'json')), protectedJson)
  const foreign = await page.request.post(`${base}/__petal/prepare-work`, {
    headers: { Origin: 'https://example.com', 'X-PETAL-Teacher': '1' },
    data: {},
  })
  assert.equal(foreign.status(), 403)
  console.log('Teacher browser check passed: real writes, TW1205 unchanged, cross-origin write denied')
} finally {
  await browser.close()
  if (wrote) {
    await unlink(path(key, 'webp'))
    await unlink(path(key, 'json'))
  }
}
