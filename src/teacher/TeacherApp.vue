<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { buildPlayUrl } from '../utils/project.js'
import { inspectBatch } from './batch.js'

const events = ref([])
const eventId = ref('')
const event = computed(() => events.value.find(item => item.eventId === eventId.value))
const rows = ref([])
const files = ref([])
const ignored = ref([])
const message = ref('')
const busy = ref(false)
const chosen = computed(() => rows.value.filter(row => row.approved && !row.written && !row.issues.length))

function clearResults() {
  for (const row of rows.value) if (row.preview) URL.revokeObjectURL(row.preview)
  rows.value = []
  ignored.value = []
  message.value = ''
}

function clearBatch() {
  files.value = []
  clearResults()
}

onMounted(async () => {
  try {
    const response = await fetch('./config/events.json')
    if (!response.ok) throw new Error()
    events.value = (await response.json()).events
    eventId.value = events.value[0]?.eventId || ''
  } catch {
    message.value = '無法讀取活動設定。請從專案啟動教師工具。'
  }
})
onBeforeUnmount(clearBatch)

async function inspect(selection) {
  files.value = [...files.value, ...selection.target.files]
  clearResults()
  busy.value = true
  try {
    const result = await inspectBatch(files.value, event.value)
    rows.value = result.rows.map(row => ({
      ...row,
      preview: row.image && URL.createObjectURL(row.image),
      approved: false,
      written: false,
      feedback: '',
    }))
    ignored.value = result.ignored
    if (!rows.value.length) message.value = '找不到此活動的 WebP 或 JSON。請選擇第二階段收件檔案。'
  } catch {
    message.value = '無法完成檔案檢查。請確認 Drive 檔案已下載後再選一次。'
  } finally {
    busy.value = false
    selection.target.value = ''
  }
}

async function prepare() {
  const selected = [...chosen.value]
  const activeEvent = eventId.value
  busy.value = true
  message.value = ''
  try {
    for (const row of selected) {
      try {
        const image = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result.split(',')[1])
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(row.image)
        })
        const response = await fetch('/__petal/prepare-work', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-PETAL-Teacher': '1' },
          body: JSON.stringify({ eventId: activeEvent, id: row.identity.id, story: row.story, image }),
        })
        const result = await response.json()
        row.written = response.status === 201
        row.feedback = row.written ? '' : result.message
      } catch {
        row.feedback = '無法連線到本機發布服務。請重新啟動 npm run dev 後重試。'
      }
    }
    const count = selected.filter(row => row.written).length
    message.value = `已整理 ${count}／${selected.length} 件到 public/works/${activeEvent}。請在 GitHub Desktop 檢查變更並推送。`
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="teacher">
    <header>
      <span class="eyebrow">PETAL CREATOR LAB</span>
      <h1>教師批次發布</h1>
      <p>檢查 Drive 收件，將獲准公開的角色與故事整理到 GitHub 專案。</p>
    </header>
    <section class="teacher-panel">
      <h2>匯入第二階段收件</h2>
      <p>可分次加入 WebP 與 JSON。JPG 留在列印流程。</p>
      <label>活動
        <select v-model="eventId" :disabled="busy" @change="clearBatch">
          <option v-for="item in events" :key="item.eventId" :value="item.eventId">{{ item.eventId }} · {{ item.title }}</option>
        </select>
      </label>
      <label>選擇收件檔案
        <input type="file" accept=".webp,.json" multiple :disabled="busy || !event" @change="inspect">
      </label>
      <button v-if="files.length" class="text-button" :disabled="busy" @click="clearBatch">清空本批次（{{ files.length }} 檔）</button>
      <p v-if="ignored.length" class="alert">有 {{ ignored.length }} 個檔名無法對應此活動。請依表單確認原始 ID 及副檔名，再重新匯入。</p>
    </section>
    <section v-if="rows.length" class="teacher-panel">
      <h2>確認公開作品</h2>
      <p>請先核對表單、角色圖、三幕台詞與公開同意，再勾選個別作品。GitHub 與掃碼頁皆為公開。</p>
      <article v-for="row in rows" :key="row.identity.projectKey" class="teacher-work">
        <h3>{{ row.identity.projectKey }} <span v-if="row.story">· {{ row.story.name }}</span></h3>
        <p v-if="row.issues.length" class="alert">{{ row.issues.join('、') }}</p>
        <template v-else>
          <details><summary>檢查角色圖與台詞</summary>
            <img :src="row.preview" alt="三姿態角色圖集">
            <ol><li v-for="(line, scene) in row.story.lines" :key="scene">{{ line }}</li></ol>
          </details>
          <label v-if="!row.written" class="teacher-check">
            <input v-model="row.approved" type="checkbox" :disabled="busy"> 已核對內容與公開同意
          </label>
          <a v-else :href="buildPlayUrl(event, row.identity)" target="_blank" rel="noopener">掃碼網址（Pages 部署完成後可用）</a>
        </template>
        <p v-if="row.feedback" role="alert">{{ row.feedback }}</p>
      </article>
      <p>目的資料夾 <code>public/works/{{ eventId }}</code></p>
      <button class="button button--primary" :disabled="busy || !chosen.length" @click="prepare">
        整理 {{ chosen.length }} 件作品到專案
      </button>
    </section>
    <p v-if="message" class="alert" role="status">{{ message }}</p>
  </main>
</template>

<style scoped>
.teacher { max-width: 880px; padding-block: clamp(36px, 8vw, 88px); }
.teacher h1 { font-size: clamp(2rem, 5vw, 3.5rem); margin-bottom: 12px; }
.teacher-panel { background: white; border: 1px solid var(--line); border-radius: 16px; padding: clamp(18px, 4vw, 32px); margin-top: 24px; }
.teacher-panel p { line-height: 1.65; }
.teacher-panel > label + label { margin-top: 16px; }
.teacher-work { margin-block: 16px; border-left: 4px solid var(--indigo); padding: 12px 16px; background: var(--paper); }
.teacher-work h3 { margin-bottom: 8px; }
.teacher-work summary { cursor: pointer; margin-bottom: 8px; }
.teacher-work img { width: min(100%, 540px); }
.teacher-check { display: flex; align-items: center; margin-top: 12px; }
.teacher-check input { width: auto; }
</style>
