<template>
  <k-layout>
    <template #header>LFVS 管理面板</template>

    <k-content>
      <!-- Tabs -->
      <div class="lfvs-tabs">
        <button class="lfvs-tab" :class="{ active: activeTab === 'uploaders' }" @click="activeTab = 'uploaders'">
          <span class="tab-icon">👤</span> UP 主管理
          <span class="tab-badge" v-if="uploaders.length">{{ uploaders.length }}</span>
        </button>
        <button class="lfvs-tab" :class="{ active: activeTab === 'videos' }" @click="activeTab = 'videos'">
          <span class="tab-icon">🎬</span> 视频管理
          <span class="tab-badge" v-if="videos.length">{{ videos.length }}</span>
        </button>
      </div>

      <!-- Uploaders Panel -->
      <div v-show="activeTab === 'uploaders'" class="lfvs-panel">
        <div class="lfvs-toolbar">
          <el-input v-model="newUploader.uid" placeholder="输入 UP 主 UID" class="toolbar-input" clearable />
          <el-select v-model="newUploader.platform" class="toolbar-select">
            <el-option value="bilibili" label="Bilibili" />
            <el-option value="youtube" label="YouTube" />
          </el-select>
          <el-button type="primary" @click="addUploader" :loading="uploaderLoading">
            <span v-if="!uploaderLoading">+ 添加 UP 主</span>
          </el-button>
          <div class="toolbar-spacer" />
          <el-select v-model="uploaderFilter.platform" placeholder="全部平台" clearable class="toolbar-select" @change="refreshData">
            <el-option value="bilibili" label="Bilibili" />
            <el-option value="youtube" label="YouTube" />
          </el-select>
          <el-input v-model="uploaderFilter.search" placeholder="搜索名称/UID..." clearable class="toolbar-input-sm" @input="onUploaderSearch" />
          <el-button @click="refreshData" :icon="RefreshIcon" circle title="刷新" />
        </div>

        <div class="lfvs-empty" v-if="filteredUploaders.length === 0 && !loading">
          <p>📭 暂无订阅的 UP 主</p>
          <p class="sub">在上方添加 UP 主 UID 开始追踪</p>
        </div>

        <el-table v-else :data="pagedUploaders" stripe style="width: 100%"
          :header-cell-style="{ background: 'var(--k-side-bg)', fontWeight: 600 }"
          :row-class-name="(r: any) => r.row.isSubscribed ? '' : 'row-paused'">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column prop="uid" label="UID" min-width="180" show-overflow-tooltip />
          <el-table-column prop="name" label="名称" min-width="160" show-overflow-tooltip />
          <el-table-column prop="platform" label="平台" width="100">
            <template #default="{ row }">
              <span class="platform-tag" :class="row.platform">{{ row.platform }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <span :class="row.isSubscribed ? 'status-active' : 'status-paused'">
                {{ row.isSubscribed ? '追踪中' : '已暂停' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button size="small" text @click="toggleUploaderSub(row)">
                {{ row.isSubscribed ? '⏸ 暂停' : '▶ 恢复' }}
              </el-button>
              <el-button type="danger" size="small" text @click="deleteUploader(row.id)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="lfvs-pagination" v-if="filteredUploaders.length > uploaderPageSize">
          <el-pagination v-model:current-page="uploaderPage" :page-size="uploaderPageSize"
            :total="filteredUploaders.length" layout="prev, pager, next, total" small />
        </div>
      </div>

      <!-- Videos Panel -->
      <div v-show="activeTab === 'videos'" class="lfvs-panel">
        <div class="lfvs-toolbar">
          <el-input v-model="newVideo.videoId" placeholder="输入视频 ID (BV号/YouTube ID)" class="toolbar-input" clearable />
          <el-select v-model="newVideo.platform" class="toolbar-select">
            <el-option value="bilibili" label="Bilibili" />
            <el-option value="youtube" label="YouTube" />
          </el-select>
          <el-button type="primary" @click="addVideo" :loading="videoLoading">
            <span v-if="!videoLoading">+ 录入视频</span>
          </el-button>
          <div class="toolbar-spacer" />
          <el-select v-model="videoFilter.platform" placeholder="全部平台" clearable class="toolbar-select" @change="refreshData">
            <el-option value="bilibili" label="Bilibili" />
            <el-option value="youtube" label="YouTube" />
          </el-select>
          <el-input v-model="videoFilter.search" placeholder="搜索标题/ID..." clearable class="toolbar-input-sm" @input="onVideoSearch" />
          <el-button @click="refreshData" :icon="RefreshIcon" circle title="刷新" />
        </div>

        <div class="lfvs-empty" v-if="filteredVideos.length === 0 && !loading">
          <p>📭 暂无追踪的视频</p>
          <p class="sub">在上方添加视频 ID 或通过 UP 主自动发现</p>
        </div>

        <el-table v-else :data="pagedVideos" stripe style="width: 100%"
          :header-cell-style="{ background: 'var(--k-side-bg)', fontWeight: 600 }"
          :row-class-name="(r: any) => r.row.isSubscribed ? '' : 'row-paused'">
          <el-table-column label="封面" width="100">
            <template #default="{ row }">
              <img v-if="row.pic" :src="row.pic" class="video-thumb" />
              <span v-else class="no-pic">无封面</span>
            </template>
          </el-table-column>
          <el-table-column prop="videoId" label="视频 ID" min-width="140" show-overflow-tooltip />
          <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
          <el-table-column prop="uploaderName" label="UP主" width="130" show-overflow-tooltip />
          <el-table-column label="播放量" width="110">
            <template #default="{ row }">{{ formatNumber(row.currentView) }}</template>
          </el-table-column>
          <el-table-column label="平台" width="100">
            <template #default="{ row }">
              <span class="platform-tag" :class="row.platform">{{ row.platform }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <span :class="row.isSubscribed ? 'status-active' : 'status-paused'">
                {{ row.isSubscribed ? '追踪中' : '已暂停' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }">
              <el-button size="small" text @click="toggleVideoSub(row)">
                {{ row.isSubscribed ? '⏸ 暂停' : '▶ 恢复' }}
              </el-button>
              <el-button size="small" text @click="showHistory(row)">📊 历史</el-button>
              <el-button type="danger" size="small" text @click="deleteVideo(row.id)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="lfvs-pagination" v-if="filteredVideos.length > videoPageSize">
          <el-pagination v-model:current-page="videoPage" :page-size="videoPageSize"
            :total="filteredVideos.length" layout="prev, pager, next, total" small />
        </div>
      </div>

      <!-- History Dialog -->
      <el-dialog v-model="historyModal.show" :title="`📊 数据历史 — ${historyModal.title}`" width="750px" destroy-on-close>
        <!-- Trend Chart -->
        <div class="trend-chart" v-if="chartData.length > 1">
          <div class="chart-header">
            <span class="chart-label">播放量趋势</span>
            <span class="chart-range">{{ formatNumber(chartMin) }} — {{ formatNumber(chartMax) }}</span>
          </div>
          <svg class="chart-svg" :viewBox="`0 0 ${chartW} ${chartH}`" preserveAspectRatio="none">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--k-color-primary, #409eff)" stop-opacity="0.25" />
                <stop offset="100%" stop-color="var(--k-color-primary, #409eff)" stop-opacity="0.02" />
              </linearGradient>
            </defs>
            <polygon :points="areaPoints" fill="url(#areaGrad)" />
            <polyline :points="linePoints" fill="none" stroke="var(--k-color-primary, #409eff)" stroke-width="2" vector-effect="non-scaling-stroke" />
          </svg>
          <div class="chart-time-axis">
            <span>{{ chartData.length > 0 ? formatTime(chartData[0].timestamp) : '' }}</span>
            <span>{{ chartData.length > 0 ? formatTime(chartData[chartData.length - 1].timestamp) : '' }}</span>
          </div>
        </div>

        <el-table :data="historyModal.data" stripe max-height="400" size="small">
          <el-table-column label="时间" width="170">
            <template #default="{ row }">{{ formatTime(row.timestamp) }}</template>
          </el-table-column>
          <el-table-column prop="view" label="播放" width="100">
            <template #default="{ row }">{{ formatNumber(row.view) }}</template>
          </el-table-column>
          <el-table-column prop="like" label="点赞" width="90">
            <template #default="{ row }">{{ formatNumber(row.like) }}</template>
          </el-table-column>
          <el-table-column prop="coin" label="投币" width="90">
            <template #default="{ row }">{{ formatNumber(row.coin) }}</template>
          </el-table-column>
          <el-table-column prop="danmaku" label="弹幕" width="90">
            <template #default="{ row }">{{ formatNumber(row.danmaku) }}</template>
          </el-table-column>
          <el-table-column prop="favorite" label="收藏" width="90">
            <template #default="{ row }">{{ formatNumber(row.favorite) }}</template>
          </el-table-column>
        </el-table>
      </el-dialog>
    </k-content>
  </k-layout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue'
import { send } from '@cordisjs/client'

const RefreshIcon = {
  render: () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1024 1024', width: '1em', height: '1em' }, [
    h('path', { fill: 'currentColor', d: 'M771.776 794.88A384 384 0 0 1 128 512h64a320 320 0 0 0 555.712 216.448H654.72a32 32 0 1 1 0-64h149.056a32 32 0 0 1 32 32v148.928a32 32 0 1 1-64 0v-50.56zM276.288 229.12A384 384 0 0 1 896 512h-64a320 320 0 0 0-555.776-216.384H369.28a32 32 0 0 1 0 64H220.16a32 32 0 0 1-32-32V178.688a32 32 0 0 1 64 0v50.432z' })
  ])
}

const activeTab = ref<'uploaders' | 'videos'>('uploaders')
const loading = ref(false)
const uploaderLoading = ref(false)
const videoLoading = ref(false)

const uploaders = ref<any[]>([])
const videos = ref<any[]>([])

const newUploader = ref({ uid: '', platform: 'bilibili' })
const newVideo = ref({ videoId: '', platform: 'bilibili' })

const uploaderFilter = ref({ platform: '', search: '' })
const videoFilter = ref({ platform: '', search: '' })

const historyModal = ref({ show: false, title: '', data: [] as any[] })

// Pagination
const uploaderPage = ref(1)
const uploaderPageSize = 20
const videoPage = ref(1)
const videoPageSize = 20

// Filtered data
const filteredUploaders = computed(() => uploaders.value)
const filteredVideos = computed(() => videos.value)

const pagedUploaders = computed(() => {
  const start = (uploaderPage.value - 1) * uploaderPageSize
  return filteredUploaders.value.slice(start, start + uploaderPageSize)
})

const pagedVideos = computed(() => {
  const start = (videoPage.value - 1) * videoPageSize
  return filteredVideos.value.slice(start, start + videoPageSize)
})

// Chart
const chartW = 700
const chartH = 180

const chartData = computed(() => {
  return [...historyModal.value.data].reverse()
})

const chartMin = computed(() => {
  if (chartData.value.length === 0) return 0
  return Math.min(...chartData.value.map((d: any) => d.view))
})

const chartMax = computed(() => {
  if (chartData.value.length === 0) return 0
  return Math.max(...chartData.value.map((d: any) => d.view))
})

const linePoints = computed(() => {
  const data = chartData.value
  if (data.length < 2) return ''
  const range = chartMax.value - chartMin.value || 1
  const pad = 4
  return data.map((d: any, i: number) => {
    const x = (i / (data.length - 1)) * chartW
    const y = pad + (1 - (d.view - chartMin.value) / range) * (chartH - pad * 2)
    return `${x},${y}`
  }).join(' ')
})

const areaPoints = computed(() => {
  if (!linePoints.value) return ''
  return `0,${chartH} ${linePoints.value} ${chartW},${chartH}`
})

// Helpers
const formatNumber = (n: number) => {
  if (n == null) return '-'
  return n.toLocaleString()
}

const formatTime = (t: any) => {
  if (!t) return '-'
  return new Date(t).toLocaleString()
}

let searchDebounce: any = null
const onUploaderSearch = () => {
  clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => refreshData(), 300)
}
const onVideoSearch = () => {
  clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => refreshData(), 300)
}

const refreshData = async () => {
  loading.value = true
  try {
    const uParams: any = {}
    if (uploaderFilter.value.platform) uParams.platform = uploaderFilter.value.platform
    if (uploaderFilter.value.search) uParams.search = uploaderFilter.value.search

    const vParams: any = {}
    if (videoFilter.value.platform) vParams.platform = videoFilter.value.platform
    if (videoFilter.value.search) vParams.search = videoFilter.value.search

    uploaders.value = await send('lfvs/get-uploaders', Object.keys(uParams).length ? uParams : undefined)
    videos.value = await send('lfvs/get-videos', Object.keys(vParams).length ? vParams : undefined)
  } finally {
    loading.value = false
  }
}

const addUploader = async () => {
  if (!newUploader.value.uid) return
  uploaderLoading.value = true
  try {
    await send('lfvs/add-uploader', { ...newUploader.value })
    newUploader.value.uid = ''
    await refreshData()
  } catch (e: any) {
    ;(window as any).ElMessage?.error?.(e.message || '添加失败')
  } finally {
    uploaderLoading.value = false
  }
}

const deleteUploader = async (id: number) => {
  try {
    await (window as any).ElMessageBox?.confirm?.('确认删除此 UP 主？', '确认', { type: 'warning' })
    await send('lfvs/delete-uploader', id)
    await refreshData()
  } catch {}
}

const toggleUploaderSub = async (row: any) => {
  try {
    const res = await send('lfvs/toggle-uploader-subscription', row.id)
    row.isSubscribed = res.isSubscribed
  } catch (e: any) {
    ;(window as any).ElMessage?.error?.(e.message || '操作失败')
  }
}

const addVideo = async () => {
  if (!newVideo.value.videoId) return
  videoLoading.value = true
  try {
    await send('lfvs/add-video', {
      videoId: newVideo.value.videoId,
      platform: newVideo.value.platform,
      uploaderId: 0
    })
    newVideo.value.videoId = ''
    await refreshData()
  } catch (e: any) {
    ;(window as any).ElMessage?.error?.(e.message || '添加失败')
  } finally {
    videoLoading.value = false
  }
}

const deleteVideo = async (id: number) => {
  try {
    await (window as any).ElMessageBox?.confirm?.('确认删除此视频？相关的历史记录也会一并删除。', '确认', { type: 'warning' })
    await send('lfvs/delete-video', id)
    await refreshData()
  } catch {}
}

const toggleVideoSub = async (row: any) => {
  try {
    const res = await send('lfvs/toggle-video-subscription', row.id)
    row.isSubscribed = res.isSubscribed
  } catch (e: any) {
    ;(window as any).ElMessage?.error?.(e.message || '操作失败')
  }
}

const showHistory = async (video: any) => {
  historyModal.value.title = video.title || video.videoId
  historyModal.value.data = await send('lfvs/get-history', video.videoId)
  historyModal.value.show = true
}

onMounted(() => {
  refreshData()
})
</script>

<style scoped>
/* Tabs */
.lfvs-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
  border-bottom: 2px solid var(--k-color-divider, rgba(127,127,127,.15));
  padding-bottom: 0;
}

.lfvs-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  color: var(--k-color-text-light, #999);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.25s;
}

.lfvs-tab:hover { color: var(--k-color-primary, #409eff); }
.lfvs-tab.active {
  color: var(--k-color-primary, #409eff);
  border-bottom-color: var(--k-color-primary, #409eff);
  font-weight: 600;
}

.tab-icon { font-size: 16px; }
.tab-badge {
  background: var(--k-color-primary, #409eff);
  color: #fff;
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 10px;
  font-weight: 600;
  min-width: 18px;
  text-align: center;
}

/* Toolbar */
.lfvs-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.toolbar-input { width: 240px; }
.toolbar-input-sm { width: 150px; }
.toolbar-select { width: 120px; }
.toolbar-spacer { flex: 1; min-width: 8px; }

/* Panel */
.lfvs-panel { animation: lfvs-fade-in 0.2s ease; }
@keyframes lfvs-fade-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Empty state */
.lfvs-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--k-color-text-light, #999);
}
.lfvs-empty p { margin: 0; font-size: 16px; }
.lfvs-empty .sub { font-size: 13px; margin-top: 6px; opacity: 0.7; }

/* Platform tags */
.platform-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.platform-tag.bilibili { background: rgba(251, 114, 153, 0.15); color: #fb7299; }
.platform-tag.youtube { background: rgba(255, 0, 0, 0.1); color: #ff4444; }

/* Status */
.status-active { color: var(--k-color-success, #67c23a); font-size: 12px; font-weight: 600; }
.status-paused { color: var(--k-color-text-light, #999); font-size: 12px; font-style: italic; }

/* Paused row */
:deep(.row-paused) { opacity: 0.55; }

/* Video thumbnail */
.video-thumb {
  width: 80px;
  height: 50px;
  object-fit: cover;
  border-radius: 4px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.no-pic {
  display: inline-block;
  width: 80px;
  height: 50px;
  line-height: 50px;
  text-align: center;
  font-size: 11px;
  color: var(--k-color-text-light, #999);
  background: var(--k-side-bg, rgba(127,127,127,.08));
  border-radius: 4px;
}

/* Pagination */
.lfvs-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 16px 0 4px;
}

/* Trend Chart */
.trend-chart {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--k-side-bg, rgba(127,127,127,.06));
  border-radius: 8px;
}
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.chart-label { font-size: 13px; font-weight: 600; color: var(--k-color-text, #333); }
.chart-range { font-size: 11px; color: var(--k-color-text-light, #999); }
.chart-svg { width: 100%; height: 160px; display: block; }
.chart-time-axis {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--k-color-text-light, #999);
  margin-top: 4px;
}
</style>
