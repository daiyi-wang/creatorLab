import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.addInitScript(() => {
    window.savedFiles = {}
    window.showDirectoryPicker = async () => ({
      name: 'works',
      getDirectoryHandle: async (eventId) => ({
        entries: () => Object.entries(window.savedFiles),
        getFileHandle: async name => ({
          createWritable: async () => ({
            write: async data => { window.savedFiles[`${eventId}/${name}`] = typeof data === 'string' ? data : data.size },
            close: async () => {},
          }),
        }),
      }),
    })
  })
  await page.goto('http://127.0.0.1:4186/teacher.html', { waitUntil: 'networkidle' })
  await page.getByRole('option', { name: /TW001/ }).waitFor({ state: 'attached' })
  const files = page.getByLabel('選擇收件檔案')
  await files.setInputFiles('public/works/TW001/TW001-A018.webp')
  await page.getByText('缺少 JSON').waitFor()
  await files.setInputFiles('public/works/TW001/TW001-A018.json')
  const button = page.getByRole('button', { name: /整理 .*件作品到專案/ })
  await page.getByRole('checkbox', { name: '已核對內容與公開同意' }).waitFor()
  assert.equal(await button.isEnabled(), false)
  await page.getByRole('checkbox', { name: '已核對內容與公開同意' }).check()
  await button.click()
  await page.getByRole('link', { name: /掃碼網址/ }).waitFor()
  assert.match(await page.getByRole('link', { name: /掃碼網址/ }).getAttribute('href'), /event=TW001&id=A018$/)
  const outputs = await page.evaluate(() => window.savedFiles)
  assert.deepEqual(Object.keys(outputs), ['TW001/TW001-A018.webp', 'TW001/TW001-A018.json'])
  assert.equal(JSON.parse(outputs['TW001/TW001-A018.json']).id, 'A018')
  console.log('Teacher browser check passed')
} finally {
  await browser.close()
}
