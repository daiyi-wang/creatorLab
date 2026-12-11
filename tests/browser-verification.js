import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

const root = process.env.TEST_URL || 'http://127.0.0.1:4185'
const shots = 'C:/Users/ophel/.codex/visualizations/2026/12/11/01a2642c-9324-7b50-87ad-fee7fc155cff'

;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
  const context = await browser.newContext({ locale: 'zh-TW' })
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto(`${root}/`, { waitUntil: 'networkidle' })
  assert.match(await page.locator('h1').first().innerText(), /台灣日常/)
  await page.getByLabel('年級').selectOption('1')
  await page.getByLabel('班號').fill('2')
  await page.getByLabel('座號').fill('10')
  await page.getByRole('button', { name: '確認並鎖定作品 ID' }).click()
  await page.getByText('先把真實觀察說清楚').waitFor()
  assert.equal(await page.getByText('TW1210', { exact: true }).count() > 0, true)

  await page.getByRole('button', { name: /裁切圖集/ }).click()
  await page.getByRole('button', { name: '使用示範圖集' }).click()
  await page.locator('.pose-editor canvas').first().waitFor()
  await page.getByRole('button', { name: /確認裁切/ }).click()
  await page.getByRole('button', { name: /設計明信片/ }).click()
  const postcard = page.locator('.postcard-preview canvas')
  await postcard.waitFor()
  assert.equal(await postcard.getAttribute('width'), '1748')
  assert.equal(await postcard.getAttribute('height'), '1181')
  assert.match(await page.getByRole('link', { name: '開啟明信片繳交表單' }).getAttribute('href'), /docs.google.com/)
  await page.screenshot({ path: path.join(shots, 'creator-desktop.png'), fullPage: true })

  await page.getByRole('button', { name: /台詞動畫/ }).click()
  const greeting = page.getByLabel('1 · 登場台詞')
  const malicious = '<img src=x onerror=window.__petalXss=1> 安全顯示'
  await greeting.fill(malicious)
  assert.equal(await page.evaluate(() => window.__petalXss), undefined)
  assert.equal(await page.locator('.player__caption img').count(), 0)
  assert.match(await page.locator('.player__caption p').innerText(), /<img src=x/)
  await page.getByRole('button', { name: /下載繳交/ }).click()
  assert.match(await page.getByRole('link', { name: '開啟角色故事繳交表單' }).getAttribute('href'), /docs.google.com/)

  const playerA = await context.newPage()
  await playerA.goto(`${root}/play.html?event=TW001&id=A018`, { waitUntil: 'networkidle' })
  await playerA.locator('.play-intro h1').filter({ hasText: '豆漿仔' }).waitFor()
  assert.equal(await playerA.getByRole('textbox').count(), 0)
  assert.equal(await playerA.getByRole('button', { name: /播放/ }).count(), 1)
  await playerA.screenshot({ path: path.join(shots, 'player-desktop.png'), fullPage: true })

  const playerB = await context.newPage()
  await playerB.goto(`${root}/play.html?event=TW001&id=B018`, { waitUntil: 'networkidle' })
  await playerB.locator('.play-intro h1').filter({ hasText: '燈燈珍奶' }).waitFor()
  assert.equal(await playerB.getByText(/晚安！要不要一起逛夜市/).count(), 1)

  const waiting = await context.newPage()
  await waiting.goto(`${root}/play.html?event=TW001&id=A001`, { waitUntil: 'networkidle' })
  await waiting.getByRole('heading', { name: '再等角色一下' }).waitFor()
  assert.match(await waiting.locator('.play-state').innerText(), /尚未發布/)

  const invalid = await context.newPage()
  await invalid.goto(`${root}/play.html?event=TW001&id=..%2Fsecret`, { waitUntil: 'networkidle' })
  await invalid.getByRole('heading', { name: '網址好像迷路了' }).waitFor()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
  await mobile.goto(`${root}/play.html?event=TW001&id=A018`, { waitUntil: 'networkidle' })
  await mobile.locator('.play-intro h1').filter({ hasText: '豆漿仔' }).waitFor()
  await mobile.screenshot({ path: path.join(shots, 'player-mobile.png'), fullPage: true })
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  assert.equal(overflow, false)

  assert.deepEqual(errors, [])
  await browser.close()
  console.log('BROWSER_OK creator crop/postcard/XSS; A018/B018/waiting/invalid; mobile responsive')
})().catch(async (error) => {
  console.error(error)
  process.exit(1)
})
