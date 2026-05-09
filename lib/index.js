var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.ts
var inject = ["webui", "database", "lfvs.core", "logger"];
var SUPPORTED_PLATFORMS = ["bilibili", "youtube"];
function apply(ctx) {
  ctx.webui.addEntry({
    path: "lfvs-webui",
    base: import.meta.url,
    dev: "../client/index.ts",
    prod: "../dist/manifest.json"
  });
  ctx.webui.addListener("lfvs/get-uploaders", async () => {
    return await ctx.database.get("lfvs_uploader", { status: "active" });
  });
  ctx.webui.addListener("lfvs/get-videos", async () => {
    return await ctx.database.get("lfvs_video", { status: "active" });
  });
  ctx.webui.addListener("lfvs/add-uploader", async (data) => {
    if (!data || typeof data !== "object") {
      throw new Error("请求参数格式错误");
    }
    if (typeof data.uid !== "string" || !data.uid.trim()) {
      throw new Error("参数 uid 必须为非空字符串");
    }
    if (typeof data.platform !== "string" || !SUPPORTED_PLATFORMS.includes(data.platform)) {
      throw new Error(`参数 platform 必须为以下之一: ${SUPPORTED_PLATFORMS.join(", ")}`);
    }
    const uid = data.uid.trim();
    const platform = data.platform;
    const existing = await ctx.database.get("lfvs_uploader", { uid, platform, status: "active" }, ["id"]);
    if (existing.length > 0) {
      throw new Error("该 UP 主已存在");
    }
    const adapter = ctx.get("lfvs.core").getAdapter(platform);
    if (!adapter) throw new Error(`平台 ${platform} 适配器未上线`);
    const res = await adapter.getUploaderInfo(uid);
    if (res.status === "not_found") throw new Error("用户不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    await ctx.database.create("lfvs_uploader", {
      uid,
      name: res.data.name,
      platform,
      isSubscribed: true,
      status: "active"
    });
  });
  ctx.webui.addListener("lfvs/delete-uploader", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await ctx.database.get("lfvs_uploader", { id, status: "active" }, ["id"]);
    if (existing.length === 0) {
      throw new Error("指定的 UP 主不存在或已被删除");
    }
    await ctx.database.set("lfvs_uploader", { id }, { status: "deleted", isSubscribed: false });
  });
  ctx.webui.addListener("lfvs/add-video", async (data) => {
    if (!data || typeof data !== "object") {
      throw new Error("请求参数格式错误");
    }
    if (typeof data.videoId !== "string" || !data.videoId.trim()) {
      throw new Error("参数 videoId 必须为非空字符串");
    }
    if (typeof data.platform !== "string" || !SUPPORTED_PLATFORMS.includes(data.platform)) {
      throw new Error(`参数 platform 必须为以下之一: ${SUPPORTED_PLATFORMS.join(", ")}`);
    }
    if (data.uploaderId !== void 0 && (typeof data.uploaderId !== "number" || !Number.isInteger(data.uploaderId) || data.uploaderId < 0)) {
      throw new Error("参数 uploaderId 必须为非负整数");
    }
    const videoId = data.videoId.trim();
    const platform = data.platform;
    const uploaderId = data.uploaderId ?? 0;
    const existing = await ctx.database.get("lfvs_video", { videoId, platform, status: "active" }, ["id"]);
    if (existing.length > 0) {
      throw new Error("该视频已存在");
    }
    const adapter = ctx.get("lfvs.core").getAdapter(platform);
    if (!adapter) throw new Error(`平台 ${platform} 适配器未上线`);
    const res = await adapter.getVideoInfoAndStats(videoId);
    if (res.status === "not_found") throw new Error("视频不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    await ctx.database.create("lfvs_video", {
      videoId,
      platform,
      uploaderId,
      title: res.data.info.title,
      pic: res.data.info.pic,
      pubdate: res.data.info.pubdate,
      isSubscribed: true,
      updateInterval: 300,
      nextUpdateAt: /* @__PURE__ */ new Date(),
      currentView: res.data.stat.view || 0,
      status: "active"
    });
  });
  ctx.webui.addListener("lfvs/delete-video", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await ctx.database.get("lfvs_video", { id, status: "active" }, ["id"]);
    if (existing.length === 0) {
      throw new Error("指定的视频不存在或已被删除");
    }
    await ctx.database.set("lfvs_video", { id }, { status: "deleted", isSubscribed: false });
  });
  ctx.webui.addListener("lfvs/get-history", async (videoId) => {
    if (typeof videoId !== "string" || !videoId.trim()) {
      throw new Error("参数 videoId 必须为非空字符串");
    }
    const sanitizedVideoId = videoId.trim();
    const videos = await ctx.database.get("lfvs_video", { videoId: sanitizedVideoId }, ["id"]);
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
