const DB_NAME = 'petal-creator-lab'
const STORE = 'drafts'

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('此瀏覽器不支援本機草稿。'))
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'projectKey' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const request = action(transaction.objectStore(STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    transaction.oncomplete = () => db.close()
  })
}

export const draftStore = {
  get: (projectKey) => run('readonly', (store) => store.get(projectKey)),
  save: (draft) => run('readwrite', (store) => store.put({ ...draft, updatedAt: new Date().toISOString() })),
  remove: (projectKey) => run('readwrite', (store) => store.delete(projectKey)),
}
