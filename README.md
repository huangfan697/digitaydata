<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Echo Avatar (Web) — Frontend + Backend 对接说明

本目录是前端项目（Vite + React + Three.js），已适配后端 WebSocket 接口 `ws://localhost:8899/ws/voice`，文本输入、语音输出，嘴型用能量兜底驱动。

## 快速启动
1) 进入本目录：`cd static/echo-avatar`
2) 安装依赖：`npm install`（或 `pnpm install`）
3) 启动开发：`npm run dev`，默认 http://localhost:5173
4) 确认后端已启动：`mvn spring-boot:run`（根目录，端口 8899），WS 地址 `ws://localhost:8899/ws/voice`

## 对接要点
- WS 路径：`ws://localhost:8899/ws/voice`（见 `App.tsx` 的 `WS_URL`）
- 上行：纯文本帧（用户输入字符串）
- 下行消息（参见 `src/main/java/com/example/avatar/model/DownstreamMessage`）：
  - `TEXT`：`{type:"TEXT", role:"asr|llm|system", text:"...", emotion:"optional"}`
  - `AUDIO`：`{type:"AUDIO", audio:"<base64 pcm16k>"}`
  - `EVENT`：`{type:"EVENT", event:"tts_complete"}`
  - （未来若有）`VISEME`：`{type:"VISEME", viseme:{phoneme,start,end}}`
- 前端处理（`App.tsx` / `services/audioManager.ts`）：
  - `TEXT`：展示气泡；`asr` 映射到 `user`，`llm` 映射到助理
  - `AUDIO`：PCM 16k base64 → 播放队列；自动初始化 AudioContext（收到首段 AUDIO 时若未初始化会自动 init）；`audioManager.getEnergy()` 提供嘴型开合能量
  - `EVENT tts_complete`：结束当前说话动画
  - 未来有 `VISEME` 时可在 `Avatar3D` 中优先用嘴型时间轴，现阶段用能量驱动（见 `docs/MOUTH_DRIVE.md`）

## 前端嘴型驱动
- 当前：通过 `audioManager` 的 `AnalyserNode` 取能量，`Avatar3D` 的 `Mouth` 组件按能量开合。
- 若后端提供 viseme：监听 `type:"VISEME"`，按 `start/end` 插值 blendshape；能量仍可作为兜底。

## 开发提示
- 如部署到其他域名/端口，请修改 `App.tsx` 的 `WS_URL`。
- 保持与后端的消息字段一致；如后端新增 emotion/viseme 字段，可在 `types.ts` 扩展类型并在 `onmessage` 分支处理。
