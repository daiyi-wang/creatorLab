<script setup>
import { onMounted, ref } from 'vue'
import AgentPlayer from '@/components/AgentPlayer.vue'
import { parseProjectParams, validateStory } from '@/utils/project.js'

const base = import.meta.env.BASE_URL
const state = ref('loading')
const message = ref('正在尋找這位角色…')
const event = ref(null)
const identity = ref(null)
const story = ref(null)
const spriteUrl = ref('')

function workPath(extension) { return `${base}works/${identity.value.eventId}/${identity.value.projectKey}.${extension}` }

onMounted(async () => {
  try {
    const configResponse = await fetch(`${base}config/events.json`)
    if (!configResponse.ok) throw new Error('活動設定讀取失敗。')
    const events = (await configResponse.json()).events
    const eventId = new URLSearchParams(location.search).get('event')
    event.value = events.find((item) => item.eventId === eventId)
    identity.value = parseProjectParams(event.value, location.search)
    if (!identity.value) { state.value = 'invalid'; message.value = '這個作品網址不正確。請重新掃描明信片上的 QR code。'; return }
    const [imageResponse, jsonResponse] = await Promise.all([fetch(workPath('webp')), fetch(workPath('json'))])
    if (!imageResponse.ok) { state.value = imageResponse.status === 404 ? 'waiting' : 'network'; message.value = imageResponse.status === 404 ? '角色作品尚未發布，請稍後再來看看。' : '網路回應異常，請確認連線後重試。'; return }
    const blob = await imageResponse.blob()
    const decoded = await createImageBitmap(blob).catch(() => null)
    if (!decoded) throw new Error('角色圖片格式不正確。')
    decoded.close()
    spriteUrl.value = URL.createObjectURL(blob)
    if (!jsonResponse.ok) { state.value = jsonResponse.status === 404 ? 'unpublished' : 'network'; message.value = jsonResponse.status === 404 ? '角色已經到了，故事還在準備中。' : '故事讀取失敗，請確認網路後重試。'; return }
    const raw = await jsonResponse.json()
    story.value = validateStory(raw, identity.value, event.value.limits)
    if (!story.value) { state.value = 'broken'; message.value = '故事資料需要教師重新檢查，目前不會播放。'; return }
    state.value = 'ready'
  } catch (reason) {
    console.error('作品載入失敗', reason)
    state.value = navigator.onLine ? 'broken' : 'network'
    message.value = navigator.onLine ? '作品檔案無法讀取，請稍後重新整理。' : '目前沒有網路連線，連線後再重新整理。'
  }
})
</script>

<template>
  <div class="play-page">
    <header class="play-header"><a class="brand" href="./"><img v-if="event?.logoPath" :src="base + event.logoPath" width="39" height="39" :alt="event.schoolName" /><span v-else class="brand__mark">P</span><span>PETAL <small>STORY PLAYER</small></span></a><span v-if="identity">{{ identity.projectKey }}</span></header>
    <main class="play-main">
      <div v-if="state === 'loading'" class="play-state"><div class="loader" /><h1>正在尋找這位角色</h1><p>{{ message }}</p></div>
      <div v-else-if="state !== 'ready'" class="play-state"><div class="state-illustration">{{ state === 'invalid' ? '?' : '…' }}</div><span class="eyebrow">{{ state === 'network' ? 'CONNECTION' : 'STORY STATUS' }}</span><h1>{{ state === 'invalid' ? '網址好像迷路了' : state === 'broken' ? '故事需要再檢查' : '再等角色一下' }}</h1><p>{{ message }}</p><img v-if="spriteUrl" :src="spriteUrl" alt="已發布的角色三姿態圖集" /><button class="button button--primary" @click="location.reload()">重新整理</button></div>
      <template v-else><div class="play-intro"><span class="eyebrow">{{ event.title }}</span><h1>嗨，我是 {{ story.name }}<small v-if="story.englishName">{{ story.englishName }}</small></h1><p>點下播放，聽我分享一段台灣日常。</p></div><AgentPlayer :sprite-url="spriteUrl" :lines="story.lines" :speech-lang="story.speechLang" :title="story.name" /><aside class="play-credit"><span>{{ event.schoolName }}</span><span>{{ event.collegeName }}</span><span>{{ event.programName }}</span><a v-if="event.programUrl" :href="event.programUrl" target="_blank" rel="noopener">認識學程</a></aside></template>
    </main>
  </div>
</template>
