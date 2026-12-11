<script setup>
import { nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import { canvasToBlob } from '@/utils/download.js'

const props = defineProps({ maxMb: { type: Number, default: 15 }, demoSource: { type: String, required: true } })
const emit = defineEmits(['ready'])
const image = ref(null)
const imageName = ref('')
const error = ref('')
const singleMode = ref(false)
const previewCanvases = ref([])
const poseSize = 1000
const adjustments = reactive(Array.from({ length: 3 }, () => ({ zoom: 1, x: 0, y: 0 })))
let outputUrl = ''

function setCanvas(element, index) { if (element) previewCanvases.value[index] = element }

async function decodeBlob(blob, name) {
  error.value = ''
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) throw new Error('請選擇 JPG、PNG 或 WebP 圖片。')
  if (blob.size > props.maxMb * 1024 * 1024) throw new Error(`圖片超過 ${props.maxMb} MB，請先縮小檔案。`)
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  image.value?.close?.()
  image.value = bitmap
  imageName.value = name
  await nextTick()
  renderPreviews()
}

async function chooseFile(event) {
  const file = event.target.files?.[0]
  if (!file) return
  try { await decodeBlob(file, file.name) } catch (reason) { error.value = reason.message || '圖片無法解碼，請換一個檔案。' }
}

async function loadDemo() {
  try {
    const response = await fetch(props.demoSource)
    if (!response.ok) throw new Error('找不到示範圖集。')
    await decodeBlob(await response.blob(), '示範角色圖集.png')
  } catch (reason) { error.value = reason.message || '示範圖集載入失敗。' }
}

function sourceRect(index) {
  const bitmap = image.value
  const baseX = singleMode.value ? 0 : bitmap.width * index / 3
  const baseWidth = singleMode.value ? bitmap.width : bitmap.width / 3
  const baseHeight = bitmap.height
  const item = adjustments[index]
  const size = Math.min(baseWidth, baseHeight) / item.zoom
  const travelX = Math.max(0, baseWidth - size)
  const travelY = Math.max(0, baseHeight - size)
  const centerX = baseX + baseWidth / 2 + (item.x / 100) * travelX / 2
  const centerY = baseHeight / 2 + (item.y / 100) * travelY / 2
  return { sx: Math.max(baseX, Math.min(baseX + baseWidth - size, centerX - size / 2)), sy: Math.max(0, Math.min(baseHeight - size, centerY - size / 2)), size }
}

function drawPose(context, index, x, y, size) {
  const { sx, sy, size: sourceSize } = sourceRect(index)
  context.imageSmoothingQuality = 'high'
  context.fillStyle = '#fff'
  context.fillRect(x, y, size, size)
  context.drawImage(image.value, sx, sy, sourceSize, sourceSize, x, y, size, size)
}

function renderPreviews() {
  if (!image.value) return
  previewCanvases.value.forEach((canvas, index) => {
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, 240, 240)
    drawPose(context, index, 0, 0, 240)
  })
}

async function createSprite() {
  if (!image.value) { error.value = '請先選擇圖片或載入示範圖集。'; return }
  const canvas = document.createElement('canvas')
  canvas.width = poseSize * 3
  canvas.height = poseSize
  const context = canvas.getContext('2d')
  for (let index = 0; index < 3; index += 1) drawPose(context, index, index * poseSize, 0, poseSize)
  let blob
  try {
    blob = await canvasToBlob(canvas, 'image/webp', 0.95)
    if (blob.type !== 'image/webp') throw new Error('此瀏覽器不支援 WebP 輸出，請改用最新版 Chrome 或 Edge。')
  } catch (reason) { error.value = reason.message; return }
  if (outputUrl) URL.revokeObjectURL(outputUrl)
  outputUrl = URL.createObjectURL(blob)
  emit('ready', { blob, url: outputUrl, width: canvas.width, height: canvas.height })
}

function reset() {
  adjustments.forEach((item) => Object.assign(item, { zoom: 1, x: 0, y: 0 }))
  renderPreviews()
}

onBeforeUnmount(() => { image.value?.close?.(); if (outputUrl) URL.revokeObjectURL(outputUrl) })
</script>

<template>
  <div class="cropper">
    <div class="drop-zone">
      <div>
        <strong>把三姿態圖集帶進來</strong>
        <p>圖片只在這台電腦處理，不會上傳。</p>
      </div>
      <label class="button button--primary file-button">選擇圖片<input type="file" accept="image/jpeg,image/png,image/webp" @change="chooseFile" /></label>
      <button class="button button--ghost" type="button" @click="loadDemo">使用示範圖集</button>
    </div>
    <p v-if="error" class="alert alert--error" role="alert">{{ error }}</p>
    <div v-if="image" class="crop-workspace">
      <div class="crop-toolbar">
        <span>{{ imageName }} · {{ image.width }} × {{ image.height }} px</span>
        <label class="switch"><input v-model="singleMode" type="checkbox" @change="renderPreviews" /> 單張角色重複三次</label>
        <button class="text-button" type="button" @click="reset">重設裁切</button>
      </div>
      <div class="pose-grid">
        <article v-for="(item, index) in adjustments" :key="index" class="pose-editor">
          <span class="eyebrow">{{ ['揮手登場', '說故事', '祝福道別'][index] }}</span>
          <canvas :ref="(el) => setCanvas(el, index)" width="240" height="240" />
          <label>縮放 <input v-model.number="item.zoom" type="range" min="1" max="3" step="0.05" @input="renderPreviews" /></label>
          <label>左右 <input v-model.number="item.x" type="range" min="-100" max="100" @input="renderPreviews" /></label>
          <label>上下 <input v-model.number="item.y" type="range" min="-100" max="100" @input="renderPreviews" /></label>
        </article>
      </div>
      <p v-if="adjustments.some((_, index) => sourceRect(index).size < 680)" class="alert">部分裁切區小於 680 px。放大無法補回原圖細節，送印前建議換用高解析度原圖或降低裁切縮放。</p>
      <button class="button button--dark" type="button" @click="createSprite">確認裁切，產生 3000 × 1000 圖集</button>
    </div>
  </div>
</template>
