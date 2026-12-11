<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({ modelValue: { type: Object, required: true } })
const emit = defineEmits(['update:modelValue'])
const copied = ref(false)
const customPrompt = ref('')
const promptEdited = ref(false)

const fields = [
  ['name', '角色名稱', '例：豆漿仔', true],
  ['englishName', '英文名（選填）', '例：Soy-Boy', false],
  ['type', '角色類型', '食物、人物、動物或物件', true],
  ['personality', '個性', '具體寫出兩個特質', true],
  ['style', '視覺風格', '例：清爽動畫、復古漫畫', true],
  ['appearance', '外貌與文化元素', '服裝、配件、顏色、文化線索', true],
  ['theme', '文化主題', '早餐店、夜市、街景、校園……', true],
  ['story', '我想傳達的故事', '寫出一個自己觀察過的具體片段', true],
]

function update(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

const prompt = computed(() => `請創作一張角色三姿態橫向圖集。\n\n角色名稱：${props.modelValue.name || '（請填寫）'}${props.modelValue.englishName ? ` / ${props.modelValue.englishName}` : ''}\n角色類型：${props.modelValue.type || '（請填寫）'}\n個性：${props.modelValue.personality || '（請填寫）'}\n視覺風格：${props.modelValue.style || '（請填寫）'}\n外貌與文化元素：${props.modelValue.appearance || '（請填寫）'}\n文化主題與故事：${props.modelValue.theme || '（請填寫）'}；${props.modelValue.story || '（請填寫）'}\n\n畫面規格：單張橫向圖集，理想比例 3:1，建議原始尺寸至少 3000 × 1000 px（每格 1000 × 1000 px）；若工具不支援指定尺寸，選擇最高畫質或最大可用尺寸並下載原始 PNG，避免使用截圖。分成三個等寬區域。由左至右依序是：1. 揮手打招呼；2. 說故事或指引；3. 祝福或道別。同一角色的外觀、服裝、色彩、比例與畫風必須一致。三個姿態都要全身完整、置中、留足空白、互不重疊。純白背景，不加文字、分隔線、浮水印或 QR code。`)
watch(prompt, (value) => { if (!promptEdited.value) customPrompt.value = value }, { immediate: true })

function editPrompt(value) { promptEdited.value = true; customPrompt.value = value }
function resetPrompt() { promptEdited.value = false; customPrompt.value = prompt.value }

async function copyPrompt() {
  copied.value = false
  try {
    await navigator.clipboard.writeText(customPrompt.value)
    copied.value = true
  } catch {
    const area = document.querySelector('#generated-prompt')
    area?.focus()
    area?.select()
  }
}
</script>

<template>
  <div class="prompt-layout">
    <div class="form-grid">
      <label v-for="([key, label, placeholder, required]) in fields" :key="key" :class="{ 'field--wide': ['appearance', 'story'].includes(key) }">
        {{ label }} <span v-if="required" aria-hidden="true">*</span>
        <textarea v-if="['appearance', 'story'].includes(key)" :value="modelValue[key]" :placeholder="placeholder" :required="required" @input="update(key, $event.target.value)" />
        <input v-else :value="modelValue[key]" :placeholder="placeholder" :required="required" @input="update(key, $event.target.value)" />
      </label>
    </div>
    <div class="prompt-card">
      <div class="prompt-card__top"><strong>可修改的 AI 圖像 Prompt</strong><span>三姿態 · 3:1</span></div>
      <textarea id="generated-prompt" :value="customPrompt" aria-label="可修改的角色圖像 Prompt" @input="editPrompt($event.target.value)" />
      <div class="prompt-actions"><button class="button button--dark" type="button" @click="copyPrompt">{{ copied ? '已複製' : '複製 Prompt' }}</button><button class="text-button" type="button" @click="resetPrompt">依欄位重新產生</button></div>
      <p>請使用符合年齡及校方規定的外部 AI 工具；沒有帳號或額度時，可直接使用下一步的示範圖集。</p>
    </div>
  </div>
</template>
