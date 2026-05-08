#!/bin/bash

# ============================================================
# Smart Agent Pack - OpenCode 一鍵安裝腳本
# ============================================================
# 此腳本會安裝 Smart Agent、Heartbeat 插件和 skills 到 OpenCode 環境
# ============================================================

set -e

# ---- 顏色 ----
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Smart Agent Pack 安裝腳本${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# ---- 檢查 OpenCode ----
echo -e "${YELLOW}[1/8] 檢查 OpenCode 是否已安裝...${NC}"
if command -v opencode &> /dev/null; then
    OPCODE_VERSION=$(opencode --version 2>&1 | head -1)
    echo -e "  ${GREEN}✅ OpenCode 已安裝: $OPCODE_VERSION${NC}"
else
    echo -e "  ${RED}❌ OpenCode 未安裝！${NC}"
    echo "  請先安裝 OpenCode:"
    echo "    curl -fsSL https://opencode.ai/install | bash"
    echo "  或使用 npm: npm install -g opencode-ai"
    exit 1
fi
echo ""

# ---- 設定目錄 ----
OPENCODE_CONFIG_DIR="$HOME/.config/opencode"
OPENCODE_AGENTS_DIR="$OPENCODE_CONFIG_DIR/agents"
OPENCODE_PLUGINS_DIR="$OPENCODE_CONFIG_DIR/plugins"
OPENCODE_SKILLS_DIR="$OPENCODE_CONFIG_DIR/skills"

PACK_DIR="$(cd "$(dirname "$0")" && pwd)"

echo -e "${YELLOW}[2/8] 建立必要的目錄...${NC}"
mkdir -p "$OPENCODE_AGENTS_DIR"
mkdir -p "$OPENCODE_PLUGINS_DIR"
mkdir -p "$OPENCODE_SKILLS_DIR"
echo -e "  ${GREEN}✅ 目錄已建立${NC}"
echo "    $OPENCODE_AGENTS_DIR"
echo "    $OPENCODE_PLUGINS_DIR"
echo "    $OPENCODE_SKILLS_DIR"
echo ""

# ---- 複製設定檔 ----
echo -e "${YELLOW}[3/8] 安裝設定檔...${NC}"
CONFIG_FILES=".caveman-active .gitignore oh-my-openagent.json opencode-mem.jsonc opencode.json"

for file in $CONFIG_FILES; do
    SRC="$PACK_DIR/$file"
    DST="$OPENCODE_CONFIG_DIR/$file"
    if [ -f "$SRC" ]; then
        if [ -f "$DST" ]; then
            cp "$DST" "${DST}.backup.$(date +%Y%m%d%H%M%S)"
            echo -e "  ${YELLOW}⚠️  備份: $file${NC}"
        fi
        cp "$SRC" "$DST"
        echo -e "  ${GREEN}✅ $file${NC}"
    fi
done
echo ""

# ---- 複製 package.json ----
echo -e "${YELLOW}[4/8] 安裝 package.json...${NC}"
if [ -f "$PACK_DIR/package.json" ]; then
    cp "$PACK_DIR/package.json" "$OPENCODE_CONFIG_DIR/package.json"
    echo -e "  ${GREEN}✅ package.json${NC}"
fi
if [ -f "$PACK_DIR/package-lock.json" ]; then
    cp "$PACK_DIR/package-lock.json" "$OPENCODE_CONFIG_DIR/package-lock.json"
    echo -e "  ${GREEN}✅ package-lock.json${NC}"
fi
echo ""

# ---- 複製 Agent 設定 ----
echo -e "${YELLOW}[5/8] 安裝 Smart Agent...${NC}"
AGENT_SRC="$PACK_DIR/agents/smart.md"
AGENT_DST="$OPENCODE_AGENTS_DIR/smart.md"

if [ -f "$AGENT_DST" ]; then
    cp "$AGENT_DST" "${AGENT_DST}.backup.$(date +%Y%m%d%H%M%S)"
    echo -e "  ${YELLOW}⚠️  備份原有設定${NC}"
fi

cp "$AGENT_SRC" "$AGENT_DST"
echo -e "  ${GREEN}✅ Smart Agent: $AGENT_DST${NC}"
echo ""

# ---- 複製 Plugin ----
echo -e "${YELLOW}[6/8] 安裝 Heartbeat Plugin...${NC}"
PLUGIN_SRC="$PACK_DIR/plugins/smart-heartbeat.js"
PLUGIN_DST="$OPENCODE_PLUGINS_DIR/smart-heartbeat.js"

if [ -f "$PLUGIN_DST" ]; then
    cp "$PLUGIN_DST" "${PLUGIN_DST}.backup.$(date +%Y%m%d%H%M%S)"
    echo -e "  ${YELLOW}⚠️  備份原有插件${NC}"
fi

cp "$PLUGIN_SRC" "$PLUGIN_DST"
echo -e "  ${GREEN}✅ Heartbeat Plugin: $PLUGIN_DST${NC}"

# 複製 Plugin README
README_SRC="$PACK_DIR/plugins/README.md"
README_DST="$OPENCODE_PLUGINS_DIR/README.md"
if [ -f "$README_SRC" ]; then
    cp "$README_SRC" "$README_DST"
    echo -e "  ${GREEN}✅ Plugin README: $README_DST${NC}"
fi
echo ""

# ---- 複製 Skills ----
echo -e "${YELLOW}[7/8] 安裝 Skills...${NC}"
if [ -d "$PACK_DIR/skills" ]; then
    # 複製自定義 skills 檔案
    for file in "$PACK_DIR/skills"/*.py "$PACK_DIR/skills"/*.md; do
        if [ -f "$file" ]; then
            basename_file=$(basename "$file")
            cp "$file" "$OPENCODE_SKILLS_DIR/$basename_file"
            echo -e "  ${GREEN}✅ $basename_file${NC}"
        fi
    done
    
    # 複製 skill 子目錄
    for dir in "$PACK_DIR/skills"/*/; do
        if [ -d "$dir" ]; then
            dirname=$(basename "$dir")
            mkdir -p "$OPENCODE_SKILLS_DIR/$dirname"
            cp -r "$dir"* "$OPENCODE_SKILLS_DIR/$dirname/"
            echo -e "  ${GREEN}✅ skills/$dirname/${NC}"
        fi
    done
fi
echo ""

# ---- 安裝完成 ----
echo -e "${YELLOW}[8/8] 驗證安裝...${NC}"
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Smart Agent Pack 已成功安裝！${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "  已安裝元件："
echo -e "    ${BLUE}📄 Smart Agent${NC}:     $OPENCODE_AGENTS_DIR/smart.md"
echo -e "    ${BLUE}⚡ Heartbeat Plugin${NC}: $OPENCODE_PLUGINS_DIR/smart-heartbeat.js"
echo -e "    ${BLUE}📖 Plugin README${NC}:   $OPENCODE_PLUGINS_DIR/README.md"
echo -e "    ${BLUE}🛠 Skills${NC}:          $OPENCODE_SKILLS_DIR"
echo ""
echo -e "  ${YELLOW}使用方式：${NC}"
echo "    1. 啟動 OpenCode:  opencode"
echo "    2. 按 Tab 切換到 Smart Agent"
echo "    3. 開始使用！"
echo ""
echo -e "  ${YELLOW}設定模型：${NC}"
echo "    如需變更模型請編輯: $OPENCODE_AGENTS_DIR/smart.md"
echo ""
echo -e "  ${YELLOW}更多說明：${NC}"
echo "    閱讀 install.md 了解完整架構"
echo ""
echo -e "  ${YELLOW}Plugin 設定：${NC}"
echo "    閱讀 $OPENCODE_PLUGINS_DIR/README.md 了解完整設定選項"
echo ""

# ---- 驗證 ----
echo -e "${BLUE}--- 檔案驗證 ---${NC}"
[ -f "$AGENT_DST" ] && echo -e "  ${GREEN}✅ Agent" || echo -e "  ${RED}❌ Agent"
[ -f "$PLUGIN_DST" ] && echo -e "  ${GREEN}✅ Plugin" || echo -e "  ${RED}❌ Plugin"
[ -f "$README_DST" ] && echo -e "  ${GREEN}✅ Plugin README" || echo -e "  ${RED}❌ Plugin README"
[ -d "$OPENCODE_SKILLS_DIR" ] && echo -e "  ${GREEN}✅ Skills" || echo -e "  ${RED}❌ Skills"

echo ""
echo -e "${GREEN}安裝完成！請啟動 OpenCode 開始使用 Smart Agent。${NC}"