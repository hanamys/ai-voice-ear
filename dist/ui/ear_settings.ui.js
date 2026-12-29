"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

function Screen(ctx) {
    const cs = ctx.MaterialTheme.colorScheme;
    const endpoint = ctx.useState("ve_endpoint", "");
    const apiKey = ctx.useState("ve_apikey", "");
    const model = ctx.useState("ve_model", "");
    const language = ctx.useState("ve_language", "zh");
    const prompt = ctx.useState("ve_prompt", "");
    const fileField = ctx.useState("ve_filefield", "file");
    const chatId = ctx.useState("ve_chatid", "");
    const autoSend = ctx.useState("ve_autosend", true);
    const status = ctx.useState("ve_status", "");
    const inited = ctx.useState("ve_inited", false);

    function applyConfig(cfg) {
        cfg = cfg || {};
        endpoint[1](String(cfg.endpoint || ""));
        apiKey[1](String(cfg.apiKey || ""));
        model[1](String(cfg.model || ""));
        language[1](String(cfg.language || "zh"));
        prompt[1](String(cfg.prompt || ""));
        fileField[1](String(cfg.fileField || "file"));
        chatId[1](String(cfg.chatId || ""));
        autoSend[1](cfg.autoSend !== false);
    }

    async function onLoadInit() {
        if (inited[0]) return;
        inited[1](true);
        try {
            const cfg = await ToolPkg.ipc.call("voice_ear.get_config", {});
            applyConfig(cfg);
        } catch (e) {
            status[1]("✗ 读取配置失败：" + String(e && e.message || e));
        }
    }

    async function save() {
        status[1]("保存中…");
        try {
            await ToolPkg.ipc.call("voice_ear.save_config", {
                endpoint: endpoint[0],
                apiKey: apiKey[0],
                model: model[0],
                language: language[0],
                prompt: prompt[0],
                fileField: fileField[0],
                chatId: chatId[0],
                autoSend: autoSend[0]
            });
            status[1]("✓ 已保存到 /sdcard/Download/Operit/voice_ear/config.json");
        } catch (e) {
            status[1]("✗ 保存失败：" + String(e && e.message || e));
        }
    }

    const children = [];
    children.push(ctx.UI.Text({ text: "AI的电子耳朵 · 设置", style: "titleLarge", fontWeight: "bold" }));
    children.push(ctx.UI.Text({
        text: "语音识别接口需兼容 OpenAI /v1/audio/transcriptions（multipart 上传 file + model，Authorization: Bearer key）。",
        style: "bodySmall",
        color: cs.onSurfaceVariant
    }));
    children.push(ctx.UI.TextField({
        value: endpoint[0], onValueChange: endpoint[1], label: "识别接口地址（endpoint）",
        placeholder: "https://api.example.com/v1/audio/transcriptions", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: apiKey[0], onValueChange: apiKey[1], label: "API Key", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: model[0], onValueChange: model[1], label: "模型名 model",
        placeholder: "whisper-1 / sensevoice / ...", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: language[0], onValueChange: language[1], label: "语言 language",
        placeholder: "zh", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: prompt[0], onValueChange: prompt[1], label: "提示词 prompt（可空）", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: fileField[0], onValueChange: fileField[1], label: "文件字段名", placeholder: "file", singleLine: true
    }));
    children.push(ctx.UI.TextField({
        value: chatId[0], onValueChange: chatId[1], label: "发送到指定对话 ID（可空=当前对话）", singleLine: true
    }));
    children.push(ctx.UI.Row({ verticalAlignment: "center", spacing: 8 }, [
        ctx.UI.Switch({ checked: autoSend[0], onCheckedChange: autoSend[1] }),
        ctx.UI.Text({ text: "识别后自动发给 AI", style: "bodyMedium" })
    ]));
    children.push(ctx.UI.Button({ text: "保存配置", onClick: save }));
    children.push(ctx.UI.Text({ text: status[0], style: "bodyMedium", color: cs.onSurfaceVariant }));

    return ctx.UI.LazyColumn({
        fillMaxSize: true,
        padding: 14,
        spacing: 10,
        onLoad: async function () { await onLoadInit(); }
    }, children);
}

exports.default = Screen;