var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.ts
var inject = ["webui", "database", "lfvs.core", "logger"];
function apply(ctx, config) {
  ctx.webui.addEntry({
    path: "lfvs-webui",
    base: import.meta.url,
    dev: "../client/index.ts",
    prod: "../dist/manifest.json"
    // stub for prod
  });
  ctx.webui.addListener("lfvs/get-uploaders", async () => {
    return await ctx.database.get("lfvs_uploader", { status: "active" });
  });
  ctx.webui.addListener("lfvs/get-videos", async () => {
    return await ctx.database.get("lfvs_video", { status: "active" });
  });
  ctx.webui.addListener("lfvs/add-uploader", async (data) => {
    const adapter = ctx.get("lfvs.core").getAdapter(data.platform);
    if (!adapter) throw new Error(`平台 ${data.platform} 适配器未上线`);
    const res = await adapter.getUploaderInfo(data.uid);
    if (res.status === "not_found") throw new Error("用户不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    await ctx.database.create("lfvs_uploader", {
      uid: data.uid,
      name: res.data.name,
      platform: data.platform,
      isSubscribed: true,
      status: "active"
    });
  });
  ctx.webui.addListener("lfvs/delete-uploader", async (id) => {
    await ctx.database.set("lfvs_uploader", { id }, { status: "deleted", isSubscribed: false });
  });
  ctx.webui.addListener("lfvs/add-video", async (data) => {
    const adapter = ctx.get("lfvs.core").getAdapter(data.platform);
    if (!adapter) throw new Error(`平台 ${data.platform} 适配器未上线`);
    const res = await adapter.getVideoInfoAndStats(data.videoId);
    if (res.status === "not_found") throw new Error("视频不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    const videoToCreate = {
      videoId: data.videoId,
      platform: data.platform,
      uploaderId: data.uploaderId || 0,
      title: res.data.info.title,
      pic: res.data.info.pic,
      pubdate: res.data.info.pubdate,
      isSubscribed: true,
      updateInterval: 300,
      nextUpdateAt: /* @__PURE__ */ new Date(),
      currentView: res.data.stat.view || 0,
      status: "active"
    };
    const created = await ctx.database.create("lfvs_video", videoToCreate);
  });
  ctx.webui.addListener("lfvs/delete-video", async (id) => {
    await ctx.database.set("lfvs_video", { id }, { status: "deleted", isSubscribed: false });
  });
  ctx.webui.addListener("lfvs/get-history", async (videoId) => {
    const videos = await ctx.database.get("lfvs_video", { videoId }, ["id"]);
    if (videos.length === 0) return [];
    return await ctx.database.get("lfvs_video_stat", { videoId: videos[0].id }, {
      sort: { timestamp: "desc" },
      limit: 100
    });
  });
}
__name(apply, "apply");
export {
  apply,
  inject
};
