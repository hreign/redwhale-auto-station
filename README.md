# 小红鲸工作台 (RedWhale Auto Station)

基于 [xiaohongshu-skills](https://github.com/autoclaw-cc/xiaohongshu-skills) 的个人社媒运营助手，提供素材管理、文章编排、定时发布及 AI 文案生成的一站式解决方案。


[中文](#目录) | [English](#english)

---

### 目录

- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [命令说明](#命令说明)
- [项目结构](#项目结构)
- [素材设置](#素材设置)
- [配置说明](#配置说明)
- [AI 文案生成](#ai-文案生成)
- [浏览器扩展](#浏览器扩展)
- [API 接口](#api-接口)

### 功能特性

- **素材管理**：图片按标签分类管理，自动同步文件系统与数据库
- **文章管理**：新建、编辑、删除文章，支持 CSV/Excel 批量导入
- **AI 文案生成**：接入 OpenAI 兼容 API，流式打字机效果生成小红书风格文案
- **定时发布**：APScheduler 驱动，灵活配置时间窗口与发布规则
- **Web 管理后台**：Jinja2 + HTMX 构建，无需前端构建工具
- **浏览器扩展**：Chrome 扩展桥接，模拟真人操作实现自动化发布
- **跨平台**：Windows、macOS、Linux 全平台支持

### 技术栈

| 组件 | 技术 |
|------|------|
| 后端框架 | FastAPI (Python ≥ 3.11) |
| 数据库 | SQLite + SQLAlchemy 2.0 |
| 前端 | Jinja2 + HTMX 1.9 |
| 任务调度 | APScheduler (AsyncIOScheduler) |
| 浏览器桥接 | WebSocket + Chrome DevTools Protocol |
| 包管理器 | uv |

### 快速开始

#### Windows

```batch
setup.bat
rwhale.bat start
```

#### macOS / Linux

```bash
chmod +x setup.sh
./setup.sh
./rwhale start
```

#### 手动安装

```bash
git clone <repo-url>
cd redwhale-auto-station
uv sync
uv run python main.py
```

访问 [http://localhost:12580](http://localhost:12580)

### 命令说明

| 命令 | 说明 |
|------|------|
| `rwhale start` | 启动 Web 服务 + 桥接服务 |
| `rwhale stop` | 停止所有服务 |
| `rwhale restart` | 重启所有服务 |
| `rwhale status` | 查看服务运行状态 |

### 项目结构

```
redwhale-auto-station/
├── main.py                 # FastAPI 入口，路由挂载
├── config.py               # 配置管理器（标签/任务 CRUD）
├── database.py             # SQLAlchemy 引擎与会话
│
├── models/                 # 数据模型
│   ├── article.py          # 文章 + 文章-素材关联
│   ├── material.py         # 图片素材
│   ├── publish_log.py      # 发布日志
│   ├── tag.py              # 标签
│   └── task.py             # 发布任务配置
│
├── routers/                # API 路由
│   ├── dashboard.py        # / 仪表盘
│   ├── articles.py         # /articles 文章管理
│   ├── materials.py        # /materials 素材管理
│   ├── logs.py             # /logs 发布日志
│   ├── tasks.py            # /settings 发布设置
│   └── api.py              # /api JSON 接口
│
├── services/               # 业务逻辑
│   ├── publisher.py        # 发布执行器
│   ├── scheduler.py        # APScheduler 调度器
│   ├── material_sync.py    # 文件系统 ↔ DB 同步
│   └── utils.py            # 工具函数
│
├── scripts/                # CLI 与自动化
│   ├── cli.py              # 统一 CLI（15+ 子命令）
│   ├── bridge_server.py    # WebSocket 桥接服务
│   ├── image_downloader.py # 图片下载器
│   └── xhs/                # 小红书自动化库
│       ├── bridge.py       # BridgePage（WS 客户端）
│       ├── publish.py      # 图文发布
│       ├── publish_video.py# 视频发布
│       ├── feeds.py        # Feed 获取
│       ├── search.py       # 搜索
│       ├── comment.py      # 评论互动
│       ├── login.py        # 登录（二维码/手机）
│       └── ...
│
├── templates/              # Jinja2 模板
│   ├── base.html           # 布局（侧边栏、模态框、Toast）
│   ├── articles.html       # 文章管理 + AI 配置
│   ├── dashboard.html      # 仪表盘
│   ├── materials.html      # 素材管理
│   ├── settings.html       # 发布设置
│   ├── logs.html           # 发布日志
│   └── partials/           # HTMX 局部模板
│
├── extension/              # Chrome 扩展（Manifest V3）
│   ├── manifest.json
│   ├── background.js       # Service Worker（WS ↔ CDP 桥接）
│   ├── content.js          # 内容脚本
│   ├── interceptor.js      # 请求拦截器
│   ├── netlogger.js        # 网络日志
│   └── popup.html/js       # 弹出面板
│
├── materials/              # 素材目录（用户数据，不入库）
│   ├── images/             # 图片（按标签分子文件夹）
│
├── data/                   # SQLite 数据库（用户数据，不入库）
├── tasks/                  # 任务执行临时目录
│
├── rwhale / rwhale.bat     # 启动脚本
├── setup.sh / setup.bat    # 安装脚本
├── pyproject.toml          # 项目配置与依赖
└── uv.lock                 # 锁定依赖
```

### 素材设置

#### 图片

将图片放入 `materials/images/`，按标签组织子文件夹：

```
materials/images/
├── 美食/
├── 旅游/
└── 生活/
```

### 配置说明

访问设置页面 [http://localhost:12580/settings](http://localhost:12580/settings) 配置：

- **发布时间窗口**：设置每日发布的时间段及每个时段发布数量
- **图片数量范围**：每篇文章最小/最大配图数
- **标签规则**：按标签优先级筛选素材
- **自动化开关**：启动/暂停定时发布任务

### AI 文案生成

文章管理页面提供 AI 文案生成功能，支持 OpenAI 兼容 API。

#### 配置

1. 进入文章管理页，点击 **AI配置** 按钮
2. 填写 BaseURL（如 `https://api.openai.com`）和 API Key
3. 点击 **获取模型** 拉取可用模型列表，或手动输入模型名称
4. 开启/关闭流式传输（打字机效果）
5. 保存配置（存储于浏览器本地存储）

#### 使用

1. 新建文章，填写标题（可选）
2. 在内容框输入提示词，或留空
3. 点击 **AI生成** 按钮
4. 选择是否使用当前内容作为提示词，或重新输入
5. 系统自动发送请求，内容流式写入文本框
6. 生成完成后可编辑修改，满意后保存

> **注意**：AI 配置仅保存在当前浏览器中，更换设备或清空浏览器数据需重新配置。

### 浏览器扩展

1. 打开 Chrome → 扩展程序 → 开发者模式
2. 点击"加载已解压的扩展程序"
3. 选择 `extension/` 目录
4. 确保桥接服务已运行（`rwhale start` 会自动启动）
5. 扩展将连接至 `ws://localhost:9333`

扩展通过 Chrome DevTools Protocol 模拟真人操作，支持：

- 图文内容发布
- 视频发布
- Feed 浏览与搜索
- 评论互动
- 风险扫描与自动化检测规避

### API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 仪表盘 |
| GET | `/settings` | 发布设置页面 |
| GET | `/articles` | 文章管理 |
| GET | `/materials` | 素材管理 |
| GET | `/logs` | 发布日志 |
| GET | `/api/status` | 系统运行状态 |
| GET | `/api/materials/stats` | 素材统计数据 |
| GET | `/api/logs/stats` | 发布统计数据 |

---

## English

A personal social media assistant built on [xiaohongshu-skills](https://github.com/autoclaw-cc/xiaohongshu-skills), providing material management, article drafting, scheduled publishing, and AI-powered copywriting in one integrated solution.

### Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Commands](#commands)
- [Project Structure](#project-structure-1)
- [Material Setup](#material-setup-1)
- [Configuration](#configuration-1)
- [AI Copywriting](#ai-copywriting)
- [Browser Extension](#browser-extension-1)
- [API Endpoints](#api-endpoints-1)

### Features

- **Material Management**: Tag-based image/text organization with filesystem sync
- **Article Management**: CRUD operations with CSV/Excel batch import
- **AI Copywriting**: OpenAI-compatible API integration with streaming typewriter effect
- **Scheduled Publishing**: APScheduler-driven with configurable time windows
- **Web Dashboard**: Jinja2 + HTMX, no frontend build step required
- **Browser Extension**: Chrome extension bridge for human-like automation
- **Cross-platform**: Windows, macOS, Linux

### Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | FastAPI (Python ≥ 3.11) |
| Database | SQLite + SQLAlchemy 2.0 |
| Frontend | Jinja2 + HTMX 1.9 |
| Scheduler | APScheduler (AsyncIOScheduler) |
| Browser Bridge | WebSocket + CDP |
| Package Manager | uv |

### Quick Start

#### Windows

```batch
setup.bat
rwhale.bat start
```

#### macOS / Linux

```bash
chmod +x setup.sh
./setup.sh
./rwhale start
```

#### Manual Setup

```bash
git clone <repo-url>
cd redwhale-auto-station
uv sync
uv run python main.py
```

Access [http://localhost:12580](http://localhost:12580)

### Commands

| Command | Description |
|---------|-------------|
| `rwhale start` | Start all services |
| `rwhale stop` | Stop all services |
| `rwhale restart` | Restart all services |
| `rwhale status` | Check service status |

### Project Structure

```
redwhale-auto-station/
├── main.py                 # FastAPI entry point
├── config.py               # Configuration manager (tags/tasks CRUD)
├── database.py             # SQLAlchemy engine & sessions
├── models/                 # ORM models
├── routers/                # API route handlers
├── services/               # Business logic layer
├── scripts/                # CLI & automation
│   ├── cli.py              # Unified CLI (15+ commands)
│   ├── bridge_server.py    # WebSocket bridge service
│   └── xhs/                # Xiaohongshu automation library
├── templates/              # Jinja2 HTML templates
├── extension/              # Chrome extension (V3)
├── materials/              # User content files (gitignored)
├── data/                   # SQLite database (gitignored)
├── tasks/                  # Task execution temp dir
├── rwhale / rwhale.bat     # Launcher scripts
├── setup.sh / setup.bat    # Setup scripts
├── pyproject.toml          # Project configuration
└── uv.lock                 # Lockfile
```

### Material Setup

#### Images

Place images in `materials/images/`, organized by tags as subdirectories:

```
materials/images/
├── food/
├── travel/
└── lifestyle/
```

### Configuration

Access the Settings page at [http://localhost:12580/settings](http://localhost:12580/settings) to configure:

- **Publishing time windows** with per-window article count
- **Image count range** per article (min/max)
- **Tag rules** for material priority filtering
- **Automation toggle** to enable/disable scheduled tasks

### AI Copywriting

The article management page includes AI-powered copywriting via OpenAI-compatible APIs.

#### Setup

1. Navigate to Articles → click **AI Config**
2. Enter BaseURL (e.g., `https://api.openai.com`) and API Key
3. Click **Fetch Models** to retrieve available models, or type a custom model name
4. Toggle streaming (typewriter effect) on/off
5. Save (stored in browser localStorage)

#### Usage

1. Create a new article, optionally fill in the title
2. Enter a prompt in the content field, or leave it blank
3. Click **AI Generate**
4. Choose to use the current content as the prompt, or enter a new one
5. Content streams into the textarea in real-time
6. Edit and save when satisfied

> **Note**: AI configuration is stored per-browser. It will need to be reconfigured if you switch devices or clear browser data.

### Browser Extension

1. Open Chrome → Extensions → Developer mode
2. Click "Load unpacked"
3. Select the `extension/` directory
4. Ensure the bridge service is running (`rwhale start`)
5. The extension connects to `ws://localhost:9333`

The extension uses Chrome DevTools Protocol for human-like automation:

- Image & video publishing
- Feed browsing and search
- Comment interaction
- Risk detection and automation bypass

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Dashboard |
| GET | `/settings` | Publishing settings |
| GET | `/articles` | Article management |
| GET | `/materials` | Material management |
| GET | `/logs` | Publishing logs |
| GET | `/api/status` | System status |
| GET | `/api/materials/stats` | Material statistics |
| GET | `/api/logs/stats` | Publishing statistics |

## License

MIT
