<template>
  <div class="lfvs-webui">
    <h1>LFVS 测试面板</h1>

    <div class="card">
      <h2>UP主管理 (Uploaders)</h2>
      <div class="flex">
        <input v-model="newUploader.uid" placeholder="输入 UP主 UID" />
        <select v-model="newUploader.platform">
          <option value="bilibili">Bilibili</option>
          <option value="youtube">YouTube</option>
        </select>
        <button class="btn" @click="addUploader">添加 UP主</button>
      </div>
      <table class="table">
        <thead><tr><th>ID</th><th>UID</th><th>名称</th><th>平台</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="up in uploaders" :key="up.id">
            <td>{{ up.id }}</td>
            <td>{{ up.uid }}</td>
            <td>{{ up.name }}</td>
            <td>{{ up.platform }}</td>
            <td><button class="btn danger" @click="deleteUploader(up.id)">删除</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>视频管理 (Videos)</h2>
      <div class="flex">
        <input v-model="newVideo.videoId" placeholder="输入视频 ID" />
        <input v-model="newVideo.uploaderId" placeholder="UP主内部ID (可选)" type="number" style="width: 140px;" />
        <select v-model="newVideo.platform">
          <option value="bilibili">Bilibili</option>
          <option value="youtube">YouTube</option>
        </select>
        <button class="btn" @click="addVideo">录入视频</button>
      </div>
      <table class="table">
        <thead><tr><th>封面</th><th>视频 ID</th><th>标题</th><th>播放量</th><th>平台</th><th>下次更新</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="v in videos" :key="v.id">
            <td><img :src="v.pic" class="pic" v-if="v.pic" /></td>
            <td>{{ v.videoId }}</td>
            <td>{{ v.title }}</td>
            <td>{{ v.currentView }}</td>
            <td>{{ v.platform }}</td>
            <td>{{ new Date(v.nextUpdateAt).toLocaleString() }}</td>
            <td>
              <button class="btn" @click="showHistory(v.id)">历史</button>
              <button class="btn danger" style="margin-left:5px;" @click="deleteVideo(v.id)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- History Modal -->
    <div class="modal-overlay" v-if="historyModal.show" @click.self="historyModal.show = false">
      <div class="modal">
        <div class="modal-header">
          <h2>视频历史数据 (ID: {{ historyModal.videoId }})</h2>
          <button class="btn" @click="historyModal.show = false">关闭</button>
        </div>
        <table class="table">
          <thead><tr><th>时间</th><th>播放</th><th>点赞</th><th>投币</th><th>弹幕</th><th>收藏</th></tr></thead>
          <tbody>
            <tr v-for="row in historyModal.data" :key="row.id">
              <td>{{ new Date(row.timestamp).toLocaleString() }}</td>
              <td>{{ row.view }}</td>
              <td>{{ row.like }}</td>
              <td>{{ row.coin }}</td>
              <td>{{ row.danmaku }}</td>
              <td>{{ row.favorite }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { send } from '@cordisjs/client'

const uploaders = ref<any[]>([])
const videos = ref<any[]>([])

const newUploader = ref({ uid: '', platform: 'bilibili' })
const newVideo = ref({ videoId: '', platform: 'bilibili', uploaderId: '' })

const historyModal = ref({ show: false, videoId: null as number | null, data: [] as any[] })

const refreshData = async () => {
  uploaders.value = await send('lfvs/get-uploaders')
  videos.value = await send('lfvs/get-videos')
}

const addUploader = async () => {
  if (!newUploader.value.uid) return
  await send('lfvs/add-uploader', { ...newUploader.value })
  newUploader.value.uid = ''
  await refreshData()
}

const deleteUploader = async (id: number) => {
  if (confirm('确认删除此UP主？')) {
    await send('lfvs/delete-uploader', id)
    await refreshData()
  }
}

const addVideo = async () => {
  if (!newVideo.value.videoId) return
  await send('lfvs/add-video', {
    videoId: newVideo.value.videoId,
    platform: newVideo.value.platform,
    uploaderId: newVideo.value.uploaderId ? parseInt(newVideo.value.uploaderId) : 0
  })
  newVideo.value.videoId = ''
  await refreshData()
}

const deleteVideo = async (id: number) => {
  if (confirm('确认删除此视频？相关的历史记录也会被删除')) {
    await send('lfvs/delete-video', id)
    await refreshData()
  }
}

const showHistory = async (id: number) => {
  historyModal.value.videoId = id
  historyModal.value.data = await send('lfvs/get-history', id.toString())
  historyModal.value.show = true
}

onMounted(() => {
  refreshData()
})
</script>

<style scoped>
.lfvs-webui {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}
.card {
  background: var(--bg);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
.flex {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 15px;
}
input, select {
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  color: var(--fg);
}
.btn {
  padding: 8px 12px;
  background: var(--primary);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: opacity 0.2s;
}
.btn:hover {
  opacity: 0.8;
}
.btn.danger {
  background: var(--error);
}
.table {
  width: 100%;
  border-collapse: collapse;
}
.table th, .table td {
  text-align: left;
  padding: 12px;
  border-bottom: 1px solid var(--border);
}
.table th {
  background: var(--bg-hover);
}
.pic {
  width: 80px;
  height: 50px;
  object-fit: cover;
  border-radius: 4px;
}
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 100;
}
.modal {
  background: var(--bg);
  padding: 20px;
  border-radius: 8px;
  width: 80%;
  max-width: 800px;
  max-height: 80vh;
  overflow-y: auto;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
</style>
