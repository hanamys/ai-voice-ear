"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const BASE_DIR = "/sdcard/Download/Operit/voice_ear";
const CONFIG_PATH = BASE_DIR + "/config.json";
const RECORD_DIR = BASE_DIR + "/recordings";
const LOG_PATH = BASE_DIR + "/debug.log";

const DEFAULTS = {
    endpoint: "",
    apiKey: "",
    model: "",
    language: "zh",
    prompt: "",
    fileField: "file",
    autoSend: true,
    chatId: "",
    maxSeconds: 60
};

let configCache = null;
let recorder = null;
let recordState = "idle";
let recordStartedAt = 0;
let recordPath = "";

function nowIso() {
    try { return new Date().toISOString(); } catch (e) { return String(Date.now()); }
}

function logLine(msg) {
    try {
        if (typeof Tools !== "undefined" && Tools.Files && Tools.Files.write) {
            const line = "[" + nowIso() + "] " + String(msg) + "\n";
            const p = Tools.Files.write(LOG_PATH, line, true);
            if (p && p.catch) p.catch(function () {});
        }
    } catch (e) {}
}

function envStr(key) {
    try {
        if (typeof getEnv === "function") {
            const v = getEnv(key);
            if (v !== null && v !== undefined && String(v).trim() !== "") return String(v).trim();
        }
    } catch (e) {}
    return "";
}

async function loadConfig() {
    if (configCache) return configCache;
    const cfg = Object.assign({}, DEFAULTS);
    try {
        const r = await Tools.Files.read(CONFIG_PATH);
        if (r && r.content) {
            const j = JSON.parse(r.content);
            if (j && typeof j === "object") Object.assign(cfg, j);
        }
    } catch (e) {}
    const envMap = {
        endpoint: "VOICE_EAR_ENDPOINT",
        apiKey: "VOICE_EAR_API_KEY",
        model: "VOICE_EAR_MODEL",
        language: "VOICE_EAR_LANGUAGE"
    };
    Object.keys(envMap).forEach(function (k) {
        if (!String(cfg[k] || "").trim()) {
            const ev = envStr(envMap[k]);
            if (ev) cfg[k] = ev;
        }
    });
    configCache = cfg;
    return cfg;
}

async function saveConfig(patch) {
    const cur = await loadConfig();
    const next = Object.assign({}, cur, patch || {});
    try { await Tools.Files.mkdir(BASE_DIR, true); } catch (e) {}
    try {
        await Tools.Files.write(CONFIG_PATH, JSON.stringify(next, null, 2));
    } catch (e) {
        logLine("saveConfig failed: " + String(e && e.message || e));
        return Object.assign({}, next, { _saveFailed: String(e && e.message || e) });
    }
    configCache = next;
    return next;
}

function getJava() {
    if (typeof Java !== "undefined") return Java;
    return null;
}

function stampName() {
    const d = new Date();
    function p(n) { return n < 10 ? "0" + n : "" + n; }
    return "" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "_" +
        p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

async function startRecord() {
    if (recordState === "recording") return { success: false, error: "正在录音中" };
    const cfg = await loadConfig();
    const J = getJava();
    if (!J) return { success: false, error: "Java 桥不可用，无法启动录音" };
    try { await Tools.Files.mkdir(RECORD_DIR, true); } catch (e) {}
    const path = RECORD_DIR + "/ear_" + stampName() + ".m4a";
    try {
        let granted = -1;
        try {
            const ctx = J.getApplicationContext();
            if (ctx) granted = Number(ctx.checkSelfPermission("android.permission.RECORD_AUDIO"));
        } catch (e) {}
        if (granted !== -1 && granted !== 0) {
            return { success: false, error: "缺少录音权限（RECORD_AUDIO），请在系统里给 Operit 授权" };
        }
        const r = J.newInstance("android.media.MediaRecorder");
        r.setAudioSource(1);          // MediaRecorder.AudioSource.MIC
        r.setOutputFormat(2);         // MediaRecorder.OutputFormat.MPEG_4
        r.setAudioEncoder(3);         // MediaRecorder.AudioEncoder.AAC
        r.setAudioEncodingBitRate(64000);
        r.setAudioSamplingRate(16000);
        r.setOutputFile(path);
        r.prepare();
        r.start();
        recorder = r;
        recordState = "recording";
        recordStartedAt = Date.now();
        recordPath = path;
        logLine("record started " + path);
        return {
            success: true,
            path: path,
            startedAt: recordStartedAt,
            maxSeconds: Math.min(60, Number(cfg.maxSeconds) || 60)
        };
    } catch (e) {
        logLine("startRecord error: " + String(e && e.message || e));
        try { if (recorder) recorder.release(); } catch (e2) {}
        recorder = null;
        recordState = "idle";
        return { success: false, error: "录音启动失败：" + String(e && e.message || e) };
    }
}

async function stopRecord() {
    if (recordState !== "recording" || !recorder) {
        return { success: false, error: "当前没有在录音" };
    }
    const started = recordStartedAt;
    recordState = "stopping";
    try {
        try { recorder.stop(); } catch (e) { logLine("stop warn: " + String(e && e.message || e)); }
        try { recorder.release(); } catch (e) {}
        recorder = null;
        recordState = "idle";
        const durationMs = Date.now() - started;
        let size = 0;
        try {
            const info = await Tools.Files.info(recordPath);
            size = Number(info && info.size) || 0;
        } catch (e) {}
        logLine("record stopped " + recordPath + " dur=" + durationMs + " size=" + size);
        return { success: true, path: recordPath, durationMs: durationMs, size: size };
    } catch (e) {
        recordState = "idle";
        recorder = null;
        return { success: false, error: "停止录音失败：" + String(e && e.message || e) };
    }
}

function pickText(j) {
    if (j == null) return "";
    if (typeof j === "string") return j;
    if (typeof j !== "object") return "";
    const keys = ["text", "transcript", "transcription", "result", "content"];
    for (let i = 0; i < keys.length; i++) {
        const v = j[keys[i]];
        if (typeof v === "string" && v.trim()) return v;
    }
    if (j.data) {
        const s = pickText(j.data);
        if (s) return s;
    }
    if (Array.isArray(j.choices) && j.choices.length) {
        const c = j.choices[0];
        if (c && c.message && typeof c.message.content === "string") return c.message.content;
        if (c && typeof c.text === "string") return c.text;
    }
    if (j.output && j.output.text) return String(j.output.text);
    return "";
}

async function transcribe(path) {
    const cfg = await loadConfig();
    const target = path || recordPath;
    if (!target) return { success: false, error: "没有可识别的录音文件" };
    const endpoint = String(cfg.endpoint || "").trim();
    if (!endpoint) return { success: false, error: "还没有配置识别接口（endpoint）" };
    const headers = {};
    if (String(cfg.apiKey || "").trim()) headers["Authorization"] = "Bearer " + String(cfg.apiKey).trim();
    const form = {};
    if (String(cfg.model || "").trim()) form["model"] = String(cfg.model).trim();
    if (String(cfg.language || "").trim()) form["language"] = String(cfg.language).trim();
    if (String(cfg.prompt || "").trim()) form["prompt"] = String(cfg.prompt).trim();
    const fileName = String(target).split("/").pop() || "audio.m4a";
    try {
        const res = await Tools.Net.uploadFile({
            url: endpoint,
            method: "POST",
            headers: headers,
            form_data: form,
            files: [{
                field_name: String(cfg.fileField || "file"),
                file_path: target,
                content_type: "audio/mp4",
                file_name: fileName
            }]
        });
        const status = Number(res && res.statusCode || 0);
        const body = res && res.content != null ? String(res.content) : "";
        logLine("transcribe status=" + status + " body=" + body.slice(0, 500));
        if (status < 200 || status >= 300) {
            return { success: false, error: "识别接口返回 " + status, detail: body.slice(0, 300) };
        }
        let text = "";
        try { text = pickText(JSON.parse(body)); } catch (e) { text = body.trim(); }
        if (!text || !String(text).trim()) {
            return { success: false, error: "识别结果为空", detail: body.slice(0, 300) };
        }
        return { success: true, text: String(text).trim(), path: target, status: status };
    } catch (e) {
        logLine("transcribe error: " + String(e && e.message || e));
        return { success: false, error: "上传/识别失败：" + String(e && e.message || e) };
    }
}

async function finish() {
    const stop = await stopRecord();
    if (!stop.success) return stop;
    if (Number(stop.size || 0) > 0 && Number(stop.size) < 200) {
        return Object.assign({}, stop, { success: false, error: "录音太短或为空" });
    }
    const tr = await transcribe(stop.path);
    if (!tr.success) {
        return Object.assign({}, stop, { success: false, error: tr.error, detail: tr.detail, stage: "transcribe" });
    }
    const cfg = await loadConfig();
    let sending = false;
    if (cfg.autoSend !== false) {
        sending = true;
        try {
            const chatId = String(cfg.chatId || "").trim() || undefined;
            Promise.resolve(Tools.Chat.sendMessage(tr.text, chatId)).then(function (r) {
                logLine("send ok: " + JSON.stringify(r).slice(0, 300));
            }).catch(function (e) {
                logLine("send fail: " + String(e && e.message || e));
            });
        } catch (e) {
            logLine("send invoke fail: " + String(e));
        }
    }
    return {
        success: true,
        text: tr.text,
        path: stop.path,
        durationMs: stop.durationMs,
        sending: sending
    };
}

ToolPkg.ipc.on("voice_ear.get_config", async function () { return await loadConfig(); });
ToolPkg.ipc.on("voice_ear.save_config", async function (payload) { return await saveConfig(payload || {}); });
ToolPkg.ipc.on("voice_ear.start_record", async function () { return await startRecord(); });
ToolPkg.ipc.on("voice_ear.stop_record", async function () { return await stopRecord(); });
ToolPkg.ipc.on("voice_ear.transcribe", async function (payload) { return await transcribe(payload && payload.path); });
ToolPkg.ipc.on("voice_ear.finish", async function () { return await finish(); });
ToolPkg.ipc.on("voice_ear.status", async function () {
    return { state: recordState, path: recordPath, startedAt: recordStartedAt };
});

function registerToolPkg() {
    try {
        const panelMod = require("./ui/ear_panel.ui.js");
        const settingsMod = require("./ui/ear_settings.ui.js");
        logLine("panelMod type=" + (typeof panelMod) + " keys=" + (panelMod ? Object.keys(panelMod).join(",") : "null") +
            " defType=" + (panelMod ? typeof panelMod.default : "null") +
            " defPath=" + (panelMod && panelMod.default ? String(panelMod.default.__operit_toolpkg_module_path || "") : "null") +
            " selfPath=" + (panelMod ? String(panelMod.__operit_toolpkg_module_path || "") : "null"));
        const panel = (panelMod && panelMod.default) ? panelMod.default : panelMod;
        const settings = (settingsMod && settingsMod.default) ? settingsMod.default : settingsMod;
        logLine("panelFn=" + typeof panel + " settingsFn=" + typeof settings);
        const PANEL_ROUTE = "toolpkg:com.operit.voice_ear:ui:ear_panel";
        const SETTINGS_ROUTE = "toolpkg:com.operit.voice_ear:ui:ear_settings";
        ToolPkg.registerUiRoute({
            id: "voice_ear_panel_route",
            route: PANEL_ROUTE,
            runtime: "compose_dsl",
            screen: panel,
            params: {},
            keepAlive: false,
            title: { zh: "AI的电子耳朵", en: "AI Voice Ear" }
        });
        ToolPkg.registerUiRoute({
            id: "voice_ear_settings_route",
            route: SETTINGS_ROUTE,
            runtime: "compose_dsl",
            screen: settings,
            params: {},
            keepAlive: false,
            title: { zh: "AI的电子耳朵设置", en: "AI Voice Ear Settings" }
        });
        ToolPkg.registerNavigationEntry({
            id: "voice_ear_panel_sidebar",
            route: PANEL_ROUTE,
            surface: "main_sidebar_plugins",
            title: { zh: "AI的电子耳朵", en: "AI Voice Ear" },
            icon: "hearing",
            order: 150
        });
        ToolPkg.registerToolboxUiModule({
            id: "voice_ear_settings_toolbox",
            runtime: "compose_dsl",
            screen: settings,
            params: {},
            title: { zh: "AI的电子耳朵设置", en: "AI Voice Ear Settings" }
        });
        logLine("registered");
        return true;
    } catch (e) {
        logLine("register error: " + String(e && e.message || e) + " | " + String(e && e.stack || ""));
        return false;
    }
}

exports.registerToolPkg = registerToolPkg;
