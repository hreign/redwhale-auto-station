#!/bin/bash

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

clear
echo "========================================="
echo "   RedWhale Auto Station Setup"
echo "========================================="
echo ""

UV_SOURCES=(
    "https://pypi.tuna.tsinghua.edu.cn/simple"
    "https://mirrors.aliyun.com/pypi/simple"
    "https://mirrors.cloud.tencent.com/pypi/simple"
)
UV_NAMES=("Tsinghua" "Aliyun" "Tencent")

uv_url=""

detect_os() {
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if command -v apt-get &> /dev/null; then
            echo "debian"
        elif command -v yum &> /dev/null; then
            echo "centos"
        elif command -v dnf &> /dev/null; then
            echo "fedora"
        elif command -v pacman &> /dev/null; then
            echo "arch"
        else
            echo "linux"
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        echo "macos"
    else
        echo "unknown"
    fi
}

OS=$(detect_os)
echo "Detected OS: $OS"
echo ""

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}[1/4] Checking Python...${NC}"
echo -e "${CYAN}=========================================${NC}"

if command -v python3 &> /dev/null; then
    echo "Python already installed:"
    python3 --version
elif command -v python &> /dev/null; then
    echo "Python already installed:"
    python --version
else
    echo "Python not found, installing..."
    
    if [[ "$OS" == "macos" ]]; then
        if command -v brew &> /dev/null; then
            echo "Installing via Homebrew..."
            brew install python@3.14
        else
            echo "Homebrew not found. Installing Homebrew first..."
            /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
            if [[ -f "/opt/homebrew/bin/brew" ]]; then
                eval "$(/opt/homebrew/bin/brew shellenv)"
            elif [[ -f "/usr/local/bin/brew" ]]; then
                eval "$(/usr/local/bin/brew shellenv)"
            fi
            brew install python@3.14
        fi
    elif [[ "$OS" == "debian" ]]; then
        sudo apt-get update && sudo apt-get install -y python3 python3-pip python3-venv
    elif [[ "$OS" == "centos" ]]; then
        sudo yum install -y python3 python3-pip
    elif [[ "$OS" == "fedora" ]]; then
        sudo dnf install -y python3 python3-pip
    elif [[ "$OS" == "arch" ]]; then
        sudo pacman -S python python-pip
    else
        echo -e "${RED}Cannot detect system, please install Python3 manually${NC}"
        exit 1
    fi
    echo -e "${GREEN}Python installed!${NC}"
fi
echo ""

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}[2/4] Checking uv...${NC}"
echo -e "${CYAN}=========================================${NC}"

if command -v uv &> /dev/null; then
    echo "uv already installed:"
    uv --version
else
    echo "uv not found."
    echo ""
    echo -e "${CYAN}[Select uv Mirror]${NC}"
    echo ""
    echo "  1. Tsinghua (Recommended)"
    echo "  2. Aliyun"
    echo "  3. Huawei"
    echo ""
    read -p "Select (1-3): " uv_choice
    
    uv_choice=${uv_choice:-1}
    if [[ ! "$uv_choice" =~ ^[1-3]$ ]]; then
        uv_choice=1
    fi
    
    UV_SOURCE_IDX=$((uv_choice - 1))
    uv_url="${UV_SOURCES[$UV_SOURCE_IDX]}"
    
    export UV_INDEX_URL="$uv_url"
    
    if curl -LsSf https://astral.sh/uv/install.sh | sh; then
        export PATH="$HOME/.local/bin:$PATH"
        SHELL_RC=""
        if [[ "$SHELL" == *"zsh"* ]]; then
            SHELL_RC="$HOME/.zshrc"
        elif [[ "$SHELL" == *"bash"* ]]; then
            [[ -f "$HOME/.bashrc" ]] && SHELL_RC="$HOME/.bashrc" || SHELL_RC="$HOME/.bash_profile"
        fi
        if [[ -n "$SHELL_RC" ]] && ! grep -q '.local/bin' "$SHELL_RC" 2>/dev/null; then
            echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$SHELL_RC"
        fi
        echo -e "${GREEN}uv installed!${NC}"
    else
        python3 -m pip install uv --index-url "$uv_url"
        echo -e "${GREEN}uv installed!${NC}"
    fi
fi
echo ""

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}[3/4] Getting project code...${NC}"
echo -e "${CYAN}=========================================${NC}"
echo "Project code ready"
echo ""

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}[4/4] Installing dependencies...${NC}"
echo -e "${CYAN}=========================================${NC}"
if [[ -f "bridge/pyproject.toml" ]]; then
    if [[ -n "$uv_url" ]]; then
        export UV_INDEX_URL="$uv_url"
    fi
    cd bridge
    uv sync
    cd ..
    echo -e "${GREEN}Python dependencies installed!${NC}"
else
    echo "bridge/pyproject.toml not found"
fi
echo ""

# Node.js 依赖
echo -e "${CYAN}Installing Node.js dependencies...${NC}"
if command -v pnpm &> /dev/null; then
    pnpm install
    echo -e "${GREEN}Node.js dependencies installed!${NC}"
else
    echo -e "${YELLOW}pnpm not found, please install pnpm first: npm install -g pnpm${NC}"
fi
echo ""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SHELL_RC=""
if [[ "$SHELL" == *"zsh"* ]]; then
    SHELL_RC="$HOME/.zshrc"
elif [[ "$SHELL" == *"bash"* ]]; then
    [[ -f "$HOME/.bashrc" ]] && SHELL_RC="$HOME/.bashrc" || SHELL_RC="$HOME/.bash_profile"
fi

if [[ -n "$SHELL_RC" ]] && [[ -f "$SCRIPT_DIR/rwhale" ]]; then
    if ! grep -q 'alias rwhale=' "$SHELL_RC" 2>/dev/null; then
        echo ""
        echo -e "${YELLOW}Add rwhale command to PATH?${NC}"
        read -p "Add? (y/n, default y): " add_alias
        add_alias=${add_alias:-y}
        if [[ "$add_alias" == "y" || "$add_alias" == "Y" ]]; then
            echo "" >> "$SHELL_RC"
            echo "# RedWhale Auto Station" >> "$SHELL_RC"
            echo "alias rwhale='$SCRIPT_DIR/rwhale'" >> "$SHELL_RC"
            echo -e "${GREEN}Added to $SHELL_RC${NC}"
        fi
    fi
fi

echo -e "${CYAN}=========================================${NC}"
echo -e "${CYAN}[5/5] Creating default folders...${NC}"
echo -e "${CYAN}=========================================${NC}"
mkdir -p "$SCRIPT_DIR/server/materials/images" 2>/dev/null || true
mkdir -p "$SCRIPT_DIR/server/data" 2>/dev/null || true
mkdir -p "$SCRIPT_DIR/server/tasks" 2>/dev/null || true
echo -e "${GREEN}Default folders created!${NC}"
echo ""

echo -e "${CYAN}=========================================${NC}"
echo -e "${GREEN}   Setup Complete!${NC}"
echo -e "${CYAN}=========================================${NC}"
echo ""
echo -e "${YELLOW}IMPORTANT: Please install browser extension first:${NC}"
echo "  Extension is in project extension/ directory"
echo "  Install: Open Chrome - Extensions - Load unpacked"
echo "  Select extension/ directory"
echo ""
echo "Start command:"
if [[ -n "$SHELL_RC" ]] && grep -q 'alias rwhale=' "$SHELL_RC" 2>/dev/null; then
    echo "  rwhale start"
else
    echo "  ./rwhale start"
fi
echo ""
echo "URL: http://localhost:12580"
