# 🎬 互动短剧播放系统

Interactive Drama Streaming System - 一个支持分支剧情的互动视频播放平台

## ✨ 核心特性

- **无缝分支切换**：视频播放到决策点时自动弹出选项，点击后无缝切换到对应分支
- **智能 CDN 优化**：后端根据 CDN 缓存命中状态和人气评分智能推荐最优分支
- **HLS 流媒体支持**：使用 hls.js 支持 .ts 切片播放，实现视频预加载
- **剧情树可视化**：SVG 绘制完整剧情树，实时显示观看进度
- **实时状态同步**：垂直更新数据库，记录用户观看历史和 CDN 缓存状态

## 🏗️ 技术架构

### 后端 (Node.js + Express + MySQL)

```
backend/
├── src/
│   ├── server.js              # Express 服务入口
│   ├── database/
│   │   ├── connection.js      # MySQL 连接池
│   │   └── init.js            # 数据库初始化脚本
│   ├── controllers/
│   │   └── dramaController.js # 剧情业务逻辑
│   └── routes/
│       └── drama.js           # API 路由
├── package.json
└── .env
```

**核心 API**：
- `POST /api/v1/drama/options` - 获取下一分支选项
- `POST /api/v1/drama/select` - 记录分支选择
- `GET /api/v1/drama/tree/:id` - 获取剧情树结构
- `GET /api/v1/drama/history` - 获取用户观看历史

### 前端 (Vue 3 + Pinia + hls.js)

```
frontend/
├── src/
│   ├── main.js                # 应用入口
│   ├── App.vue
│   ├── router/
│   │   └── index.js           # 路由配置
│   ├── stores/
│   │   └── drama.js           # Pinia 状态管理
│   ├── components/
│   │   ├── DramaPlayer.vue    # 核心视频播放器
│   │   ├── BranchOptions.vue  # 分支选项弹窗
│   │   └── DramaTree.vue      # 剧情树可视化
│   └── views/
│       ├── PlayerView.vue     # 播放页面
│       └── TreeView.vue       # 剧情树页面
├── package.json
└── vite.config.js
```

**核心组件**：
- `DramaPlayer.vue` - HLS 视频播放器，支持时间点监听
- `BranchOptions.vue` - 倒计时分支选择弹窗
- `DramaTree.vue` - SVG 剧情树可视化

## 🗄️ 数据库设计

### drama_nodes - 剧情节点表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| drama_id | VARCHAR | 剧集 ID |
| node_id | VARCHAR | 节点 ID |
| title | VARCHAR | 节点标题 |
| video_url | VARCHAR | HLS 播放地址 |
| video_duration | INT | 视频时长(秒) |
| decision_time | INT | 决策时间点(秒) |
| is_ending | BOOLEAN | 是否结局 |

### user_watch_history - 用户观看历史表
### cdn_cache_status - CDN 缓存状态表
### drama_branches - 剧情分支表

## 🚀 快速开始

### 前置要求
- Node.js 16+
- MySQL 5.7+
- MySQL 用户需具备创建数据库权限

### 1. 初始化数据库

```bash
cd backend
npm install

# 配置 .env 文件中的数据库连接信息
npm run init-db
```

### 2. 启动后端服务

```bash
cd backend
npm run dev
```

服务将在 `http://localhost:3001` 启动

### 3. 启动前端服务

```bash
cd frontend
npm install
npm run dev
```

前端将在 `http://localhost:3000` 启动

### 4. 访问应用

- 播放页面：`http://localhost:3000/play/spy_story_001`
- 剧情树：`http://localhost:3000/tree/spy_story_001`

## 🎯 核心流程

### 分支选择流程

```
用户观看视频
    ↓
到达决策时间点 (decision_time)
    ↓
暂停播放，显示分支选项弹窗
    ↓
后台请求 /api/v1/drama/options
    ├─ 查询该节点所有分支
    ├─ 计算 CDN 缓存命中率
    ├─ 人气评分加权排序
    └─ 返回 TOP 2 分支
    ↓
后台静默预加载分支视频 (.ts 切片)
    ↓
用户点击选项 / 倒计时结束自动选择
    ↓
请求 /api/v1/drama/select
    ├─ 记录用户选择
    ├─ 更新人气评分
    └─ 更新 CDN 缓存命中
    ↓
无缝切换到分支视频播放
```

### CDN 智能推荐算法

```javascript
score = popularity_score * 0.6 + cdn_hit_rate * 100 * 0.4
```

- 人气评分占 60% 权重
- CDN 缓存命中率占 40% 权重
- 返回评分最高的两个分支

## 📊 预置样例数据

系统预置了一个间谍故事样例 (`spy_story_001`)：

```
start (故事开始)
   ├─ open_door (开门)
   │   ├─ trust_her (相信她) → 结局
   │   └─ question_her (质问她) → 结局
   └─ climb_wall (翻墙)
       ├─ hide_bush (躲进灌木丛) → 结局
       └─ enter_house (进入屋内) → 结局
```

## 🔧 配置说明

### 后端环境变量 (.env)

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=interactive_drama
PORT=3001
CDN_REGIONS=cn-east,cn-west,us-east,eu-west
```

## 🎨 界面预览

### 播放器界面
- 自定义播放控制栏
- 进度条显示决策点标记
- 分支预加载状态指示
- 观看历史侧边栏

### 分支选择弹窗
- 10 秒倒计时环形进度条
- 显示人气百分比和 CDN 命中率
- 热门选项高亮标记

### 剧情树看板
- 层级化节点布局
- 颜色区分节点状态
- 悬停显示节点详情
- 已观看路径高亮显示

## 📝 License

MIT
