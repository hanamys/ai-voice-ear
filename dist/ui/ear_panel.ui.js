"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const HTML = [
'<!doctype html>',
'<html><head><meta charset="utf-8">',
'<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
'<style>',
'html,body{margin:0;padding:0;height:100%;background:transparent;font-family:sans-serif;}',
'#wrap{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;}',
'#btn{width:150px;height:150px;border-radius:50%;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;box-shadow:0 6px 18px rgba(79,70,229,.35);transition:transform .08s, background .15s;}',
'#btn.rec{background:#e11d48;transform:scale(1.06);}',
'#hint{font-size:13px;color:#888;text-align:center;padding:0 12px;}',
'#timer{font-size:16px;color:#4f46e5;font-variant-numeric:tabular-nums;}',
'</style></head>',
'<body>',
'<div id="wrap">',
'<div id="btn">按住说话</div>',
'<div id="timer">00:00</div>',
'<div id="hint">按住开始录音，松手结束识别（最长60秒）</div>',
'</div>',
'<script>',
'(function(){',
'var btn=document.getElementById("btn");',
'var timerEl=document.getElementById("timer");',
'var hintEl=document.getElementById("hint");',
'var pressing=false,t0=0,tickId=0,maxId=0;',
'function fmt(ms){var s=Math.floor(ms/1000);var m=Math.floor(s/60);s=s%60;return (m<10?"0":"")+m+":"+(s<10?"0":"")+s;}',
'function start(){',
'if(pressing)return;',
'pressing=true;t0=Date.now();',
'btn.textContent="松开结束";btn.classList.add("rec");',
'timerEl.textContent="00:00";hintEl.textContent="正在录音…";',
'tickId=setInterval(function(){timerEl.textContent=fmt(Date.now()-t0);},200);',
'maxId=setTimeout(function(){end();},60000);',
'location.href="voiceear://start?t="+Date.now();',
'}',
'function end(){',
'if(!pressing)return;',
'pressing=false;clearInterval(tickId);clearTimeout(maxId);',
'btn.classList.remove("rec");btn.textContent="识别中…";',
'hintEl.textContent="正在识别语音…";',
'location.href="voiceear://stop?t="+Date.now();',
'setTimeout(function(){btn.textContent="按住说话";hintEl.textContent="按住开始录音，松手结束识别（最长60秒）";},1500);',
'}',
'btn.addEventListener("touchstart",function(e){e.preventDefault();start();},{passive:false});',
'btn.addEventListener("touchend",function(e){e.preventDefault();end();},{passive:false});',
'btn.addEventListener("touchcancel",function(e){e.preventDefault();end();},{passive:false});',
'btn.addEventListener("mousedown",function(e){e.preventDefault();start();});',
'window.addEventListener("mouseup",function(){end();});',
'})();',
'<\/script>',
'</body></html>'
].join("\n");

function Screen(ctx) {
    const st = ctx.useState("ear_status", "按住下方按钮说话，松开结束识别");
    const rt = ctx.useState("ear_result", "");
    const cs = ctx.MaterialTheme.colorScheme;
    const status = st[0], setStatus = st[1];
    const result = rt[0], setResult = rt[1];

    async function doStart() {
        try {
            const r = await ToolPkg.ipc.call("voice_ear.start_record", {});
            if (!r || !r.success) {
                setStatus("✗ " + ((r && r.error) || "开始录音失败"));
            }
        } catch (e) {
            setStatus("✗ " + String(e && e.message || e));
        }
    }

    async function doStop() {
        setStatus("识别中…");
        try {
            const r = await ToolPkg.ipc.call("voice_ear.finish", {});
            if (!r || !r.success) {
                setStatus("✗ " + ((r && r.error) || "识别失败"));
                return;
            }
            setResult(String(r.text || ""));
            setStatus(r.sending ? "✓ 已发送给 AI，等它回话" : "✓ 识别完成（未自动发送）");
        } catch (e) {
            setStatus("✗ " + String(e && e.message || e));
        }
    }

    function onNav(req) {
        const url = String((req && req.url) || "");
        if (url.indexOf("voiceear://") === 0) {
            const act = url.slice("voiceear://".length).split("?")[0];
            if (act === "start") { doStart(); }
            else if (act === "stop") { doStop(); }
            return { action: "cancel" };
        }
        return { action: "allow" };
    }

    function openSettings() {
        try {
            if (ctx.navigate) ctx.navigate("toolpkg:com.operit.voice_ear:ui:ear_settings");
        } catch (e) {}
    }

    const children = [];
    children.push(ctx.UI.Text({ text: "AI的电子耳朵", style: "titleLarge", fontWeight: "bold" }));
    children.push(ctx.UI.Text({ text: status, style: "bodyMedium", color: cs.onSurfaceVariant }));
    children.push(ctx.UI.WebView({
        html: HTML,
        baseUrl: "https://voiceear.local/",
        javaScriptEnabled: true,
        domStorageEnabled: true,
        allowFileAccess: true,
        modifier: ctx.Modifier.fillMaxWidth().height(360),
        onShouldOverrideUrlLoading: onNav
    }));
    if (result) {
        children.push(ctx.UI.Card({ containerColor: cs.surfaceVariant, shape: { cornerRadius: 10 }, elevation: 0 }, [
            ctx.UI.Column({ padding: 12 }, [
                ctx.UI.Text({ text: "识别结果", style: "labelMedium", color: cs.onSurfaceVariant }),
                ctx.UI.Text({ text: result, style: "bodyMedium" })
            ])
        ]));
    }
    children.push(ctx.UI.Button({ text: "打开设置", onClick: openSettings }));

    return ctx.UI.LazyColumn({ fillMaxSize: true, padding: 14, spacing: 10 }, children);
}

exports.default = Screen;