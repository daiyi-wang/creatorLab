<script setup>
const props = defineProps({ lines: { type: Object, required: true }, speechLang: { type: Object, required: true }, limits: { type: Object, required: true } })
const emit = defineEmits(['update:lines', 'update:speechLang'])
const scenes = [
  ['greeting', '1 · 登場', '先讓角色打招呼。'],
  ['story', '2 · 文化故事', '分享一個具體觀察，不要概括所有台灣人。'],
  ['ending', '3 · 道別', '留下一句祝福；可以試試簡短英文。'],
]

function setLine(key, value) { emit('update:lines', { ...props.lines, [key]: value }) }
function setLang(key, value) { emit('update:speechLang', { ...props.speechLang, [key]: value }) }
</script>

<template>
  <div class="script-grid">
    <article v-for="([key, title, hint]) in scenes" :key="key" class="script-card">
      <span class="eyebrow">{{ title }}</span>
      <p>{{ hint }}</p>
      <textarea :value="lines[key]" :maxlength="limits[key]" :aria-label="`${title}台詞`" @input="setLine(key, $event.target.value)" />
      <div class="script-card__meta">
        <span>{{ [...lines[key]].length }} / {{ limits[key] }} 字</span>
        <label>朗讀語言
          <select :value="speechLang[key]" @change="setLang(key, $event.target.value)">
            <option value="zh-TW">中文 zh-TW</option>
            <option value="en-US">英文 en-US</option>
          </select>
        </label>
      </div>
    </article>
  </div>
</template>
