# Smart Heartbeat Plugin

自動續行 plugin — 當 agent 有未完成的 todo 時，自動注入提示讓 agent 繼續執行。

---

## 安裝

在 `opencode.json` 中加入：

```json
{
  "plugin": [
    ["/Users/wclin/.config/opencode/plugins/smart-heartbeat.js", {
      "allowAllAgents": true,
      "countdownSeconds": 10,
      "minIntervalMs": 30000,
      "maxStuckCycles": 3
    }]
  ]
}
```

## 設定選項

| 參數 | 類型 | 預設值 | 說明 |
|---|---|---|---|
| `allowAllAgents` | boolean | `false` | 允許所有 agent 觸發續行 |
| `allowedAgents` | string[] | `["smart"]` | 允許續行的 agent 名稱列表 |
| `countdownSeconds` | number | `10` | 注入續行提示前的倒數秒數 |
| `minIntervalMs` | number | `30000` | 兩次注入之間的最小間隔 (ms) |
| `maxStuckCycles` | number | `3` | todo 無變化幾次後停止續行 |
| `skillHints` | array | `[]` | 續行提示中建議使用的 skill 列表 |

## 命令

在對話中輸入（不經 LLM，即時生效）：

```
/heartbeat on    開啟自動續行（預設）
/heartbeat off   關閉自動續行
```

也可在 TUI 中輸入 `/heartbeat` 觸發自動補全（需在 `opencode.json` 註冊 command）。

## 運作機制

```
使用者發送訊息
  → plugin 偵測 message.updated (role=user)
  → 檢查 /heartbeat 命令 → 即時切換開關

Assistant 回覆完成
  → plugin 偵測 message.updated (role=assistant)
  → 3 秒 debounce → checkAndContinue()
  → 檢查 todo 列表
  → 有未完成項目 → 倒數 N 秒 → 注入續行提示

對話閒置
  → plugin 偵測 session.idle
  → checkAndContinue() → 同上流程

卡住偵測
  → 每次注入前比較 todo 是否有變化
  → 連續 maxStuckCycles 次無變化 → 停止續行 + toast 警告
```

## 續行提示範例

當偵測到未完成的 todo 時，plugin 會注入類似以下內容：

```
還有 2 個任務未完成：
1. 查詢今日天氣狀況
2. 了解 Gemini CLI

繼續執行 "查詢今日天氣狀況"，完成後用 todowrite 設為 completed。
```

## 開發者備註

- Plugin 使用 ESM `export const SmartHeartbeat` 匯出
- 需透過 OpenCode plugin 系統載入（不支援直接 `require()`）
- 事件監聽：`message.updated`、`session.idle`、`session.error`、`session.aborted`、`session.deleted`
- 日誌位置：`/tmp/smart-heartbeat.log`（`DEBUG=true` 時啟用）
