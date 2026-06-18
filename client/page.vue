<template>
  <k-layout>
    <template #header>
      <div class="lfvs-header">
        <div>
          <div class="lfvs-eyebrow">LFVS Video System</div>
          <div class="lfvs-title-row">
            <h1>LFVS 控制台</h1>
            <span class="lfvs-live-dot" :class="{ active: !loading }"></span>
          </div>
          <p class="lfvs-subtitle">集中管理追踪对象、快速录入视频，并查看播放走势。</p>
        </div>
      </div>
    </template>

    <k-content>
      <div class="lfvs-shell">
        <section class="page-toolbar">
          <section class="workspace-switcher">
            <button class="switch-pill" :class="{ active: activeTab === 'uploaders' }" @click="activeTab = 'uploaders'">
              <span class="pill-title">UP 主工作区</span>
              <span class="pill-meta">{{ uploaders.length }} 条记录</span>
            </button>
            <button class="switch-pill" :class="{ active: activeTab === 'videos' }" @click="activeTab = 'videos'">
              <span class="pill-title">视频工作区</span>
              <span class="pill-meta">{{ videos.length }} 条记录</span>
            </button>
          </section>

          <el-button @click="refreshData" :icon="RefreshIcon" :loading="loading">
            刷新数据
          </el-button>
        </section>

        <section class="lfvs-overview">
          <div class="stat-card stat-primary">
            <span class="stat-label">追踪总量</span>
            <strong class="stat-value">{{ summary.totalTracked }}</strong>
            <span class="stat-note">UP 主与视频总和</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">UP 主</span>
            <strong class="stat-value">{{ summary.uploaders }}</strong>
            <span class="stat-note">{{ summary.activeUploaders }} 位正在追踪</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">视频</span>
            <strong class="stat-value">{{ summary.videos }}</strong>
            <span class="stat-note">{{ summary.activeVideos }} 条正在追踪</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">总播放量</span>
            <strong class="stat-value">{{ compactNumber(summary.totalViews) }}</strong>
            <span class="stat-note">当前累计播放</span>
          </div>
          <div class="stat-card bilibili">
            <span class="stat-label">Bilibili</span>
            <strong class="stat-value">{{ platformSummary.bilibili.videos }}</strong>
            <span class="stat-note">{{ platformSummary.bilibili.uploaders }} 位 UP 主</span>
          </div>
          <div class="stat-card youtube">
            <span class="stat-label">YouTube</span>
            <strong class="stat-value">{{ platformSummary.youtube.videos }}</strong>
            <span class="stat-note">{{ platformSummary.youtube.uploaders }} 个频道</span>
          </div>
        </section>

        <section v-if="activeTab === 'uploaders'" class="workspace-stack">
          <div class="control-grid">
            <div class="panel-card add-card">
              <div class="panel-head compact">
                <div>
                  <div class="panel-kicker">录入</div>
                  <h3>添加追踪 UP 主</h3>
                </div>
              </div>
              <div class="form-row">
                <el-input v-model="newUploader.uid" placeholder="输入 B 站 UID 或 YouTube Channel ID" clearable class="grow" />
                <el-select v-model="newUploader.platform" class="platform-field">
                  <el-option value="bilibili" label="Bilibili" />
                  <el-option value="youtube" label="YouTube" />
                </el-select>
                <el-button type="primary" :loading="uploaderLoading" @click="addUploader">添加到追踪列表</el-button>
              </div>
            </div>

            <div class="panel-card filter-card slim">
              <div class="panel-head compact">
                <div>
                  <div class="panel-kicker">筛选</div>
                  <h3>定位目标</h3>
                </div>
              </div>
              <div class="filter-inline two-cols">
                <el-select v-model="uploaderFilter.platform" placeholder="全部平台" clearable @change="refreshData">
                  <el-option value="bilibili" label="Bilibili" />
                  <el-option value="youtube" label="YouTube" />
                </el-select>
                <el-input v-model="uploaderFilter.search" placeholder="搜索名称 / UID" clearable @input="onUploaderSearch" />
              </div>
            </div>
          </div>

          <div class="panel-card table-card full-width">
            <div class="panel-head table-head">
              <div>
                <div class="panel-kicker">UP 主列表</div>
                <h3>订阅与频道管理</h3>
              </div>
              <div class="table-head-meta">结果 {{ filteredUploaders.length }} 条，暂停 {{ summary.pausedUploaders }} 条</div>
            </div>

            <div class="lfvs-empty dense" v-if="filteredUploaders.length === 0 && !loading">
              <p>还没有任何 UP 主正在这里排队。</p>
              <p class="sub">先录入一个 UID，系统就会开始维护这个追踪源。</p>
            </div>

            <el-table
              v-else
              :data="pagedUploaders"
              stripe
              style="width: 100%"
              :header-cell-style="tableHeaderStyle"
              :row-class-name="(r: any) => r.row.isSubscribed ? '' : 'row-paused'"
            >
              <el-table-column label="目标" min-width="320">
                <template #default="{ row }">
                  <div class="entity-cell">
                    <div class="entity-main">
                      <strong>{{ row.name }}</strong>
                      <span class="entity-id">{{ row.uid }}</span>
                    </div>
                    <span class="platform-tag" :class="row.platform">{{ row.platform }}</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="110">
                <template #default="{ row }">
                  <span :class="row.isSubscribed ? 'status-active' : 'status-paused'">
                    {{ row.isSubscribed ? '追踪中' : '已暂停' }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column prop="id" label="记录 ID" width="90" />
              <el-table-column label="操作" width="170" fixed="right">
                <template #default="{ row }">
                  <el-button size="small" text @click="toggleUploaderSub(row)">
                    {{ row.isSubscribed ? '暂停' : '恢复' }}
                  </el-button>
                  <el-button type="danger" size="small" text @click="deleteUploader(row.id)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>

            <div class="lfvs-pagination" v-if="filteredUploaders.length > uploaderPageSize">
              <el-pagination
                v-model:current-page="uploaderPage"
                :page-size="uploaderPageSize"
                :total="filteredUploaders.length"
                layout="prev, pager, next, total"
                small
              />
            </div>
          </div>
        </section>

        <section v-else class="workspace-stack">
          <div class="control-grid">
            <div class="panel-card add-card">
              <div class="panel-head compact">
                <div>
                  <div class="panel-kicker">录入</div>
                  <h3>添加单个视频</h3>
                </div>
              </div>
              <div class="form-row">
                <el-input v-model="newVideo.videoId" placeholder="输入 BV 号或 YouTube Video ID" clearable class="grow" />
                <el-select v-model="newVideo.platform" class="platform-field">
                  <el-option value="bilibili" label="Bilibili" />
                  <el-option value="youtube" label="YouTube" />
                </el-select>
                <el-button type="primary" :loading="videoLoading" @click="addVideo">录入视频</el-button>
              </div>
            </div>

            <div class="panel-card filter-card slim">
              <div class="panel-head compact">
                <div>
                  <div class="panel-kicker">筛选</div>
                  <h3>视频视图</h3>
                </div>
              </div>
              <div class="filter-inline two-cols">
                <el-select v-model="videoFilter.platform" placeholder="全部平台" clearable @change="refreshData">
                  <el-option value="bilibili" label="Bilibili" />
                  <el-option value="youtube" label="YouTube" />
                </el-select>
                <el-input v-model="videoFilter.search" placeholder="搜索标题 / ID" clearable @input="onVideoSearch" />
              </div>
            </div>
          </div>

          <div class="panel-card table-card full-width">
              <div class="panel-head table-head">
                <div>
                  <div class="panel-kicker">视频库</div>
                  <h3>追踪队列总表</h3>
                </div>
                <div class="table-head-meta">当前共 {{ filteredVideos.length }} 条，支持暂停、删除与历史查看</div>
              </div>

              <div class="lfvs-empty dense" v-if="filteredVideos.length === 0 && !loading">
                <p>这里还没有视频条目。</p>
                <p class="sub">可以直接录入视频，也可以先录入 UP 主让系统自动发现新稿件。</p>
              </div>

              <el-table
                v-else
                :data="pagedVideos"
                stripe
                style="width: 100%"
                :header-cell-style="tableHeaderStyle"
                :row-class-name="(r: any) => r.row.isSubscribed ? '' : 'row-paused'"
              >
                <el-table-column label="视频" min-width="360">
                  <template #default="{ row }">
                    <div class="video-cell">
                      <img v-if="row.pic" :src="row.pic" class="video-thumb" />
                      <div v-else class="no-pic">NO IMAGE</div>
                      <div class="video-meta">
                        <strong>{{ row.title || row.videoId }}</strong>
                        <div class="video-subline">
                          <span>{{ row.videoId }}</span>
                          <span v-if="row.uploaderName">{{ row.uploaderName }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="平台" width="100">
                  <template #default="{ row }">
                    <span class="platform-tag" :class="row.platform">{{ row.platform }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="播放量" width="120">
                  <template #default="{ row }">
                    <span class="metric-value">{{ compactNumber(row.currentView) }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="状态" width="110">
                  <template #default="{ row }">
                    <span :class="row.isSubscribed ? 'status-active' : 'status-paused'">
                      {{ row.isSubscribed ? '追踪中' : '已暂停' }}
                    </span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="220" fixed="right">
                  <template #default="{ row }">
                    <el-button size="small" text @click="toggleUploaderSub(row)">
                      {{ row.isSubscribed ? '暂停' : '恢复' }}
                    </el-button>
                    <el-button size="small" text @click="showHistory(row)">历史</el-button>
                    <el-button type="danger" size="small" text @click="deleteVideo(row.id)">删除</el-button>
                  </template>
                </el-table-column>
              </el-table>

              <div class="lfvs-pagination" v-if="filteredVideos.length > videoPageSize">
                <el-pagination
                  v-model:current-page="videoPage"
                  :page-size="videoPageSize"
                  :total="filteredVideos.length"
                  layout="prev, pager, next, total"
                  small
                />
              </div>
            </div>
        </section>

        <el-dialog
          v-model="historyModal.show"
          :title="historyModal.title || '播放历史'"
          width="820px"
          destroy-on-close
          class="history-dialog"
        >
          <div class="history-shell">
            <div class="history-overview">
              <div>
                <span>记录数</span>
                <strong>{{ historyModal.data.length }}</strong>
              </div>
              <div>
                <span>峰值播放</span>
                <strong>{{ formatNumber(chartMax) }}</strong>
              </div>
              <div>
                <span>最低播放</span>
                <strong>{{ formatNumber(chartMin) }}</strong>
              </div>
            </div>

            <div class="trend-chart" v-if="chartData.length > 1">
              <div class="chart-header">
                <span class="chart-label">播放趋势</span>
                <span class="chart-range">{{ formatNumber(chartMin) }} - {{ formatNumber(chartMax) }}</span>
              </div>
              <svg class="chart-svg" :viewBox="`0 0 ${chartW} ${chartH}`" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--k-color-primary, #409eff)" stop-opacity="0.30" />
                    <stop offset="100%" stop-color="var(--k-color-primary, #409eff)" stop-opacity="0.03" />
                  </linearGradient>
                </defs>
                <polygon :points="areaPoints" fill="url(#areaGrad)" />
                <polyline :points="linePoints" fill="none" stroke="var(--k-color-primary, #409eff)" stroke-width="2.5" vector-effect="non-scaling-stroke" />
              </svg>
              <div class="chart-time-axis">
                <span>{{ chartData.length > 0 ? formatTime(chartData[0].timestamp) : '' }}</span>
                <span>{{ chartData.length > 0 ? formatTime(chartData[chartData.length - 1].timestamp) : '' }}</span>
              </div>
            </div>

            <el-table :data="historyModal.data" stripe max-height="420" size="small" :header-cell-style="tableHeaderStyle">
              <el-table-column label="时间" width="180">
                <template #default="{ row }">{{ formatTime(row.timestamp) }}</template>
              </el-table-column>
              <el-table-column prop="view" label="播放" width="120">
                <template #default="{ row }">{{ formatNumber(row.view) }}</template>
              </el-table-column>
              <el-table-column prop="like" label="点赞" width="100">
                <template #default="{ row }">{{ formatNumber(row.like) }}</template>
              </el-table-column>
              <el-table-column prop="coin" label="投币" width="100">
                <template #default="{ row }">{{ formatNumber(row.coin) }}</template>
              </el-table-column>
              <el-table-column prop="danmaku" label="弹幕" width="100">
                <template #default="{ row }">{{ formatNumber(row.danmaku) }}</template>
              </el-table-column>
              <el-table-column prop="favorite" label="收藏" width="100">
                <template #default="{ row }">{{ formatNumber(row.favorite) }}</template>
              </el-table-column>
            </el-table>
          </div>
        </el-dialog>
      </div>
    </k-content>
  </k-layout>
</template>

<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import { useRpc } from '@cordisjs/client'

const rpc = useRpc<any>()

const RefreshIcon = {
  render: () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1024 1024', width: '1em', height: '1em' }, [
    h('path', { fill: 'currentColor', d: 'M771.776 794.88A384 384 0 0 1 128 512h64a320 320 0 0 0 555.712 216.448H654.72a32 32 0 1 1 0-64h149.056a32 32 0 0 1 32 32v148.928a32 32 0 1 1-64 0v-50.56zM276.288 229.12A384 384 0 0 1 896 512h-64a320 320 0 0 0-555.776-216.384H369.28a32 32 0 0 1 0 64H220.16a32 32 0 0 1-32-32V178.688a32 32 0 0 1 64 0v50.432z' }),
  ]),
}

type TabName = 'uploaders' | 'videos'

const activeTab = ref<TabName>('videos')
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

const uploaderPage = ref(1)
const uploaderPageSize = 12
const videoPage = ref(1)
const videoPageSize = 10

const tableHeaderStyle = {
  background: 'var(--k-side-bg, rgba(127,127,127,.06))',
  fontWeight: 600,
}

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

const summary = computed(() => {
  const activeUploaders = uploaders.value.filter(item => item.isSubscribed).length
  const activeVideos = videos.value.filter(item => item.isSubscribed).length
  const pausedUploaders = uploaders.value.length - activeUploaders
  const pausedVideos = videos.value.length - activeVideos
  const totalViews = videos.value.reduce((sum, item) => sum + (item.currentView || 0), 0)

  return {
    uploaders: uploaders.value.length,
    videos: videos.value.length,
    activeUploaders,
    activeVideos,
    pausedUploaders,
    pausedVideos,
    totalTracked: uploaders.value.length + videos.value.length,
    totalViews,
  }
})

const platformSummary = computed(() => {
  const createEmpty = () => ({ uploaders: 0, videos: 0 })
  const result: Record<string, { uploaders: number; videos: number }> = {
    bilibili: createEmpty(),
    youtube: createEmpty(),
  }

  for (const uploader of uploaders.value) {
    if (!result[uploader.platform]) result[uploader.platform] = createEmpty()
    result[uploader.platform].uploaders++
  }

  for (const video of videos.value) {
    if (!result[video.platform]) result[video.platform] = createEmpty()
    result[video.platform].videos++
  }

  return result
})

const chartW = 720
const chartH = 190

const chartData = computed(() => [...historyModal.value.data].reverse())

const chartMin = computed(() => {
  if (!chartData.value.length) return 0
  return Math.min(...chartData.value.map((item: any) => item.view ?? 0))
})

const chartMax = computed(() => {
  if (!chartData.value.length) return 0
  return Math.max(...chartData.value.map((item: any) => item.view ?? 0))
})

const linePoints = computed(() => {
  if (chartData.value.length < 2) return ''
  const range = chartMax.value - chartMin.value || 1
  const pad = 6

  return chartData.value.map((item: any, index: number) => {
    const x = (index / (chartData.value.length - 1)) * chartW
    const y = pad + (1 - ((item.view ?? 0) - chartMin.value) / range) * (chartH - pad * 2)
    return `${x},${y}`
  }).join(' ')
})

const areaPoints = computed(() => {
  if (!linePoints.value) return ''
  return `0,${chartH} ${linePoints.value} ${chartW},${chartH}`
})

const formatNumber = (value: number | null | undefined) => {
  if (value == null) return '-'
  return value.toLocaleString()
}

const compactNumber = (value: number | null | undefined) => {
  if (value == null) return '-'
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}e`
  if (value >= 10000) return `${(value / 10000).toFixed(1)}w`
  return value.toLocaleString()
}

const formatTime = (value: any) => {
  if (!value) return '-'
  return new Date(value).toLocaleString()
}

let searchDebounce: ReturnType<typeof setTimeout> | null = null

const onUploaderSearch = () => {
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => refreshData(), 240)
}

const onVideoSearch = () => {
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => refreshData(), 240)
}

const refreshData = async () => {
  loading.value = true
  try {
    const uploaderParams: any = {}
    if (uploaderFilter.value.platform) uploaderParams.platform = uploaderFilter.value.platform
    if (uploaderFilter.value.search) uploaderParams.search = uploaderFilter.value.search

    const videoParams: any = {}
    if (videoFilter.value.platform) videoParams.platform = videoFilter.value.platform
    if (videoFilter.value.search) videoParams.search = videoFilter.value.search

    uploaders.value = await rpc.value?.['lfvs/get-uploaders']?.(Object.keys(uploaderParams).length ? uploaderParams : undefined)
    videos.value = await rpc.value?.['lfvs/get-videos']?.(Object.keys(videoParams).length ? videoParams : undefined)
  } finally {
    loading.value = false
  }
}

const addUploader = async () => {
  if (!newUploader.value.uid.trim()) return
  uploaderLoading.value = true
  try {
    await rpc.value?.['lfvs/add-uploader']?.({ ...newUploader.value })
    newUploader.value.uid = ''
    await refreshData()
  } catch (error: any) {
    ;(window as any).ElMessage?.error?.(error.message || '添加失败')
  } finally {
    uploaderLoading.value = false
  }
}

const deleteUploader = async (id: number) => {
  try {
    await (window as any).ElMessageBox?.confirm?.('确认删除这个 UP 主？', '删除确认', { type: 'warning' })
    await rpc.value?.['lfvs/delete-uploader']?.(id)
    await refreshData()
  } catch {}
}

const toggleUploaderSub = async (row: any) => {
  try {
    const result = await rpc.value?.['lfvs/toggle-uploader-subscription']?.(row.id)
    row.isSubscribed = result.isSubscribed
  } catch (error: any) {
    ;(window as any).ElMessage?.error?.(error.message || '操作失败')
  }
}

const addVideo = async () => {
  if (!newVideo.value.videoId.trim()) return
  videoLoading.value = true
  try {
    await rpc.value?.['lfvs/add-video']?.({
      videoId: newVideo.value.videoId,
      platform: newVideo.value.platform,
      uploaderId: 0,
    })
    newVideo.value.videoId = ''
    await refreshData()
  } catch (error: any) {
    ;(window as any).ElMessage?.error?.(error.message || '录入失败')
  } finally {
    videoLoading.value = false
  }
}

const deleteVideo = async (id: number) => {
  try {
    await (window as any).ElMessageBox?.confirm?.('确认删除这个视频？', '删除确认', { type: 'warning' })
    await rpc.value?.['lfvs/delete-video']?.(id)
    await refreshData()
  } catch {}
}

const toggleVideoSub = async (row: any) => {
  try {
    const result = await rpc.value?.['lfvs/toggle-video-subscription']?.(row.id)
    row.isSubscribed = result.isSubscribed
  } catch (error: any) {
    ;(window as any).ElMessage?.error?.(error.message || '操作失败')
  }
}

const showHistory = async (video: any) => {
  historyModal.value.title = video.title || video.videoId
  historyModal.value.data = await rpc.value?.['lfvs/get-history']?.({ videoId: video.videoId, platform: video.platform })
  historyModal.value.show = true
}

onMounted(() => {
  refreshData()
})
</script>

<style scoped>
.lfvs-shell {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 100%;
  max-width: none;
  box-sizing: border-box;
}

.lfvs-header {
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 20px;
  width: 100%;
}

.page-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
}

.lfvs-eyebrow {
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--k-color-text-light, #8b93a7);
  margin-bottom: 6px;
}

.lfvs-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lfvs-title-row h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
}

.lfvs-subtitle {
  margin: 8px 0 0;
  color: var(--k-color-text-light, #8b93a7);
  font-size: 13px;
}

.lfvs-live-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: rgba(144, 147, 153, 0.6);
  box-shadow: 0 0 0 6px rgba(144, 147, 153, 0.12);
}

.lfvs-live-dot.active {
  background: #67c23a;
  box-shadow: 0 0 0 6px rgba(103, 194, 58, 0.14);
}

.lfvs-overview {
  display: grid;
  grid-template-columns: repeat(6, minmax(160px, 1fr));
  gap: 14px;
  width: 100%;
}

.panel-card,
.stat-card,
.panel-card {
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(248, 250, 255, 0.92));
  border: 1px solid rgba(120, 132, 162, 0.14);
  box-shadow: 0 14px 34px rgba(28, 42, 74, 0.08);
}

.stat-card {
  padding: 18px;
  min-height: 124px;
}

.stat-primary {
  grid-column: span 2;
  background: radial-gradient(circle at top left, rgba(64, 158, 255, 0.18), transparent 42%), linear-gradient(135deg, rgba(255, 255, 255, 0.98), rgba(241, 246, 255, 0.94));
}

.hero-label,
.panel-kicker {
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--k-color-text-light, #8b93a7);
}

.stat-label,
.history-overview span,
.filter-foot {
  color: var(--k-color-text-light, #8b93a7);
  font-size: 12px;
}

.stat-value,
.history-overview strong {
  display: block;
  margin-top: 6px;
  font-size: 34px;
  font-weight: 700;
  color: var(--k-color-text, #202633);
}

.stat-note {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--k-color-text-light, #8b93a7);
}

.stat-card.bilibili {
  background: linear-gradient(180deg, rgba(255, 244, 249, 0.98), rgba(255, 249, 252, 0.95));
}

.stat-card.youtube {
  background: linear-gradient(180deg, rgba(255, 244, 244, 0.98), rgba(255, 250, 250, 0.95));
}

.workspace-switcher {
  display: inline-flex;
  gap: 10px;
  padding: 6px;
  width: fit-content;
  border-radius: 18px;
  background: rgba(120, 132, 162, 0.08);
}

.switch-pill {
  border: none;
  background: transparent;
  color: inherit;
  border-radius: 14px;
  padding: 12px 16px;
  cursor: pointer;
  min-width: 180px;
  text-align: left;
  transition: 0.22s ease;
}

.switch-pill.active {
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 8px 22px rgba(28, 42, 74, 0.08);
}

.pill-title {
  display: block;
  font-size: 14px;
  font-weight: 700;
}

.pill-meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--k-color-text-light, #8b93a7);
}

.workspace-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.control-grid {
  display: grid;
  grid-template-columns: minmax(360px, 1.3fr) minmax(320px, 1fr);
  gap: 16px;
  width: 100%;
}

.panel-card {
  padding: 18px;
}

.panel-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.panel-head.compact {
  margin-bottom: 12px;
}

.panel-head h3 {
  margin: 6px 0 0;
  font-size: 18px;
}

.table-head-meta {
  align-self: flex-end;
  color: var(--k-color-text-light, #8b93a7);
  font-size: 12px;
}

.filter-inline {
  display: flex;
  gap: 10px;
}

.filter-inline.two-cols > * {
  flex: 1;
}

.form-row {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.grow {
  flex: 1;
  min-width: 220px;
}

.platform-field { width: 140px; }

.filter-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
}

.lfvs-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 54px 20px;
  text-align: center;
  color: var(--k-color-text-light, #8b93a7);
}

.lfvs-empty.dense {
  padding: 40px 20px;
}

.lfvs-empty p {
  margin: 0;
  font-size: 15px;
}

.lfvs-empty .sub {
  margin-top: 8px;
  font-size: 12px;
}

.full-width {
  width: 100%;
}

.entity-cell,
.video-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.entity-cell {
  justify-content: space-between;
}

.entity-main,
.video-meta {
  min-width: 0;
}

.entity-main strong,
.video-meta strong {
  display: block;
  font-size: 14px;
  color: var(--k-color-text, #202633);
}

.entity-id,
.video-subline {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
  font-size: 12px;
  color: var(--k-color-text-light, #8b93a7);
}

.platform-tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.platform-tag.bilibili {
  background: rgba(251, 114, 153, 0.13);
  color: #fb7299;
}

.platform-tag.youtube {
  background: rgba(255, 77, 79, 0.12);
  color: #ff4d4f;
}

.status-active {
  color: #67c23a;
  font-weight: 700;
  font-size: 12px;
}

.status-paused {
  color: #909399;
  font-weight: 600;
  font-size: 12px;
}

:deep(.row-paused) {
  opacity: 0.56;
}

.video-thumb,
.no-pic {
  width: 92px;
  height: 56px;
  border-radius: 10px;
  flex-shrink: 0;
}

.video-thumb {
  object-fit: cover;
  box-shadow: 0 8px 18px rgba(28, 42, 74, 0.12);
}

.no-pic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  background: rgba(120, 132, 162, 0.08);
  color: var(--k-color-text-light, #8b93a7);
}

.metric-value {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.lfvs-pagination {
  display: flex;
  justify-content: flex-end;
  padding-top: 14px;
}

.history-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.history-overview {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.history-overview > div {
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(120, 132, 162, 0.07);
}

.trend-chart {
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(244, 248, 255, 0.95), rgba(250, 252, 255, 0.94));
  border: 1px solid rgba(120, 132, 162, 0.12);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.chart-label {
  font-size: 13px;
  font-weight: 700;
}

.chart-range,
.chart-time-axis {
  color: var(--k-color-text-light, #8b93a7);
  font-size: 11px;
}

.chart-svg {
  width: 100%;
  height: 170px;
  display: block;
}

.chart-time-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
}

@media (max-width: 1180px) {
  .lfvs-overview,
  .control-grid,
  .history-overview {
    grid-template-columns: 1fr;
  }

  .stat-primary {
    grid-column: span 1;
  }

  .page-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 720px) {
  .lfvs-shell {
    padding: 12px;
  }

  .lfvs-header,
  .form-row {
    flex-direction: column;
    align-items: stretch;
  }

  .workspace-switcher {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr;
  }

  .page-toolbar {
    align-items: stretch;
  }

  .switch-pill {
    width: 100%;
  }

  .entity-cell {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
