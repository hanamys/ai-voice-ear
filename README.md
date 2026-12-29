# AI的电子耳朵 · Voice Ear

一个 Operit 的 ToolPkg 插件：**按住说话、松手结束**，录音直接上传到你自己的语音识别接口（OpenAI `/v1/audio/transcriptions` 兼容），拿到文字后自动发进当前对话。

**不走 Operit 内置的 STT。** 内置的录音自带一个 VAD，连续 300ms 静音就会把录音截断，长句说到一半换口气就没了——电子耳朵自己录，一口气 60 秒也不会被掐。

## 功能

- 悬浮面板：一个“按住说话”大按钮，松手结束，最长 60 秒
- 自己录音（AudioRecord → m4a），存到 `/sdcard/Download/Operit/voice_ear/recordings/ear_*.m4a`
- 调你配好的 STT 接口，拿到文字后自动发送（`autoSend`）
- 工具：`start_record` / `stop_record` / `transcribe_file` / `get_ear_config`

## 安装

在 Operit 里装 ToolPkg：选这个目录的 `manifest.json`（或打包成 zip 导入）。装好后会有「电子耳朵」面板和设置页。

## 配置

配置存在 `/sdcard/Download/Operit/voice_ear/config.json`（设置页里改也行）：

| 字段 | 说明 | 默认 |
| --- | --- | --- |
| `endpoint` | STT 接口地址（OpenAI `/v1/audio/transcriptions` 兼容） | 必填 |
| `apiKey` | Bearer Key | |
| `model` | 模型名 | |
| `language` | 语言 | `zh` |
| `prompt` | 提示词，可留空 | |
| `fileField` | 上传的字段名 | `file` |
| `autoSend` | 识别后自动发送 | `true` |
| `chatId` | 发到哪个对话，留空 = 当前对话 | |
| `maxSeconds` | 最长录音秒数 | `60` |

## 目录

```
voice_ear_plugin/
├── manifest.json              # ToolPkg 清单
└── dist/
    ├── main.js                # 主程序：录音、上传、发送
    ├── packages/voice_ear.js  # 工具定义（start_record / stop_record / transcribe_file / get_ear_config）
    └── ui/
        ├── ear_panel.ui.js    # 按住说话的悬浮面板
        └── ear_settings.ui.js # 设置页
```

## 注意

- `config.json` 里会存你的 API Key，**不要连同录音文件一起提交到公开仓库**。这个仓库里只有插件代码，没有配置。
- 用法：按住说话 → 松手 → 等识别 → 文字自动发出去。
