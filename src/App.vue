<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AgentPlayer from '@/components/AgentPlayer.vue'
import PostcardDesigner from '@/components/PostcardDesigner.vue'
import PromptGenerator from '@/components/PromptGenerator.vue'
import ScriptEditor from '@/components/ScriptEditor.vue'
import SpriteCropper from '@/components/SpriteCropper.vue'
import { downloadBlob, downloadJson } from '@/utils/download.js'
import { buildPlayUrl, buildPrefilledFormUrl, buildStudentIdentity } from '@/utils/project.js'
import { draftStore } from '@/utils/storage.js'

const base = import.meta.env.BASE_URL
const event = ref(null)
const loading = ref(true)
const fatalError = ref('')
const grade = ref('')
const classroom = ref('')
const seat = ref('')
const identity = ref(null)
const activeStep = ref(1)
const restoreDraft = ref(null)
const saveState = ref('')
const spriteBlob = ref(null)
const spriteUrl = ref(`${base}works/TW001/TW001-A018.webp`)
const printLocked = ref(false)
let saveTimer = null
let spriteObjectUrl = ''

const character = reactive({
  name: '豆漿仔', englishName: 'Soy-Boy', type: '早餐店食物角色', personality: '熱情、好奇，喜歡記住客人的早餐組合',
  style: '清爽的 2D 動畫角色', appearance: '豆漿杯造型、藍色帽子、橘色球鞋、蛋餅側背包',
  theme: '台灣早餐店', story: '每天早上，老闆會記得熟客常點的餐點；一句「一樣嗎？」讓早餐店像社區的早安聊天室。',
})
const lines = reactive({ greeting: '嗨！我是豆漿仔，今天一起吃早餐吧！', story: '我最喜歡早餐店裡的一句「一樣嗎？」老闆記得熟客的餐點，也記得大家一天的開始。', ending: 'Have a bright day. See you in Taiwan!' })
const speechLang = reactive({ greeting: 'zh-TW', story: 'zh-TW', ending: 'en-US' })
const demoCharacter = { ...character }
const demoLines = { ...lines }
const demoLanguages = { ...speechLang }

const candidate = computed(() => buildStudentIdentity(event.value, grade.value, classroom.value, seat.value))
const playUrl = computed(() => buildPlayUrl(event.value, identity.value))
const storyJson = computed(() => identity.value ? {
  schemaVersion: 1, ...identity.value, name: character.name.trim(), englishName: character.englishName.trim(),
  lines: { ...lines }, speechLang: { ...speechLang },
} : null)
const formOne = computed(() => buildPrefilledFormUrl(event.value?.forms.stageOneUrl, event.value?.forms.prefill, identity.value))
const formTwo = computed(() => buildPrefilledFormUrl(event.value?.forms.stageTwoUrl, event.value?.forms.prefill, identity.value))
const requirementsReady = computed(() => character.name.trim() && spriteUrl.value)
const steps = [
  [1, '作品 ID'], [2, '角色設計'], [3, '裁切圖集'], [4, '明信片'], [5, '台詞動畫'], [6, '下載繳交'],
]

onMounted(async () => {
  try {
    const response = await fetch(`${base}config/events.json`)
    if (!response.ok) throw new Error('活動設定檔無法讀取。')
    event.value = (await response.json()).events[0]
  } catch (reason) { fatalError.value = reason.message || '活動設定載入失敗。' }
  finally { loading.value = false }
})

async function confirmIdentity() {
  const result = candidate.value
  if (!result) return
  identity.value = result
  activeStep.value = 2
  try {
    const existing = await draftStore.get(result.projectKey)
    if (existing) restoreDraft.value = existing
  } catch { saveState.value = '此瀏覽器無法使用本機草稿，請記得下載檔案。' }
}

function applyDraft() {
  const draft = restoreDraft.value
  if (!draft) return
  Object.assign(character, draft.character || {})
  Object.assign(lines, draft.lines || {})
  Object.assign(speechLang, draft.speechLang || {})
  printLocked.value = Boolean(draft.printLocked)
  if (draft.spriteBlob) {
    spriteBlob.value = draft.spriteBlob
    if (spriteObjectUrl) URL.revokeObjectURL(spriteObjectUrl)
    spriteObjectUrl = URL.createObjectURL(draft.spriteBlob)
    spriteUrl.value = spriteObjectUrl
  }
  activeStep.value = draft.step || 2
  restoreDraft.value = null
  saveState.value = '已恢復本機草稿。'
}

function dismissDraft() { restoreDraft.value = null }

async function resetIdentity() {
  if (!identity.value || !confirm(`重設 ${identity.value.projectKey}？已列印的作品不可換 ID；本機草稿也會清除。`)) return
  clearTimeout(saveTimer)
  try { await draftStore.remove(identity.value.projectKey) } catch {
    saveState.value = '無法清除草稿，請重試。'
    return
  }
  identity.value = null; seat.value = ''; activeStep.value = 1; printLocked.value = false
  restoreDraft.value = null
  saveState.value = ''
  spriteBlob.value = null
  if (spriteObjectUrl) URL.revokeObjectURL(spriteObjectUrl)
  spriteObjectUrl = ''
  spriteUrl.value = `${base}works/TW001/TW001-A018.webp`
  Object.assign(character, demoCharacter)
  Object.assign(lines, demoLines)
  Object.assign(speechLang, demoLanguages)
}

function acceptSprite(payload) {
  if (printLocked.value) return
  spriteBlob.value = payload.blob
  if (spriteObjectUrl) URL.revokeObjectURL(spriteObjectUrl)
  spriteObjectUrl = URL.createObjectURL(payload.blob)
  spriteUrl.value = spriteObjectUrl
  activeStep.value = Math.max(activeStep.value, 4)
  scheduleSave()
}

function updateCharacter(value) { if (!printLocked.value) Object.assign(character, value) }
function updateLines(value) { Object.assign(lines, value); scheduleSave() }
function updateSpeechLang(value) { Object.assign(speechLang, value); scheduleSave() }

async function saveDraft() {
  if (!identity.value) return
  try {
    await draftStore.save({ projectKey: identity.value.projectKey, identity: { ...identity.value }, character: { ...character }, lines: { ...lines }, speechLang: { ...speechLang }, spriteBlob: spriteBlob.value, printLocked: printLocked.value, step: activeStep.value })
    saveState.value = `草稿已儲存 ${new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}`
  } catch { saveState.value = '草稿儲存失敗；請先下載成果檔案。' }
}

function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 500) }
watch([() => ({ ...character }), () => ({ ...lines }), () => ({ ...speechLang }), activeStep], scheduleSave, { deep: true })
onBeforeUnmount(() => { clearTimeout(saveTimer); if (spriteObjectUrl) URL.revokeObjectURL(spriteObjectUrl) })

async function downloadPostcard(blob) {
  downloadBlob(blob, `${identity.value.projectKey}.jpg`)
  printLocked.value = true
  saveState.value = '已下載明信片；ID、角色名稱、圖集與主圖已鎖定。台詞仍可修改。'
  scheduleSave()
}

async function downloadSprite() {
  let blob = spriteBlob.value
  if (!blob) {
    const response = await fetch(spriteUrl.value)
    blob = await response.blob()
  }
  downloadBlob(blob, `${identity.value.projectKey}.webp`)
}

function downloadStory() { downloadJson(storyJson.value, `${identity.value.projectKey}.json`) }

function reopenPrintSettings() {
  const answer = window.prompt('由教師協助重新開放：請輸入 REOPEN。重新輸出後須確認使用同一作品 ID。')
  if (answer === 'REOPEN') { printLocked.value = false; saveState.value = '送印設定已重新開放，請重新檢查並下載 JPG 與 WebP。'; scheduleSave() }
}

function go(step) { if (step === 1 || identity.value) activeStep.value = step }
</script>

<template>
  <div v-if="loading" class="page-state">正在打開創作工作室…</div>
  <div v-else-if="fatalError" class="page-state page-state--error"><h1>目前無法開始</h1><p>{{ fatalError }}</p><button class="button button--primary" @click="location.reload()">重新整理</button></div>
  <div v-else class="app-shell">
    <header class="site-header">
      <a class="brand" href="./"><img v-if="event.logoPath" :src="base + event.logoPath" width="39" height="39" :alt="event.schoolName" /><span v-else class="brand__mark">P</span><span>PETAL <small>CREATOR LAB</small></span></a>
      <div v-if="identity" class="project-chip"><span>目前作品</span><strong>{{ identity.projectKey }}</strong><button type="button" @click="resetIdentity">重設</button></div>
      <div v-else class="demo-chip">示範活動 · 所有資料留在本機</div>
    </header>

    <main>
      <section class="hero">
        <div class="hero__copy"><span class="eyebrow">180 分鐘文化創作任務</span><h1>把你的台灣日常，<em>變成會說故事的角色。</em></h1><p>{{ event.cultureGuide }}</p><div class="hero__facts"><span>三姿態圖集</span><span>橫式明信片</span><span>手機掃碼故事</span></div></div>
        <div class="hero__stage" aria-label="示範三姿態角色圖集"><img :src="`${base}works/TW001/TW001-A018.webp`" alt="豆漿仔揮手、說故事與道別的三個姿態" /><div><span>01 HELLO</span><span>02 STORY</span><span>03 BYE</span></div></div>
      </section>

      <nav class="step-nav" aria-label="創作步驟"><button v-for="([number, label]) in steps" :key="number" :class="{ active: activeStep === number, done: identity && activeStep > number }" :disabled="number > 1 && !identity" @click="go(number)"><span>{{ number }}</span>{{ label }}</button></nav>

      <section v-if="activeStep === 1" class="work-section id-section">
        <div class="section-heading"><span class="eyebrow">STEP 01 · 先認領作品</span><h2>選擇班級與座號</h2><p>活動代碼由教師設定。確認後會鎖定，所有下載檔案與 QR 都使用同一個作品 ID。</p></div>
        <div class="id-card">
          <label>年級<select v-model="grade" :disabled="identity"><option value="">請選擇年級</option><option value="1">高一</option><option value="2">高二</option><option value="3">高三</option></select></label>
          <label>班號<input v-model="classroom" inputmode="numeric" maxlength="2" placeholder="例如 2" :disabled="identity" /></label>
          <label>座號<input v-model="seat" inputmode="numeric" maxlength="2" placeholder="例如 10" :disabled="identity" /></label>
          <div class="id-preview"><span>你的完整作品 ID</span><strong>{{ candidate?.projectKey || 'TW____' }}</strong><small>班號與座號請填 1–99 的數字，座號不足兩位會補零。</small></div>
          <button class="button button--primary" :disabled="!candidate || !!identity" @click="confirmIdentity">確認並鎖定作品 ID</button>
        </div>
      </section>

      <template v-else-if="identity">
        <div v-if="restoreDraft" class="restore-banner" role="dialog"><div><strong>找到 {{ identity.projectKey }} 的本機草稿</strong><p>最後儲存：{{ new Date(restoreDraft.updatedAt).toLocaleString('zh-TW') }}</p></div><button class="button button--primary" @click="applyDraft">恢復草稿</button><button class="button button--ghost" @click="dismissDraft">從示範內容開始</button></div>
        <section v-if="activeStep === 2" class="work-section"><div class="section-heading"><span class="eyebrow">STEP 02 · 文化觀察 × 角色</span><h2>先把真實觀察說清楚</h2><p>想想外國朋友可能注意到什麼、你親眼看過什麼，以及你為什麼想分享。避免把所有台灣人說成同一種性格。</p></div><div v-if="printLocked" class="alert">送印後角色資料已鎖定。台詞仍可在步驟 5 修改。</div><PromptGenerator :model-value="character" @update:model-value="updateCharacter" /><div class="section-actions"><button class="button button--primary" @click="go(3)">下一步：匯入角色圖</button></div></section>
        <section v-if="activeStep === 3" class="work-section"><div class="section-heading"><span class="eyebrow">STEP 03 · 三姿態裁切</span><h2>讓每個動作站好位置</h2><p>非 3:1 圖片也可以調整。預設分三等份；若只有一張角色圖，開啟「重複三次」即可。</p></div><div v-if="printLocked" class="alert">圖集已隨送印鎖定。如需重印，請由教師重新開放。</div><SpriteCropper v-else :max-mb="event.limits.imageMb" :demo-source="`${base}assets/demo-source.png`" @ready="acceptSprite" /><div class="section-actions"><button class="button button--ghost" @click="go(2)">回角色設計</button><button class="button button--primary" :disabled="!requirementsReady" @click="go(4)">下一步：設計明信片</button></div></section>
        <section v-if="activeStep === 4" class="work-section"><div class="section-heading"><span class="eyebrow">STEP 04 · 橫式明信片</span><h2>選一款，讓角色登上封面</h2><p>QR 使用活動公開網址。示範配置會加上「非正式送印」標記；正式活動前教師需更換網址與品牌資料。</p></div><PostcardDesigner :event="event" :identity="identity" :sprite-url="spriteUrl" :character-name="character.name" :play-url="playUrl" @download="downloadPostcard" /><article class="privacy-note"><h3>第一階段 · 繳交明信片 JPG</h3><p>下載完成後，登入 Google 並上傳 {{ identity.projectKey }}.jpg。</p><a v-if="formOne" class="button button--primary" :href="formOne" target="_blank" rel="noopener">開啟明信片繳交表單</a><button v-else class="button" disabled>表單尚未設定</button></article><button v-if="printLocked" class="text-button" @click="reopenPrintSettings">教師協助重新開放送印設定</button><div class="section-actions"><button class="button button--ghost" @click="go(3)">回裁切</button><button class="button button--primary" @click="go(5)">下一步：寫三幕台詞</button></div></section>
        <section v-if="activeStep === 5" class="work-section"><div class="section-heading"><span class="eyebrow">STEP 05 · 三幕角色故事</span><h2>一句一句，讓角色開口</h2><p>鼓勵至少寫一句簡短英文，但不強制。每次修改後播放會從第一幕重新開始。</p></div><ScriptEditor :lines="lines" :speech-lang="speechLang" :limits="event.limits" @update:lines="updateLines" @update:speech-lang="updateSpeechLang" /><AgentPlayer :sprite-url="spriteUrl" :lines="lines" :speech-lang="speechLang" :title="character.name" /><div class="section-actions"><button class="button button--ghost" @click="go(4)">回明信片</button><button class="button button--primary" @click="go(6)">下一步：下載與繳交</button></div></section>
        <section v-if="activeStep === 6" class="work-section">
          <div class="section-heading"><span class="eyebrow">STEP 06 · 第二階段繳交</span><h2>繳交角色圖集與台詞</h2><p>下載兩個檔案，登入 Google 後在表單中分別上傳。</p></div>
          <div class="download-grid">
            <article><h3>{{ identity.projectKey }}.webp</h3><button class="button button--dark" @click="downloadSprite">下載角色圖集</button></article>
            <article><h3>{{ identity.projectKey }}.json</h3><button class="button button--dark" @click="downloadStory">下載故事 JSON</button></article>
          </div>
          <article class="privacy-note"><h3>第二階段 · 繳交 WebP 與 JSON</h3><p>助教審核後發布作品，同一張明信片的 QR 即可播放故事。</p>
            <a v-if="formTwo" class="button button--primary" :href="formTwo" target="_blank" rel="noopener">開啟角色故事繳交表單</a>
            <button v-else class="button" disabled>表單尚未設定</button>
          </article>
          <div class="section-actions"><button class="button button--ghost" @click="go(5)">回台詞動畫</button><button class="button button--ghost" @click="resetIdentity">清除本機草稿並離開</button></div>
        </section>
      </template>
      <p v-if="identity" class="save-status" aria-live="polite">{{ saveState || '修改會自動儲存在這台電腦' }}</p>
    </main>
    <footer><strong>PETAL Creator Lab</strong><span>{{ event.schoolName }} · {{ event.collegeName }} · {{ event.programName }}</span><span>示範設定不代表正式活動資料</span></footer>
  </div>
</template>
