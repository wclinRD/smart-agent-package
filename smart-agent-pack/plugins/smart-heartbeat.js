export const SmartHeartbeat = async ({ client, config }) => {
  const sessions = new Map();
  const COUNTDOWN_SECONDS = config?.countdownSeconds ?? 10;
  const MIN_INTERVAL_MS = config?.minIntervalMs ?? 30000;
  const DEBUG = true;
  const MAX_FAILURES = 5;
  const MAX_STUCK_CYCLES = config?.maxStuckCycles ?? 3;
  const logPath = "/tmp/smart-heartbeat.log";
  let logFile = null;
  try { const fs = require("fs"); fs.writeFileSync(logPath, ""); logFile = fs.createWriteStream(logPath, { flags: "a" }); } catch {}
  const log = (...args) => DEBUG && logFile && logFile.write(`[${new Date().toISOString()}] ` + args.join(" ") + "\n");
  const warn = (...args) => DEBUG && logFile && logFile.write(`[${new Date().toISOString()}] WARN: ` + args.join(" ") + "\n");
  const err = (...args) => {
    const msg = `[${new Date().toISOString()}] ERROR: ` + args.join(" ") + "\n";
    logFile ? logFile.write(msg) : console.error("[smart-heartbeat]", ...args);
  };
  // 允許的 agent 列表，預設向後相容
  const allowedAgents = config?.allowedAgents ?? ["smart"];
  // 是否允許所有 agent（當設為 true 時忽略 allowedAgents）
  const allowAllAgents = config?.allowAllAgents ?? false;
  // 要在續行提示中建議 agent 使用的 skill 列表
  const skillHints = config?.skillHints ?? [];

  function getState(sessionID) {
    let state = sessions.get(sessionID);
    if (!state) { 
      state = { currentAgent: null, consecutiveFailures: 0, stuckCount: 0, inProgress: false, enabled: true }; 
      sessions.set(sessionID, state); 
    }
    return state;
  }

  // 擴充 agent 偵測函數
  function detectAgent(event, state) {
    const props = event.properties || {};
    const info = props.info || {};
    
    // 擴充偵測路徑
    const eventAgent = 
      info.agent ||
      props.agent ||
      props.session?.agent ||
      props.session?.info?.agent ||
      props.session?.config?.agent ||
      props.sessionState?.agent;
    
    // 如果偵測到，更新快取
    if (eventAgent) {
      state.currentAgent = eventAgent;
      log("  detectAgent found:", eventAgent);
      return eventAgent;
    }
    
    // 如果沒偵測到但有快取，回傳快取
    return state.currentAgent;
  }

  // 從 event 中提取使用者訊息文字（嘗試多條路徑）
  function getUserMessageText(event) {
    const props = event.properties || {};
    const info = props.info || {};
    // 嘗試多種可能的文字位置
    return info?.text
      || props?.text
      || (Array.isArray(props?.parts) ? props.parts.map(p => p.text || "").join("") : null)
      || (Array.isArray(info?.parts) ? info.parts.map(p => p.text || "").join("") : null)
      || (props?.message?.text ?? null);
  }

  // HTTP 錯誤處理輔助函數
  function handleHttpError(error, context) {
    const status = error?.status || error?.statusCode;
    const msg = error?.message || "";
    
    if (status === 401 || msg.includes("unauthorized") || msg.includes("Unauthorized")) {
      warn(`${context}: 認證失敗 (401), 停止續行`);
      return { stop: true, msg: "認證失敗" };
    }
    if (status === 403 || msg.includes("forbidden") || msg.includes("Forbidden")) {
      warn(`${context}: 權限不足 (403), 停止續行`);
      return { stop: true, msg: "權限不足" };
    }
    if (status === 429 || msg.includes("rate limit") || msg.includes("Too Many Requests")) {
      warn(`${context}: 請求過多 (429), 稍後重試`);
      return { retry: true, msg: "請求過多，1分鐘後重試" };
    }
    return null;
  }

  // 從 session API fallback 取得 agent
  async function getAgentFromSession(sessionID) {
    try {
      const session = await client.session.get({ path: { id: sessionID } });
      const agent = session?.agent || session?.info?.agent || null;
      log("  getAgentFromSession:", agent);
      return agent;
    } catch (e) {
      const httpErr = handleHttpError(e, "getAgentFromSession");
      if (httpErr?.stop) return null;
      warn("getAgentFromSession failed:", e.message);
      return null;
    }
  }

  // 只清 timer/interval，保留 debounce（給 startCountdown 用）
  function cancelTimers(sessionID) {
    const state = sessions.get(sessionID);
    if (!state) return;
    if (state.timer) clearTimeout(state.timer);
    if (state.interval) clearInterval(state.interval);
    state.timer = null;
    state.interval = null;
  }

  function cancelAll(sessionID) {
    const state = sessions.get(sessionID);
    if (!state) return;
    cancelTimers(sessionID);
    if (state.debounce) clearTimeout(state.debounce);
    state.debounce = null;
  }

  async function showToast(message, variant) {
    try { await client.tui.showToast({ body: { message, variant } }); } catch (e) { warn("showToast failed:", e.message); }
  }

  async function getTodos(sessionID) {
    const resp = await client.session.todo({ path: { id: sessionID } });
    return resp?.data ?? [];
  }

  function getIncomplete(todos) {
    if (!Array.isArray(todos)) return [];
    return todos.filter(t => t.status !== "completed" && t.status !== "cancelled");
  }

  // 快取 todo 狀態，用於卡住偵測
  const todoSnapshots = new Map();
  function isTodoProgressStalled(sessionID, currentTodos) {
    const prev = todoSnapshots.get(sessionID);
    if (!prev) {
      // 首次記錄，非卡住
      todoSnapshots.set(sessionID, JSON.stringify(currentTodos));
      return false;
    }
    const curr = JSON.stringify(currentTodos);
    if (curr === prev) {
      // todo 沒任何變化 → 卡住
      return true;
    }
    // 有變化，更新快取
    todoSnapshots.set(sessionID, curr);
    return false;
  }

  async function injectContinuation(sessionID) {
    try {
      const todos = await getTodos(sessionID);
      const incomplete = getIncomplete(todos);
      if (!incomplete.length) {
        await showToast("所有任務已完成！", "success");
        return;
      }

      // 卡住偵測：todo 連續 N 次沒變化 → 停止自動續行
      if (isTodoProgressStalled(sessionID, todos)) {
        const stateStuck = getState(sessionID);
        stateStuck.stuckCount++;
        warn(`卡住偵測: todo 連續無變化 (${stateStuck.stuckCount}/${MAX_STUCK_CYCLES})`);
        if (stateStuck.stuckCount >= MAX_STUCK_CYCLES) {
          warn("卡住偵測: 已達最大次數，停止自動續行");
          await showToast("任務卡住，已停止自動續行。請手動檢查。", "error");
          return;
        }
        // 未達最大次數，仍嘗試續行，但加上警示標記
        await showToast(`注意：任務似乎卡住 (${stateStuck.stuckCount}/${MAX_STUCK_CYCLES})`, "warning");
      } else {
        // 有進展，重置卡住計數
        const stateOk = getState(sessionID);
        stateOk.stuckCount = 0;
      }

      // 列出未完成任務名稱，讓 AI 知道具體要做什麼
      const nextTask = incomplete.find(t => t.status === "pending") || incomplete[0];
      const taskNames = incomplete.map((t, i) => `${i+1}. ${t.content}`).join("\n");

      // 建立 skill 提示區塊（如果有的話）
      const skillBlock = skillHints.length > 0
        ? `\n\n可用技能（使用 skill 工具載入）：\n${skillHints.map((s, i) => `${i+1}. ${s.name} — ${s.desc}`).join("\n")}`
        : "";

      await showToast(`自動續行：${incomplete.length} 個任務`, "info");

      // 取得此 session 適用的 agent
      const state2 = getState(sessionID);
      const targetAgent = state2.currentAgent || allowedAgents[0];

      // Method A: inject prompt to trigger LLM continuation
      await client.session.prompt({
        path: { id: sessionID },
        body: {
          agent: targetAgent,
          parts: [{ type: "text", text: `還有 ${incomplete.length} 個任務未完成：\n${taskNames}${skillBlock}\n\n繼續執行 "${nextTask.content}"，完成後用 todowrite 設為 completed。` }],
          noReply: false,
        },
      });

      state2.consecutiveFailures = 0;
      state2.lastInjection = Date.now();

    } catch (e) {
      const httpErr = handleHttpError(e, "injectContinuation");
      if (httpErr?.stop) {
        const stateErr = getState(sessionID);
        stateErr.consecutiveFailures++;
        showToast(`續行失敗: ${httpErr.msg}`, "error");
        return;
      }
      err("inject error:", e?.stack || e?.message);
    }
  }

  function startCountdown(sessionID) {
    const state = getState(sessionID);
    if (state.timer) return;
    cancelTimers(sessionID);

    state.inProgress = true;
    log("  startCountdown, inProgress set to true");
    let sec = COUNTDOWN_SECONDS;
    showToast(`${sec}秒後繼續...`, "info");

    state.interval = setInterval(() => {
      sec--;
      if (sec > 0) showToast(`${sec}秒後繼續...`, "info");
    }, 1000);

    state.timer = setTimeout(async () => {
      cancelTimers(sessionID);
      try {
        await injectContinuation(sessionID);
      } finally {
        const s = getState(sessionID);
        s.inProgress = false;
        log("  timer done, inProgress set to false");
      }
    }, COUNTDOWN_SECONDS * 1000);
  }

  async function checkAndContinue(sessionID) {
    const state = getState(sessionID);
    const now = Date.now();
    if (now - (state.lastInjection || 0) < MIN_INTERVAL_MS) { log("  checkAndContinue skipped: lastInjection too recent"); return; }
    if (state.timer) { log("  checkAndContinue skipped: timer exists"); return; }
    if (state.consecutiveFailures >= MAX_FAILURES) { log("  checkAndContinue skipped: max failures reached (" + state.consecutiveFailures + ")"); return; }
    log("  checkAndContinue start");

    try {
      const todos = await getTodos(sessionID);
      log("  getTodos result:", todos?.length ?? "undefined/null");
      if (!todos?.length) { log("  -> no todos"); return; }
      if (!getIncomplete(todos).length) { log("  -> all completed"); return; }
      log("  -> have incomplete todos, start countdown");
      startCountdown(sessionID);
    } catch (e) {
      const httpErr = handleHttpError(e, "checkAndContinue");
      if (httpErr?.stop) {
        const stateErr = getState(sessionID);
        stateErr.consecutiveFailures++;
        showToast(`檢查失敗: ${httpErr.msg}`, "error");
        return;
      }
      err("checkAndContinue failed:", e.message);
    }
  }

  return {
    event: async ({ event }) => {
      try {
        log("event type:", event.type);
        const info = event.properties?.info;
        const sid = info?.sessionID || event.properties?.sessionID;
        log("  info role:", info?.role, "| sid:", sid);

        // 追蹤 tool 執行狀態
        const isToolRunning = event.type === "tool.started" || event.type === "tool.executing" || event.type === "tool.running";
        if (isToolRunning) {
          const sidTool = event.properties?.sessionID;
          if (sidTool) {
            log("  -> tool running, cancel pending debounce");
            const stateTool = getState(sidTool);
            if (stateTool.debounce) {
              clearTimeout(stateTool.debounce);
              stateTool.debounce = null;
            }
          }
        }

        if (event.type === "message.updated" && sid) {
          const state = getState(sid);

          // 使用新的 detectAgent 函數
          detectAgent(event, state);

          // 如果 config 設為 allowAllAgents 或 agent 在允許列表中，才繼續處理
          const isAgentAllowed = allowAllAgents
            || !state.currentAgent
            || allowedAgents.includes(state.currentAgent);

          log("  isAgentAllowed:", isAgentAllowed, "| allowed:", allowedAgents, "| currentAgent:", state.currentAgent);

          if (info?.role === "user") {
            // === /heartbeat on/off 命令處理 ===
            const msgText = getUserMessageText(event);
            if (msgText) {
              const trimmed = msgText.trim().toLowerCase();
              if (trimmed === "/heartbeat off" || trimmed === "/heartbeat  off") {
                state.enabled = false;
                cancelAll(sid);
                state.lastInjection = 0;
                log("  -> /heartbeat off, disabled continuation");
                await showToast("❤️‍🔥 Heartbeat 已關閉", "info");
                return; // 不繼續處理
              }
              if (trimmed === "/heartbeat on" || trimmed === "/heartbeat  on") {
                state.enabled = true;
                state.consecutiveFailures = 0;
                state.stuckCount = 0;
                log("  -> /heartbeat on, enabled continuation");
                await showToast("❤️ Heartbeat 已開啟", "success");
                return; // 不繼續處理
              }
            }

            // 如果 disabled，略過所有續行邏輯
            if (!state.enabled) {
              log("  -> user message, heartbeat disabled, skip");
              return;
            }

            if (state.inProgress) {
              log("  -> user message, skip cancel (inProgress)");
              state.lastInjection = 0;
            } else {
              log("  -> user message, cancel");
              cancelAll(sid);
              state.lastInjection = 0;
              state.consecutiveFailures = 0; // 重置失敗計數
              state.stuckCount = 0; // 重置卡住計數
            }
          } else if (info?.role === "assistant" && isAgentAllowed) {
            if (!state.enabled) {
              log("  -> assistant, heartbeat disabled, skip");
              return;
            }
            log("  -> assistant, start debounce");
            if (state.debounce) clearTimeout(state.debounce);
            state.debounce = setTimeout(() => {
              state.debounce = null;
              checkAndContinue(sid);
            }, 3000); // 延長 debounce 時間到 3 秒
          } else {
            log("  -> ignored (role:", info?.role, "isAgentAllowed:", isAgentAllowed, ")");
          }
        }

        if (event.type === "session.idle") {
          const sid2 = event.properties?.sessionID;
          if (sid2) {
            log("  -> session.idle, checkAndContinue");
            const state2 = getState(sid2);
            
            // 使用 detectAgent 函數
            detectAgent(event, state2);
            
            // 如果沒有快取的 agent，從 session API fallback 取得
            if (!state2.currentAgent) {
              const agent = await getAgentFromSession(sid2);
              if (agent) state2.currentAgent = agent;
            }

            // agent 過濾：同 message.updated 邏輯
            const isAgentAllowed = allowAllAgents
              || !state2.currentAgent
              || allowedAgents.includes(state2.currentAgent);

            if (isAgentAllowed) {
              if (!state2.enabled) {
                log("  -> session.idle, heartbeat disabled, skip");
                return;
              }
              checkAndContinue(sid2);
            } else {
              log("  -> session.idle, agent not allowed, skip");
            }
          }
        }

        if (event.type === "session.error" || event.type === "session.aborted") {
          const sid3 = event.properties?.sessionID;
          if (sid3) {
            log("  -> session.error/aborted, cancel continuation");
            cancelAll(sid3);
          }
        }

        if (event.type === "session.deleted") {
          const sid4 = event.properties?.sessionID;
          if (sid4) {
            log("  -> session.deleted, cleanup");
            cancelAll(sid4);
            sessions.delete(sid4);
          }
        }
      } catch (e) {
        err("event handler crash:", e?.stack || e?.message);
      }
    },
  };
};
