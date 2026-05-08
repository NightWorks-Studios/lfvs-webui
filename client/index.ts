import { Context } from '@cordisjs/client'
import Page from './page.vue'

export default (ctx: Context) => {
  ctx.client.router.page({
    id: 'lfvs',
    name: 'LFVS 测试面板',
    path: '/lfvs',
    component: Page,
    order: 100
  })
}
