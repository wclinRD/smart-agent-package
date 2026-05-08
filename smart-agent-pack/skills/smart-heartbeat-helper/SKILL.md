---
name: smart-heartbeat-helper
description: 指導 agent 如何與 Smart Heartbeat Plugin 協作，自動續行未完成的 todo 任務
license: MIT
compatibility: opencode
metadata:
  audience: all_agents
  workflow: task_continuation
---

## 這是什麼

Smart Heartbeat 是一個 OpenCode plugin，它會：
1. 監聽 `message.updated` 和 `session.idle` 事件
2. 檢查當前 session 是否有未完成的 todo 任務
3. 如果有的話，自動注入續行提示給 agent

這個 skill 告訴你**如何正確回應 Smart Heartbeat 的續行提示**。

---

## 當你收到續行提示時

Smart Heartbeat 會送出類似這樣的訊息：

> 還有 N 個任務未完成：
> 1. 任務 A
> 2. 任務 B
> 繼續執行「任務 A」，完成後用 todowrite 設為 completed。

### 你應該這樣做

1. **立即檢查 todo 列表** — 使用 `todowrite` 查詢當前所有任務
2. **找出第一個 `pending` 的任務** — 那就是你應該優先處理的項目
3. **開始執行該任務** — 如果需要外部資料，先檢查是否有對應的 skill 可用
4. **完成後更新狀態** — 用 `todowrite` 將該任務設為 `completed`
5. **不要停下來** — Smart Heartbeat 會自動偵測到還有未完成任務，再次觸發續行

### 你應該避免的行為

- ❌ **不要詢問使用者「是否要繼續」** — 續行是自動的，直接執行即可
- ❌ **不要停下來等待更多指令** — 依照續行提示中的任務描述繼續做
- ❌ **不要一次完成所有任務** — 一次專注處理一個，Heartbeat 會處理剩下的

---

## 與其他 Skill 搭配使用

當你收到續行提示且任務需要特定領域知識時，請先載入對應的 skill：

```text
# 例如需要查天氣時：
skill({ name: "openmeteo-weather-checker" })

# 需要查程式碼時：
skill({ name: "code-review" })
```

善用 skill 可以讓你的執行更精準有效率。

---

## 關於 `agent` 支援

這個 plugin 現在已支援多種 agent（`smart`、`plan`、`architect` 等）。
不論你被設定為哪個 agent，續行機制都會正常運作。
