<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { clearWhiteBorder } from '@/utils/spriteBackground.js'

const props = defineProps({
  spriteUrl: { type: String, required: true },
  lines: { type: Object, required: true },
  speechLang: { type: Object, default: () => ({}) },
  title: { type: String, default: '角色故事' },
})

const scenes = [
  { key: 'greeting', label: '登場', motion: 'bounce' },
  { key: 'story', label: '文化故事', motion: 'float' },
  { key: 'ending', label: '道別', motion: 'farewell' },
]
const index = ref(0)
const status = ref('idle')
const muted = ref(false)
const voiceName = ref('')
const voices = ref([])
let timer = null
let runToken = 0

const scene = computed(() => scenes[index.value])
const line = computed(() => props.lines?.[scene.value.key] || '這一幕還沒有台詞。')
const frames = shallowRef([])
const poseCanvas = ref(null)
watch(() => props.spriteUrl, (url, _, onCleanup) => {
  frames.value = []
  if (!url) return
  const image = new Image()
  onCleanup(() => { image.onload = null })
  image.onload = () => {
    const width = image.naturalWidth / 3
    frames.value = scenes.map((_, frame) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = Math.min(800, image.naturalHeight)
      const context = canvas.getContext('2d')
      context.drawImage(image, frame * width, 0, width, image.naturalHeight, 0, 0, canvas.width, canvas.height)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
      clearWhiteBorder(pixels)
      return pixels
    })
  }
  image.src = url
}, { immediate: true })

watch([frames, index, poseCanvas], () => {
  const canvas = poseCanvas.value
  const pixels = frames.value[index.value]
  if (!canvas || !pixels) return
  canvas.width = pixels.width
  canvas.height = pixels.height
  canvas.getContext('2d').putImageData(pixels, 0, 0)
}, { flush: 'post' })
const canSpeak = computed(() => typeof window !== 'undefined' && 'speechSynthesis' in window)

function refreshVoices() {
  voices.value = canSpeak.value ? speechSynthesis.getVoices() : []
  if (!voiceName.value && voices.value.length) {
    const wanted = voices.value.find((voice) => voice.lang === (props.speechLang?.[scene.value.key] || 'zh-TW'))
    voiceName.value = wanted?.name || voices.value[0].name
  }
}

if (canSpeak.value) {
  refreshVoices()
  speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
}

function clearPlayback() {
  runToken += 1
  clearTimeout(timer)
  timer = null
  if (canSpeak.value) speechSynthesis.cancel()
}

function readingTime(text) {
  return Math.min(9000, Math.max(2600, 1400 + [...text].length * 85))
}

function scheduleAdvance(token, delay) {
  timer = setTimeout(() => {
    if (token !== runToken || status.value !== 'playing') return
    if (index.value < scenes.length - 1) {
      index.value += 1
      playScene()
    } else {
      status.value = 'ended'
    }
  }, delay)
}

function playScene() {
  clearPlayback()
  status.value = 'playing'
  const token = runToken
  const minTime = readingTime(line.value)
  if (muted.value || !canSpeak.value || !line.value.trim()) {
    scheduleAdvance(token, minTime)
    return
  }
  const utterance = new SpeechSynthesisUtterance(line.value)
  utterance.lang = props.speechLang?.[scene.value.key] || 'zh-TW'
  utterance.voice = voices.value.find((voice) => voice.name === voiceName.value) || null
  let speechFinished = false
  let minimumFinished = false
  const advanceWhenReady = () => {
    if (token === runToken && speechFinished && minimumFinished) scheduleAdvance(token, 350)
  }
  timer = setTimeout(() => { minimumFinished = true; advanceWhenReady() }, minTime)
  utterance.onend = () => { speechFinished = true; advanceWhenReady() }
  utterance.onerror = () => { speechFinished = true; advanceWhenReady() }
  speechSynthesis.speak(utterance)
  setTimeout(() => {
    if (token === runToken && !speechFinished) { speechFinished = true; speechSynthesis.cancel(); advanceWhenReady() }
  }, 12000)
}

function start() {
  index.value = 0
  playScene()
}

function togglePause() {
  if (status.value === 'playing') {
    clearPlayback()
    status.value = 'paused'
  } else playScene()
}

function next() {
  clearPlayback()
  index.value = Math.min(index.value + 1, scenes.length - 1)
  playScene()
}

function toggleMute() {
  muted.value = !muted.value
  if (status.value === 'playing') playScene()
}

watch(() => props.lines, () => {
  if (status.value !== 'idle') start()
}, { deep: true })

onBeforeUnmount(() => {
  clearPlayback()
  if (canSpeak.value) speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices)
})
</script>

<template>
  <section class="player" aria-label="三幕角色故事播放器">
    <header class="player__header">
      <div>
        <span class="eyebrow">SCENE {{ index + 1 }} / 3 · {{ scene.label }}</span>
        <h3>{{ title }}</h3>
      </div>
      <button class="icon-button" type="button" :aria-pressed="muted" @click="toggleMute">
        {{ muted ? '開啟朗讀' : '靜音' }}
      </button>
    </header>
    <div class="player__stage" :class="[`motion-${scene.motion}`, { 'is-playing': status === 'playing' }]">
      <div class="player__backdrop" aria-hidden="true" />
      <canvas ref="poseCanvas" class="player__sprite" role="img" :aria-label="`${scene.label}姿態`" />
      <div v-if="scene.key === 'ending'" class="sparkles" aria-hidden="true">✦　♡　✦</div>
    </div>
    <div class="player__caption" aria-live="polite">
      <span>{{ scene.label }}</span>
      <p>{{ line }}</p>
    </div>
    <div class="player__controls">
      <button v-if="status === 'idle' || status === 'ended'" class="button button--primary" type="button" @click="start">
        {{ status === 'ended' ? '從頭重播' : '播放（含朗讀）' }}
      </button>
      <button v-else class="button button--primary" type="button" @click="togglePause">
        {{ status === 'playing' ? '暫停' : '繼續' }}
      </button>
      <button class="button button--ghost" type="button" :disabled="index === 2" @click="next">下一幕</button>
      <button class="button button--ghost" type="button" @click="start">重播</button>
    </div>
    <label v-if="canSpeak && voices.length" class="voice-select">
      系統語音
      <select v-model="voiceName">
        <option v-for="voice in voices" :key="voice.name" :value="voice.name">{{ voice.name }} · {{ voice.lang }}</option>
      </select>
    </label>
    <p v-else class="support-note">此裝置沒有可用的系統語音，動畫仍會依字幕時間完整播放。</p>
  </section>
</template>
