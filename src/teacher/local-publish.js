import { lstat, mkdir, open, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { parseProjectParams, validateStory } from '../utils/project.js'

const maxImageBytes = 15 * 1024 ** 2
const maxRequestBytes = Math.ceil(maxImageBytes / 3) * 4 + 65536

async function readBody(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxRequestBytes) throw new Error('作品檔案超過大小限制')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function writeLocalWork(root, event, payload) {
  const identity = parseProjectParams(event, new URLSearchParams({ event: event.eventId, id: payload.id }))
  const story = validateStory(payload.story, identity, event.limits)
  if (!story || typeof payload.image !== 'string' || payload.image.length > maxRequestBytes) {
    return [400, '作品 ID、JSON 或 WebP 資料不符']
  }
  const image = Buffer.from(payload.image, 'base64')
  if (image.length > maxImageBytes || image.toString('ascii', 0, 4) !== 'RIFF' || image.toString('ascii', 8, 12) !== 'WEBP') {
    return [400, '請提供有效的 WebP 檔案']
  }
  let directory = root
  for (const part of ['public', 'works', identity.eventId]) {
    directory = join(directory, part)
    if (part === identity.eventId) {
      await mkdir(directory).catch(error => { if (error.code !== 'EEXIST') throw error })
    }
    if (!(await lstat(directory)).isDirectory()) return [400, '作品路徑必須是專案內的實體資料夾']
  }
  const key = identity.projectKey
  const files = [[join(directory, `${key}.webp`), image], [join(directory, `${key}.json`), JSON.stringify(story, null, 2) + '\n']]
  // Check both before writing, then use exclusive creation to prevent overwrites on a concurrent request.
  for (const [path] of files) {
    const exists = await lstat(path).then(() => true, error => {
      if (error.code === 'ENOENT') return false
      throw error
    })
    if (exists) return [409, '已有同名檔案，已保留原有作品']
  }
  const created = []
  try {
    for (const [path, contents] of files) {
      // Keep track of files we own even if writing the contents fails.
      const handle = await open(path, 'wx')
      created.push(path)
      try { await handle.writeFile(contents) } finally { await handle.close() }
    }
    return [201, '']
  } catch (error) {
    const cleanup = await Promise.allSettled(created.map(path => unlink(path)))
    if (cleanup.some(result => result.status === 'rejected')) return [500, '寫入中斷，請檢查這件作品的兩個檔案']
    return error.code === 'EEXIST'
      ? [409, '已有同名檔案，已保留原有作品']
      : [500, '無法寫入專案。請確認專案資料夾可寫入後重試']
  }
}

export function teacherLocalPublish() {
  return {
    name: 'petal-teacher-local-publish',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root
      server.middlewares.use('/__petal/prepare-work', async (request, response) => {
        function send(status, message) {
          response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
          response.end(JSON.stringify({ message }))
        }
        const host = request.headers.host || ''
        const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)
        if (request.method !== 'POST' || !loopback || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)
          || request.headers.origin !== `http://${host}` || request.headers['x-petal-teacher'] !== '1') {
          send(403, '請由本機教師發布頁整理作品')
          return
        }
        try {
          const payload = await readBody(request)
          const { events } = JSON.parse(await readFile(join(root, 'public/config/events.json'), 'utf8'))
          const event = events.find(item => item.eventId === payload?.eventId && /^[A-Za-z0-9]+$/.test(item.eventId))
          if (!event) { send(400, '找不到指定的活動'); return }
          send(...await writeLocalWork(root, event, payload))
        } catch {
          send(400, '無法處理檔案。請確認大小與格式後再試')
        }
      })
    },
  }
}
