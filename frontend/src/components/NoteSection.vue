<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiError } from '../api/client'
import { createNote, deleteNote, type SharedNote } from '../api/notes'
import { formatTime } from '../datetime'

const props = defineProps<{
  notes: SharedNote[]
  today: string
  /** 목록을 불러오지 못했을 때의 메시지 */
  loadError: string
  /** 지금까지 쓰인 분류. 필터와 등록 폼의 추천에 쓴다 */
  categories: string[]
}>()
const emit = defineEmits<{ created: [note: SharedNote]; removed: [note: SharedNote] }>()
/** 분류 필터. null이면 전체. 바뀌면 대시보드가 목록을 다시 불러온다 */
const filter = defineModel<string | null>('category', { required: true })

const formOpen = ref(false)
const title = ref('')
const content = ref('')
const category = ref('')
const submitting = ref(false)
/** 삭제 요청을 보내는 중인 공유사항 id. 중복 클릭을 막는다 */
const pending = ref(new Set<number>())
const errorMessage = ref('')
const notice = ref('')

// 필터로 고른 분류가 삭제 등으로 목록에서 빠져도 선택지에는 남겨 둔다
const filterOptions = computed(() =>
  filter.value === null || props.categories.includes(filter.value) ? props.categories : [...props.categories, filter.value],
)

// 서버는 분류를 앞뒤 공백까지 구분한다. 공백이 붙은 분류가 같은 이름처럼 보이지 않게 따옴표로 감싼다
function categoryLabel(name: string) {
  return name.trim() === name ? name : `"${name}"`
}

function toMessage(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

function openForm() {
  errorMessage.value = ''
  notice.value = ''
  // 분류를 골라 보고 있었다면 그 분류로 쓰는 경우가 많다
  if (filter.value !== null && !category.value) category.value = filter.value
  formOpen.value = true
}

async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  // textarea는 pattern을 지원하지 않아 공백만 입력한 경우를 여기서 막는다
  if (!content.value.trim()) {
    errorMessage.value = '내용을 입력해 주세요.'
    return
  }
  submitting.value = true
  try {
    const note = await createNote({
      title: title.value.trim(),
      content: content.value.trim(),
      category: category.value.trim(),
    })
    emit('created', note)
    if (filter.value !== null && filter.value !== note.category) {
      notice.value = `'${note.category}' 분류로 등록했습니다. 지금은 '${filter.value}'만 보고 있습니다.`
    }
    // 같은 분류로 연달아 쓰는 경우가 많아 분류는 남겨둔다
    title.value = ''
    content.value = ''
    formOpen.value = false
  } catch (e) {
    errorMessage.value = toMessage(e, '공유사항을 등록하지 못했습니다.')
  } finally {
    submitting.value = false
  }
}

async function remove(note: SharedNote) {
  if (pending.value.has(note.id)) return
  if (!confirm(`'${note.title}'을(를) 삭제할까요?`)) return
  errorMessage.value = ''
  notice.value = ''
  pending.value.add(note.id)
  try {
    await deleteNote(note.id)
    emit('removed', note)
  } catch (e) {
    errorMessage.value = toMessage(e, '삭제하지 못했습니다.')
    // 그사이 누군가 삭제했다면 목록에 남겨둘 이유가 없다
    if (e instanceof ApiError && e.code === 'NOTE_NOT_FOUND') emit('removed', note)
  } finally {
    pending.value.delete(note.id)
  }
}
</script>

<template>
  <section>
    <div class="heading">
      <h2>공유사항 {{ notes.length }}</h2>
      <button v-if="!formOpen" type="button" @click="openForm">공유사항 등록</button>
    </div>

    <select v-model="filter" class="filter" aria-label="분류 필터">
      <option :value="null">모든 분류</option>
      <option v-for="name in filterOptions" :key="name" :value="name">{{ categoryLabel(name) }}</option>
    </select>

    <form v-if="formOpen" @submit.prevent="submit">
      <input
        v-model="category"
        aria-label="분류"
        placeholder="분류 (예: 부탁)"
        list="note-categories"
        maxlength="50"
        required
        pattern=".*\S.*"
        title="내용을 입력해 주세요."
      />
      <datalist id="note-categories">
        <option v-for="name in categories" :key="name" :value="name" />
      </datalist>
      <input
        v-model="title"
        aria-label="제목"
        placeholder="제목"
        maxlength="100"
        required
        pattern=".*\S.*"
        title="내용을 입력해 주세요."
      />
      <textarea v-model="content" aria-label="내용" placeholder="내용" maxlength="5000" rows="4" required />
      <div class="row">
        <button type="button" @click="formOpen = false">취소</button>
        <button type="submit" :disabled="submitting">{{ submitting ? '등록 중…' : '등록' }}</button>
      </div>
    </form>

    <p v-if="loadError" class="alert" role="alert">{{ loadError }}</p>
    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <p v-if="!notes.length && !loadError">{{ filter === null ? '공유사항이 없습니다.' : '이 분류의 공유사항이 없습니다.' }}</p>
    <ul v-else-if="notes.length">
      <li v-for="note in notes" :key="note.id">
        <div class="info">
          <strong><span class="category">{{ note.category }}</span> {{ note.title }}</strong>
          <p class="content">{{ note.content }}</p>
          <span class="meta">{{ formatTime(note.createdAt, today) }}</span>
        </div>
        <button type="button" class="danger" :disabled="pending.has(note.id)" @click="remove(note)">삭제</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.row {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

input,
textarea,
select,
button {
  font: inherit;
  font-size: 15px;
  padding: 6px 10px;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
}

textarea {
  resize: vertical;
}

button {
  cursor: pointer;
  white-space: nowrap;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.filter {
  width: 100%;
  margin-bottom: 12px;
}

.notice {
  margin-bottom: 12px;
  font-size: 15px;
  color: var(--accent);
}

.danger {
  color: light-dark(#c62828, #ff8a80);
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
  font-size: 15px;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-grow: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

strong {
  color: var(--text-h);
  font-weight: 500;
}

.category {
  color: var(--accent);
}

/* 줄바꿈은 살리되, 긴 글은 다섯 줄까지만 보여준다 */
.content {
  white-space: pre-wrap;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 5;
  line-clamp: 5;
  overflow: hidden;
}

.meta {
  font-size: 13px;
}

.alert {
  margin-bottom: 12px;
  font-size: 15px;
  color: light-dark(#c62828, #ff8a80);
}
</style>
