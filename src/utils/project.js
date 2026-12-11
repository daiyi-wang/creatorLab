const SAFE_CODE = /^[A-Za-z0-9]+$/

export function normalizeSeat(value) {
  const digits = String(value ?? '').trim()
  return /^\d{1,3}$/.test(digits) ? digits.padStart(3, '0') : ''
}

export function buildProjectIdentity(event, classCode, seatValue) {
  const seat = normalizeSeat(seatValue)
  const classroom = event?.classes?.find((item) => item.code === classCode)
  if (!event || !SAFE_CODE.test(event.eventId) || !SAFE_CODE.test(classCode) || !seat || !classroom?.seats.includes(seat)) {
    return null
  }
  const id = `${classCode}${seat}`
  return { eventId: event.eventId, classCode, seat, id, projectKey: `${event.eventId}-${id}` }
}

export function parseProjectParams(event, search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search)
  const id = params.get('id') || ''
  if (!SAFE_CODE.test(id)) return null
  if (params.get('event') === event?.eventId && event?.studentIdPrefix && id.startsWith(event.studentIdPrefix)) {
    const student = /^([123])([1-9]\d?)(\d{2})$/.exec(id.slice(event.studentIdPrefix.length))
    if (!student) return null
    const identity = buildStudentIdentity(event, student[1], student[2], student[3])
    return identity?.id === id ? identity : null
  }
  const match = id.match(/^([A-Za-z0-9]+)(\d{3})$/)
  if (!match || params.get('event') !== event?.eventId) return null
  const identity = buildProjectIdentity(event, match[1], match[2])
  return identity?.id === id ? identity : null
}

export function buildStudentIdentity(event, grade, classroom, seatNumber) {
  if (!event?.studentIdPrefix || !SAFE_CODE.test(event.studentIdPrefix) || !SAFE_CODE.test(event.eventId)) return null
  if (!/^[123]$/.test(grade) || !/^\d{1,2}$/.test(classroom) || !/^\d{1,2}$/.test(seatNumber)) return null
  if (Number(classroom) < 1 || Number(seatNumber) < 1) return null
  const classCode = `${grade}${Number(classroom)}`
  const seat = String(seatNumber).padStart(2, '0')
  const id = `${event.studentIdPrefix}${classCode}${seat}`
  return { eventId: event.eventId, classCode, seat, id, projectKey: id }
}

export function buildPlayUrl(event, identity) {
  if (!event?.publicBaseUrl || !identity) return ''
  const base = event.publicBaseUrl.endsWith('/') ? event.publicBaseUrl : `${event.publicBaseUrl}/`
  const url = new URL('play.html', base)
  url.searchParams.set('event', identity.eventId)
  url.searchParams.set('id', identity.id)
  return url.toString()
}

export function validateStory(raw, expectedIdentity, limits = {}) {
  if (!raw || raw.schemaVersion !== 1 || !expectedIdentity) return null
  const exact = ['eventId', 'id', 'projectKey', 'classCode', 'seat'].every((key) => raw[key] === expectedIdentity[key])
  if (!exact || typeof raw.name !== 'string' || raw.name.trim().length < 1 || raw.name.length > 16) return null
  const max = { greeting: limits.greeting || 50, story: limits.story || 150, ending: limits.ending || 50 }
  const lines = {}
  const speechLang = {}
  for (const key of Object.keys(max)) {
    if (typeof raw.lines?.[key] !== 'string' || raw.lines[key].length > max[key]) return null
    lines[key] = raw.lines[key]
    speechLang[key] = ['zh-TW', 'en-US'].includes(raw.speechLang?.[key]) ? raw.speechLang[key] : 'zh-TW'
  }
  return { ...expectedIdentity, schemaVersion: 1, name: raw.name.trim(), englishName: String(raw.englishName || '').slice(0, 32), lines, speechLang }
}

export function buildPrefilledFormUrl(baseUrl, fields, identity) {
  if (!baseUrl || !identity) return ''
  try {
    const url = new URL(baseUrl)
    const values = { eventId: identity.eventId, classCode: identity.classCode, seat: identity.seat, projectKey: identity.projectKey }
    Object.entries(fields || {}).forEach(([key, entry]) => {
      if (entry && values[key]) url.searchParams.set(entry, values[key])
    })
    return url.toString()
  } catch {
    return ''
  }
}
