import { parseProjectParams, validateStory } from '../utils/project.js'

const filePattern = /^([A-Z0-9-]+)(?: [-–] .+| \(\d+\))?\.(webp|json)$/i

export async function inspectBatch(files, event, decode = createImageBitmap) {
  const groups = new Map()
  const ignored = []
  for (const file of files) {
    if (/\.jpe?g$/i.test(file.name)) continue
    const match = filePattern.exec(file.name)
    const key = match?.[1].toUpperCase()
    const id = key?.startsWith(event.eventId + '-') ? key.slice(event.eventId.length + 1) : key
    const identity = parseProjectParams(event, new URLSearchParams({ event: event.eventId, id }))
    if (!identity || key !== identity.projectKey) {
      ignored.push(file.name)
      continue
    }
    if (!groups.has(key)) groups.set(key, { identity, webp: [], json: [] })
    groups.get(key)[match[2].toLowerCase()].push(file)
  }

  const rows = []
  for (const { identity, webp, json } of groups.values()) {
    const row = { identity, issues: [] }
    rows.push(row)
    for (const [type, matches] of [['WebP', webp], ['JSON', json]]) {
      if (matches.length !== 1) row.issues.push(matches.length ? `有多份 ${type}，請選定版本` : `缺少 ${type}`)
    }
    if (row.issues.length) continue
    try {
      if (json[0].size > 65536) throw new Error()
      row.story = validateStory(JSON.parse(await json[0].text()), identity, event.limits)
      if (!row.story) throw new Error()
    } catch {
      row.issues.push('JSON 格式或作品 ID 不符')
    }
    try {
      const header = new TextDecoder('ascii').decode(await webp[0].slice(0, 12).arrayBuffer())
      if (header.slice(0, 4) !== 'RIFF' || header.slice(8, 12) !== 'WEBP' || webp[0].size > 15 * 1024 ** 2) throw new Error()
      const bitmap = await decode(webp[0])
      const valid = bitmap.width === 3 * bitmap.height && bitmap.height > 0
      bitmap.close()
      if (!valid) throw new Error()
      row.image = webp[0]
    } catch {
      row.issues.push('WebP 無法解碼、超過 15 MB 或比例不是 3:1')
    }
  }
  return { rows: rows.sort((a, b) => a.identity.projectKey.localeCompare(b.identity.projectKey)), ignored }
}
