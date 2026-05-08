# Smart Agent Pack - 安裝與架構說明

> 一個為 OpenCode 設計的智慧型 Agent 系統，具備自動任務驅動（Heartbeat）能力。

---

## 整體架構

```
smart-agent-pack/
├── install.md                ← 你正在閱讀的這個檔案（LLM 請先閱讀此文件）
├── install.sh                ← 一鍵安裝腳本
├── agents/
│   └── smart.md              ← Smart Primary Agent 配置
├── plugins/
│   └── smart-heartbeat.js    ← Heartbeat 插件（自動任務驅動）
└── opencode.json             ← OpenCode 設定模板
```

### 系統流程圖

```
使用者下達任務
    │
    ▼
┌──────────────────────────────────────┐
│  Smart Agent (smart.md)              │
│  - 使用繁體中文思考與溝通             │
│  - 將任務拆解為 todo 清單            │
│  - 依序執行每個 todo                 │
│  - 不使用 subagent                   │
└──────────┬───────────────────────────┘
           │ 完成一個 todo 後進入 idle
           ▼
┌──────────────────────────────────────┐
│  Heartbeat 插件 (smart-heartbeat.js) │
│  1. 監聽 message.updated / idle 事件  │
│  2. 呼叫 session.todo() 檢查進度      │
│  3. 有未完成任務 → 顯示 Toast 倒數    │
│  4. 倒數結束 → promptAsync() 喚醒 AI  │
│  5. 所有完成 → 顯示完成 Toast         │
└──────────┬───────────────────────────┘
           │ 自動注入續行指令（對使用者透明）
           ▼
  Smart Agent 繼續執行下一個 todo
           │
           ▼
    重複直到所有 todo 完成
```

---

## 元件說明

### 1. Smart Agent (`agents/smart.md`)

| 屬性 | 值 |
|------|-----|
| 類型 | `primary`（主 Agent，可用 Tab 切換） |
| 語言 | 繁體中文 |
| 模型 | `lmstudio/gemma-4-e4b-uncensored-hauhaucs-aggressive` |
| 子代理 | 禁用（`task: deny`） |

**核心行為：**

- **接收任務** → 使用 `todowrite` 建立 Todo 清單
- **拆解問題** → 複雜問題使用 `sequential-thinking` 逐步分析
- **執行任務** → 依序處理每個 Todo，完成後立即更新狀態
- **自動繼續** → 完成當前 Todo 後，自動檢查下一個 pending 項目，不詢問使用者
- **任務完成** → 總結結果並清除所有 Todo

**重要限制：**
- 禁止使用 `task` 工具（不得委派給 subagent）
- 所有工作由自己直接處理
- `bash` 指令需使用者確認

### 2. Heartbeat Plugin (`plugins/smart-heartbeat.js`)

| 屬性 | 值 |
|------|-----|
| 類型 | OpenCode Plugin |
| 事件監聽 | `session.idle`、`message.updated`、`session.deleted` |
| 倒數時間 | 2 秒 |
| Toast 類型 | `warning`（倒數）、`info`（自動繼續）、`success`（完成） |

**運作流程：**

```
Agent 完成一個任務後停下來
    │
    ▼
  message.updated (role: assistant) 或 session.idle 觸發
    │
    ▼
  呼叫 session.todo() 取得當前 Todo 清單
    │
    ├── 無 Todo / 全部完成 → Toast 完成通知
    │
    └── 有未完成 Todo → 開始倒數 2 秒
            │
            ▼
        每秒更新 Toast（顯示剩餘秒數）
            │
            ▼
        倒數結束 → session.promptAsync()
            │
            ├── 送「【SYSTEM REMINDER】繼續...」到 context
            │   （promptAsync 不會 hang，立即返回）
            │
            ▼
        Smart Agent 被喚醒 → 繼續執行下一個 Todo
            │
            ▼
        回到 message.updated 等待（循環）
```

**技術關鍵：**
- 使用 `session.promptAsync()` 而非 `session.prompt()` — 後者在 plugin 中呼叫會永遠 hang
- `promptAsync` 立即返回，同時觸發 AI 處理訊息
- 搭配 `message.updated` (debounce 1.5s) 和 `session.idle` 雙重觸發機制

**觸發安全機制：**
- 使用者輸入新訊息 → 立即取消倒數
- Agent 正在執行工作 → 不會觸發（因為非 idle）
- 同一 Session 已有倒數進行中 → 不重複
- 最小注入間隔 5 秒，避免無限循環

### 3. OpenCode 設定 (`opencode.json`)

提供基本的設定範本，包含 Provider 和 Model 配置。
安裝腳本會自動合併或更新你的 opencode.json。

---

## 安裝步驟

### 自動安裝（推薦）

```bash
# 下載 smart-agent-pack
# 然後執行安裝腳本
chmod +x install.sh
./install.sh
```

安裝腳本會：
1. 檢查 OpenCode 是否已安裝
2. 建立必要的目錄（`agents/`、`plugins/`）
3. 複製 Smart Agent 設定到 `~/.config/opencode/agents/smart.md`
4. 複製 Heartbeat 插件到 `~/.config/opencode/plugins/smart-heartbeat.js`
5. 更新 `~/.config/opencode/opencode.json`（合併設定、啟用插件）
6. 安裝完成後提示使用方式

### 手動安裝

```bash
# 1. 複製 Agent 設定
mkdir -p ~/.config/opencode/agents
cp agents/smart.md ~/.config/opencode/agents/

# 2. 複製 Plugin
mkdir -p ~/.config/opencode/plugins
cp plugins/smart-heartbeat.js ~/.config/opencode/plugins/

# 3. 設定 opencode.json
# 請編輯 ~/.config/opencode/opencode.json
# 參考 opencode.json 進行配置
```

---

## 使用方式

### 啟動 OpenCode

```bash
cd /你的專案目錄
opencode
```

### 切換到 Smart Agent

- 按 **Tab** 鍵切換到 Smart Agent
- 或在訊息中使用 `@smart` 提及

### 範例工作流程

1. **建立多個任務：**
   ```
   請幫我建立三個任務：
   1. 重構 api 路由
   2. 新增錯誤處理
   3. 更新測試文件
   ```

2. **Smart Agent 會：**
   - 建立 3 個 Todo
   - 依序執行每個任務
   - 完成後自動繼續下一個
   - 全部完成後總結報告

3. **Heartbeat 插件會：**
   - 每次 Agent idle 時檢查進度
   - Toast 顯示剩餘任務數
   - 自動注入續行指令

---

## 架構設計要點

### 為什麼需要 Plugin + Agent 雙層設計？

- **Agent (`smart.md`)**：控制 LLM 的行為模式（語言、工具使用、工作流）
- **Plugin (`smart-heartbeat.js`)**：提供 LLM 外的系統層自動驅動（事件監聽、Toast、自動注入）

兩者相輔相成，Agent 負責「知道要做什麼」，Plugin 負責「在 Agent 停下來時把它叫醒」。

### 為什麼不使用 Subagent？

- Primary Agent 直接處理所有工作，Context 更完整
- 避免 Subagent 的狀態同步問題
- 簡化管理與除錯

### 為什麼使用 Plugins 而非純 Prompt？

- Plugins 可以監聽系統事件（session.idle）
- 可以呼叫 OpenCode API（session.todo、session.promptAsync）
- 可以顯示 Toast 通知
- 可以非同步執行，不阻塞 LLM 回應

---

## 疑難排解

### 插件沒有載入
```bash
# 檢查日誌
cat ~/.local/share/opencode/log/*.log | grep smart-heartbeat

# 確認檔案存在
ls -la ~/.config/opencode/plugins/smart-heartbeat.js
```

### Toast 沒有顯示
- 確認 OpenCode 為最新版本
- 在 TUI 模式中使用（非 `--pure` 模式）
- 檢查是否有其他插件衝突

### Agent 沒有自動繼續
- 確認 Todo 狀態為 `pending`（未被設為 completed）
- 檢查 `smart.md` 的「自動繼續機制」區塊是否正確
- 確認 Plugin 有正確載入（查看 Terminal 是否有 `[smart-heartbeat]` 日誌）
- 檢查是否使用 `--pure` 模式（會跳過外部插件）

---

## 檔案變更紀錄

| 路徑 | 用途 | 使用者可自訂？ |
|------|------|---------------|
| `~/.config/opencode/agents/smart.md` | Agent 行為與提示詞 | ✅ 可修改 |
| `~/.config/opencode/plugins/smart-heartbeat.js` | Heartbeat 插件 | ✅ 可修改 |
| `~/.config/opencode/opencode.json` | OpenCode 設定 | ✅ 可修改 |
