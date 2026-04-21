# AI多模态聊天应用

一个支持文本、图片和视频生成的智能聊天应用，基于 Next.js 14+ 和 Vercel AI SDK 构建。

## 功能特性

- 🗨️ **文本聊天** - 流畅的多轮对话体验
- 🖼️ **图片生成** - 根据描述生成手绘风格的知识图片
- 🎬 **视频生成** - 创建演示和教学视频
- ⚡ **流式响应** - 实时显示AI回复
- 🌓 **暗色模式** - 支持明暗主题切换
- 📱 **响应式设计** - 适配各种设备

## 技术栈

- **前端框架**: Next.js 14+ (App Router)
- **UI组件**: Tailwind CSS
- **AI SDK**: Vercel AI SDK
- **开发语言**: TypeScript
- **模型**: DeepSeek (意图识别)、阿里百炼 (图片/视频生成)

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

编辑 `.env.local` 文件，添加你的 API 密钥：

```env
# DeepSeek API Key
DEEPSEEK_API_KEY=your_deepseek_api_key_here

# 阿里百炼 API Key
BAILIAN_API_KEY=your_bailian_api_key_here

# 应用 URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. 启动开发服务器

```bash
npm run dev
```

在浏览器中打开 [http://localhost:3000](http://localhost:3000) 查看应用。

## 项目结构

```
.
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   ├── globals.css        # 全局样式
│   ├── layout.tsx         # 根布局
│   └── page.tsx           # 主页面
├── components/            # React 组件
│   └── MultimodalChat.tsx # 聊天组件
├── lib/                   # 工具库 (待实现)
├── public/                # 静态资源
└── ...                    # 其他配置文件
```

## 使用说明

### 文本聊天

直接在输入框中输入问题或需求，AI 会自动回复。

### 图片生成

输入包含以下关键词的请求：
- "帮我画一张..."
- "生成图片"
- "画一张"
- "帮我生成一张图"

示例：
- "帮我画一只可爱的猫"
- "生成一张关于春天的图片"

### 视频生成

输入包含以下关键词的请求：
- "帮我做一个视频..."
- "生成视频"
- "做一个视频"
- "帮我生成一个视频"

示例：
- "帮我做一个展示日出的视频"
- "生成一个关于编程教学的小视频"

## 开发说明

### AI 集成

项目集成了 DeepSeek 和阿里百炼 API：

1. **DeepSeek**: 用于理解和分析用户意图
2. **阿里百炼**: 用于生成图片和视频

### 流式响应

使用 Vercel AI SDK 的 `streamText` 实现流式响应，提供更好的用户体验。

## 待实现功能

- [ ] 后端 API 实现 (`/api/ai-sdk/multimodal`)
- [ ] 阿里百炼 API 集成
- [ ] 历史记录持久化
- [ ] 主题切换功能
- [ ] 图片编辑工具
- [ ] 更多 AI 模型集成

## 部署

### Vercel 部署

1. 将代码推送到 GitHub
2. 在 [Vercel](https://vercel.com) 导入项目
3. 配置环境变量
4. 部署

### 本地构建

```bash
npm run build
npm start
```

## 许可证

MIT License