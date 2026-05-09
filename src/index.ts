import { Context, Service } from 'cordis'
import {} from '@cordisjs/plugin-database'
import {} from '@cordisjs/plugin-webui'
import { LfvsVideo, LfvsUploader, LfvsVideoStat } from 'lfvs-core'

declare module '@cordisjs/plugin-webui' {
  interface Events {
    'lfvs/get-uploaders'(): Promise<LfvsUploader[]>
    'lfvs/get-videos'(): Promise<LfvsVideo[]>
    'lfvs/add-uploader'(data: { uid: string, platform: string }): Promise<void>
    'lfvs/delete-uploader'(id: number): Promise<void>
    'lfvs/add-video'(data: { videoId: string, platform: string, uploaderId: number }): Promise<void>
    'lfvs/delete-video'(id: number): Promise<void>
    'lfvs/get-history'(videoId: string): Promise<LfvsVideoStat[]>
  }
}

export const inject = ['webui', 'database', 'lfvs.core', 'logger']

export function apply(ctx: Context, config: any) {
  ctx.webui.addEntry({
    path: 'lfvs-webui',
    base: import.meta.url,
    dev: '../client/index.ts',
    prod: '../dist/manifest.json' // stub for prod
  })

  ctx.webui.addListener('lfvs/get-uploaders', async () => {
    return await ctx.database.get('lfvs_uploader', { status: 'active' })
  })

  ctx.webui.addListener('lfvs/get-videos', async () => {
    return await ctx.database.get('lfvs_video', { status: 'active' })
  })

  ctx.webui.addListener('lfvs/add-uploader', async (data) => {
    const adapter = ctx.get('lfvs.core').getAdapter(data.platform)
    if (!adapter) throw new Error(`平台 ${data.platform} 适配器未上线`)

    const res = await adapter.getUploaderInfo(data.uid)
    if (res.status === 'not_found') throw new Error('用户不存在')
    if (res.status === 'error') throw new Error(`获取信息失败: ${res.message}`)

    await ctx.database.create('lfvs_uploader', {
      uid: data.uid,
      name: res.data.name,
      platform: data.platform,
      isSubscribed: true,
      status: 'active'
    })
  })

  ctx.webui.addListener('lfvs/delete-uploader', async (id) => {
    await ctx.database.set('lfvs_uploader', { id }, { status: 'deleted', isSubscribed: false })
  })

  ctx.webui.addListener('lfvs/add-video', async (data) => {
    const adapter = ctx.get('lfvs.core').getAdapter(data.platform)
    if (!adapter) throw new Error(`平台 ${data.platform} 适配器未上线`)

    const res = await adapter.getVideoInfoAndStats(data.videoId)
    if (res.status === 'not_found') throw new Error('视频不存在')
    if (res.status === 'error') throw new Error(`获取信息失败: ${res.message}`)

    const videoToCreate = {
      videoId: data.videoId,
      platform: data.platform,
      uploaderId: data.uploaderId || 0,
      title: res.data.info.title,
      pic: res.data.info.pic,
      pubdate: res.data.info.pubdate,
      isSubscribed: true,
      updateInterval: 300,
      nextUpdateAt: new Date(),
      currentView: res.data.stat.view || 0,
      status: 'active'
    }
    const created = await ctx.database.create('lfvs_video', videoToCreate)
  })

  ctx.webui.addListener('lfvs/delete-video', async (id) => {
    await ctx.database.set('lfvs_video', { id }, { status: 'deleted', isSubscribed: false })
  })

  ctx.webui.addListener('lfvs/get-history', async (videoId) => {
    const videos = await ctx.database.get('lfvs_video', { videoId: videoId as string }, ['id'])
    if (videos.length === 0) return []
    return await ctx.database.get('lfvs_video_stat', { videoId: videos[0].id }, {
      sort: { timestamp: 'desc' },
      limit: 100
    })
  })
}
