var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.ts
var inject = ["webui", "database", "lfvs.core", "logger"];
var SUPPORTED_PLATFORMS = ["bilibili", "youtube"];
function createDbTimed(ctx) {
  return async (label, fn) => {
    const start = Date.now();
    const result = await fn();
    ctx.emit("lfvs/log", "webui", "debug", `[DB] ${label} [${Date.now() - start}ms]`);
    return result;
  };
}
__name(createDbTimed, "createDbTimed");
function apply(ctx) {
  const dbTimed = createDbTimed(ctx);
  ctx.webui.addEntry({
    path: "lfvs-webui",
    base: import.meta.url,
    dev: "../client/index.ts",
    prod: "../dist/manifest.json"
  });
  ctx.webui.addListener("lfvs/get-uploaders", async (params) => {
    const query = { status: "active" };
    if (params?.platform && SUPPORTED_PLATFORMS.includes(params.platform)) {
      query.platform = params.platform;
    }
    const uploaders = await dbTimed(
      "get-uploaders",
      () => ctx.database.get("lfvs_uploader", query)
    );
    if (params?.search) {
      const s = params.search.toLowerCase();
      return uploaders.filter(
        (u) => u.name.toLowerCase().includes(s) || u.uid.toLowerCase().includes(s)
      );
    }
    return uploaders;
  });
  ctx.webui.addListener("lfvs/get-videos", async (params) => {
    const query = { status: "active" };
    if (params?.platform && SUPPORTED_PLATFORMS.includes(params.platform)) {
      query.platform = params.platform;
    }
    const videos = await dbTimed(
      "get-videos",
      () => ctx.database.get("lfvs_video", query)
    );
    let filtered = videos;
    if (params?.search) {
      const s = params.search.toLowerCase();
      filtered = videos.filter(
        (v) => (v.title || "").toLowerCase().includes(s) || v.videoId.toLowerCase().includes(s)
      );
    }
    const uploaderIds = [...new Set(filtered.map((v) => v.uploaderId).filter((id) => id > 0))];
    const uploaders = uploaderIds.length > 0 ? await dbTimed(
      "get-uploaders-for-videos",
      () => ctx.database.get("lfvs_uploader", { id: uploaderIds }, ["id", "name"])
    ) : [];
    const uploaderMap = Object.fromEntries(uploaders.map((u) => [u.id, u.name]));
    return filtered.map((v) => ({
      ...v,
      uploaderName: uploaderMap[v.uploaderId] || ""
    }));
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
    const existing = await dbTimed(
      "add-uploader:check",
      () => ctx.database.get("lfvs_uploader", { uid, platform, status: "active" }, ["id"])
    );
    if (existing.length > 0) {
      throw new Error("该 UP 主已存在");
    }
    const adapter = ctx.get("lfvs.core").getAdapter(platform);
    if (!adapter) throw new Error(`平台 ${platform} 适配器未上线`);
    const res = await adapter.getUploaderInfo(uid);
    if (res.status === "not_found") throw new Error("用户不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    await dbTimed(
      "add-uploader:create",
      () => ctx.database.create("lfvs_uploader", {
        uid,
        name: res.data.name,
        platform,
        isSubscribed: true,
        status: "active"
      })
    );
    ctx.emit("lfvs/log", "webui", "info", `添加 UP 主: ${res.data.name} (${uid}) [${platform}]`);
  });
  ctx.webui.addListener("lfvs/delete-uploader", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await dbTimed(
      "delete-uploader:check",
      () => ctx.database.get("lfvs_uploader", { id, status: "active" }, ["id", "name", "uid"])
    );
    if (existing.length === 0) {
      throw new Error("指定的 UP 主不存在或已被删除");
    }
    await dbTimed(
      "delete-uploader:set",
      () => ctx.database.set("lfvs_uploader", { id }, { status: "deleted", isSubscribed: false })
    );
    ctx.emit("lfvs/log", "webui", "info", `删除 UP 主: ${existing[0].name || existing[0].uid} (id=${id})`);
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
    let uploaderId = data.uploaderId ?? 0;
    const existing = await dbTimed(
      "add-video:check",
      () => ctx.database.get("lfvs_video", { videoId, platform, status: "active" }, ["id"])
    );
    if (existing.length > 0) {
      throw new Error("该视频已存在");
    }
    const adapter = ctx.get("lfvs.core").getAdapter(platform);
    if (!adapter) throw new Error(`平台 ${platform} 适配器未上线`);
    const res = await adapter.getVideoInfoAndStats(videoId);
    if (res.status === "not_found") throw new Error("视频不存在");
    if (res.status === "error") throw new Error(`获取信息失败: ${res.message}`);
    if (uploaderId === 0 && res.data.info.uploader) {
      const uploaderInfo = res.data.info.uploader;
      const upCheck = await dbTimed(
        "add-video:uploader-check",
        () => ctx.database.get("lfvs_uploader", { uid: uploaderInfo.uid, platform }, ["id"])
      );
      if (upCheck.length > 0) {
        uploaderId = upCheck[0].id;
      } else {
        try {
          const created = await dbTimed(
            "add-video:uploader-create",
            () => ctx.database.create("lfvs_uploader", {
              uid: uploaderInfo.uid,
              name: uploaderInfo.name,
              platform,
              isSubscribed: false,
              status: "active"
            })
          );
          uploaderId = created.id;
        } catch {
          const fallback = await ctx.database.get("lfvs_uploader", { uid: uploaderInfo.uid, platform }, ["id"]);
          if (fallback.length > 0) uploaderId = fallback[0].id;
        }
      }
    }
    await dbTimed(
      "add-video:create",
      () => ctx.database.create("lfvs_video", {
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
      })
    );
    ctx.emit("lfvs/log", "webui", "info", `添加视频: ${res.data.info.title} (${videoId}) [${platform}]`);
  });
  ctx.webui.addListener("lfvs/delete-video", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await dbTimed(
      "delete-video:check",
      () => ctx.database.get("lfvs_video", { id, status: "active" }, ["id", "title", "videoId"])
    );
    if (existing.length === 0) {
      throw new Error("指定的视频不存在或已被删除");
    }
    await dbTimed(
      "delete-video:set",
      () => ctx.database.set("lfvs_video", { id }, { status: "deleted", isSubscribed: false })
    );
    ctx.emit("lfvs/log", "webui", "info", `删除视频: ${existing[0].title || existing[0].videoId} (id=${id})`);
  });
  ctx.webui.addListener("lfvs/get-history", async (videoId) => {
    if (typeof videoId !== "string" || !videoId.trim()) {
      throw new Error("参数 videoId 必须为非空字符串");
    }
    const sanitizedVideoId = videoId.trim();
    const videos = await dbTimed(
      "get-history:find-video",
      () => ctx.database.get("lfvs_video", { videoId: sanitizedVideoId }, ["id"])
    );
    if (videos.length === 0) return [];
    return await dbTimed(
      "get-history:stats",
      () => ctx.database.get("lfvs_video_stat", { videoId: videos[0].id }, {
        sort: { timestamp: "desc" },
        limit: 100
      })
    );
  });
  ctx.webui.addListener("lfvs/toggle-video-subscription", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await dbTimed(
      "toggle-video:check",
      () => ctx.database.get("lfvs_video", { id, status: "active" }, ["id", "isSubscribed", "title", "videoId"])
    );
    if (existing.length === 0) {
      throw new Error("指定的视频不存在或已被删除");
    }
    const newState = !existing[0].isSubscribed;
    await dbTimed(
      "toggle-video:set",
      () => ctx.database.set("lfvs_video", { id }, { isSubscribed: newState })
    );
    const action = newState ? "恢复订阅" : "暂停订阅";
    ctx.emit("lfvs/log", "webui", "info", `${action}视频: ${existing[0].title || existing[0].videoId} (id=${id})`);
    return { isSubscribed: newState };
  });
  ctx.webui.addListener("lfvs/toggle-uploader-subscription", async (id) => {
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new Error("参数 id 必须为正整数");
    }
    const existing = await dbTimed(
      "toggle-uploader:check",
      () => ctx.database.get("lfvs_uploader", { id, status: "active" }, ["id", "isSubscribed", "name", "uid"])
    );
    if (existing.length === 0) {
      throw new Error("指定的 UP 主不存在或已被删除");
    }
    const newState = !existing[0].isSubscribed;
    await dbTimed(
      "toggle-uploader:set",
      () => ctx.database.set("lfvs_uploader", { id }, { isSubscribed: newState })
    );
    const action = newState ? "恢复订阅" : "暂停订阅";
    ctx.emit("lfvs/log", "webui", "info", `${action} UP 主: ${existing[0].name || existing[0].uid} (id=${id})`);
    return { isSubscribed: newState };
  });
}
__name(apply, "apply");
export {
  apply,
  inject
};
