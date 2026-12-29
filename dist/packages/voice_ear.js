/* METADATA
{
    "name": "voice_ear",
    "display_name": {
        "zh": "电子耳朵工具",
        "en": "Voice Ear Tools"
    },
    "description": {
        "zh": "把录音文件通过自己配置的音频识别接口转成文字；也可读取当前电子耳朵配置。",
        "en": "Transcribe an audio file with the configured STT endpoint, or read the current voice ear config."
    },
    "enabledByDefault": true,
    "env": [
        {
            "name": "VOICE_EAR_ENDPOINT",
            "description": {
                "zh": "语音识别接口地址（OpenAI /v1/audio/transcriptions 兼容）",
                "en": "STT endpoint URL"
            },
            "required": false
        },
        {
            "name": "VOICE_EAR_API_KEY",
            "description": {
                "zh": "语音识别接口 API Key（Bearer）",
                "en": "STT API key"
            },
            "required": false
        },
        {
            "name": "VOICE_EAR_MODEL",
            "description": {
                "zh": "语音识别模型名",
                "en": "STT model name"
            },
            "required": false
        }
    ],
    "tools": [
        {
            "name": "transcribe_file",
            "description": {
                "zh": "把指定录音文件（不传则用最近一次录音）上传到已配置的语音识别接口，返回识别出的文字。",
                "en": "Upload an audio file to the configured STT endpoint and return the transcript."
            },
            "parameters": [
                {
                    "name": "path",
                    "description": {
                        "zh": "录音文件路径，可留空",
                        "en": "Audio file path (optional)"
                    },
                    "type": "string",
                    "required": false
                }
            ]
        },
        {
            "name": "start_record",
            "description": {
                "zh": "开始录音（最长60秒，需要手动 stop_record 结束）。",
                "en": "Start recording audio (max 60s)."
            },
            "parameters": []
        },
        {
            "name": "stop_record",
            "description": {
                "zh": "停止录音，返回录音文件路径、时长和大小。",
                "en": "Stop recording and return the file path, duration and size."
            },
            "parameters": []
        },
        {
            "name": "get_ear_config",
            "description": {
                "zh": "读取当前电子耳朵的配置（接口地址、模型等，不含完整 API Key 的显示）。",
                "en": "Read the current voice ear config."
            },
            "parameters": []
        }
    ]
}
*/
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

async function transcribe_file(args) {
    try {
        const payload = { path: args && args.path ? String(args.path) : "" };
        const r = await ToolPkg.ipc.call("voice_ear.transcribe", payload);
        if (!r) return { success: false, error: "识别没有返回结果" };
        return r;
    } catch (e) {
        return { success: false, error: String(e && e.message || e) };
    }
}

async function get_ear_config() {
    try {
        const cfg = await ToolPkg.ipc.call("voice_ear.get_config", {});
        if (!cfg) return {};
        const out = Object.assign({}, cfg);
        if (out.apiKey) out.apiKey = "***";
        return out;
    } catch (e) {
        return { error: String(e && e.message || e) };
    }
}

async function start_record() {
    try {
        return await ToolPkg.ipc.call("voice_ear.start_record", {});
    } catch (e) {
        return { success: false, error: String(e && e.message || e) };
    }
}

async function stop_record() {
    try {
        return await ToolPkg.ipc.call("voice_ear.stop_record", {});
    } catch (e) {
        return { success: false, error: String(e && e.message || e) };
    }
}

exports.transcribe_file = transcribe_file;
exports.get_ear_config = get_ear_config;
exports.start_record = start_record;
exports.stop_record = stop_record;