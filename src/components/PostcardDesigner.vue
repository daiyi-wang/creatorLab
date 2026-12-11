<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import QRCode from 'qrcode'
import { canvasToBlob } from '@/utils/download.js'

const props = defineProps({
  event: { type: Object, required: true }, identity: { type: Object, required: true },
  spriteUrl: { type: String, required: true }, characterName: { type: String, required: true }, playUrl: { type: String, required: true },
})
const emit = defineEmits(['ready'])
const canvas = ref(null)
const templateId = ref(props.event.templates[0].id)
const pose = ref(0)
const error = ref('')

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('角色圖集無法載入。'))
    img.src = src
  })
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill()
}

async function render() {
  if (!canvas.value || !props.spriteUrl || !props.characterName) return
  error.value = ''
  try {
    await document.fonts?.ready
    const [sprite, qr] = await Promise.all([loadImage(props.spriteUrl), QRCode.toDataURL(props.playUrl, { width: 420, margin: 4, errorCorrectionLevel: 'H', color: { dark: '#10131a', light: '#ffffff' } }).then(loadImage)])
    const logo = props.event.logoPath ? await loadImage(import.meta.env.BASE_URL + props.event.logoPath) : null
    const ctx = canvas.value.getContext('2d')
    const theme = props.event.templates.find((item) => item.id === templateId.value)
    ctx.fillStyle = theme.paper; ctx.fillRect(0, 0, 1748, 1181)
    ctx.fillStyle = theme.primary; ctx.fillRect(0, 0, 1748, 92)
    ctx.fillStyle = theme.accent; ctx.fillRect(0, 92, templateId.value === 'retro' ? 1748 : 34, templateId.value === 'retro' ? 18 : 1089)
    if (templateId.value === 'anime') {
      ctx.globalAlpha = 0.12; ctx.fillStyle = theme.primary
      for (let x = 0; x < 1748; x += 90) { ctx.beginPath(); ctx.arc(x, 600, 6 + (x % 180), 0, Math.PI * 2); ctx.fill() }
      ctx.globalAlpha = 1
    }
    ctx.fillStyle = '#ffffff'; ctx.font = '700 31px system-ui'; ctx.fillText(props.event.title, 70, 59)
    ctx.fillStyle = '#182131'; ctx.font = '800 74px system-ui'; ctx.fillText(props.characterName, 90, 220)
    ctx.fillStyle = theme.primary; ctx.font = '700 28px system-ui'; ctx.fillText('MY TAIWAN VIBE', 94, 270)
    ctx.save(); ctx.beginPath(); ctx.roundRect(70, 315, 1000, 760, 42); ctx.clip()
    ctx.fillStyle = '#fff'; ctx.fillRect(70, 315, 1000, 760)
    const sourceWidth = sprite.width / 3
    const scale = Math.min(880 / sourceWidth, 680 / sprite.height)
    const drawWidth = sourceWidth * scale; const drawHeight = sprite.height * scale
    ctx.drawImage(sprite, pose.value * sourceWidth, 0, sourceWidth, sprite.height, 70 + (1000 - drawWidth) / 2, 315 + (760 - drawHeight) / 2, drawWidth, drawHeight)
    ctx.restore()
    ctx.fillStyle = '#fff'; roundedRect(ctx, 1125, 270, 520, 690, 38)
    ctx.drawImage(qr, 1190, 322, 390, 390)
    ctx.fillStyle = '#182131'; ctx.textAlign = 'center'; ctx.font = '800 31px system-ui'; ctx.fillText('掃碼聽我說故事', 1385, 770)
    ctx.fillStyle = '#566174'; ctx.font = '600 24px ui-monospace, monospace'; ctx.fillText(props.identity.projectKey, 1385, 820)
    ctx.font = '500 24px system-ui'; ctx.fillText(`${props.event.schoolName} · ${props.event.collegeName}`, 1385, 875)
    ctx.font = '500 22px system-ui'; ctx.fillText(props.event.programName, 1385, 914, 470)
    if (logo) ctx.drawImage(logo, 1495, 113, 148, 148)
    if (props.event.isDemo) {
      ctx.save(); ctx.translate(1385, 1045); ctx.rotate(-0.08); ctx.strokeStyle = theme.accent; ctx.lineWidth = 5; ctx.strokeRect(-180, -40, 360, 80)
      ctx.fillStyle = theme.accent; ctx.font = '800 34px system-ui'; ctx.fillText('示範版 · 非正式送印', 0, 12); ctx.restore()
    }
    ctx.textAlign = 'start'
    emit('ready', canvas.value)
  } catch (reason) { error.value = reason.message || '明信片預覽產生失敗。' }
}

async function exportJpeg() {
  try { emit('download', await canvasToBlob(canvas.value, 'image/jpeg', 0.95)) } catch (reason) { error.value = reason.message }
}

watch([templateId, pose, () => props.spriteUrl, () => props.characterName, () => props.playUrl], () => nextTick(render))
onMounted(render)
</script>

<template>
  <div class="postcard-designer">
    <div class="postcard-options">
      <fieldset><legend>選擇模板</legend><label v-for="item in event.templates" :key="item.id" class="choice-card" :class="{ selected: templateId === item.id }"><input v-model="templateId" type="radio" :value="item.id" /><span :style="{ background: item.primary }" />{{ item.name }}</label></fieldset>
      <fieldset><legend>選擇主角姿態</legend><label v-for="(label, index) in ['揮手', '說故事', '道別']" :key="label"><input v-model.number="pose" type="radio" :value="index" />{{ label }}</label></fieldset>
      <p class="support-note">成品為橫式 1748 × 1181 px。列印時請指定 148 × 100 mm；瀏覽器不保證寫入 300 DPI metadata。</p>
      <button class="button button--dark" type="button" @click="exportJpeg">下載{{ event.isDemo ? '示範' : '' }}明信片 JPG</button>
    </div>
    <div class="postcard-preview"><canvas ref="canvas" width="1748" height="1181" /><span>148 × 100 mm 橫式預覽</span></div>
    <p v-if="error" class="alert alert--error" role="alert">{{ error }}</p>
  </div>
</template>
