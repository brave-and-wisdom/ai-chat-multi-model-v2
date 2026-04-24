# 多模态聊天应用技术文档

## 架构概览

### 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    前端 (Next.js + React)                    │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │               MultimodalChat 组件                        │ │
│ │  ┌─────────────────────────────────────────────────────┐ │ │
│ │  │              useChat Hook                          │ │ │
│ │  │  • 发送消息到 /api/ai-sdk/multimodal              │ │ │
│ │  │  • 处理流式响应                                   │ │ │
│ │  │  • 管理消息状态                                   │ │ │
│ │  └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                    后端 API                                 │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │              /api/ai-sdk/multimodal                   │ │
│ │  ┌─────────────────────────────────────────────────────┐ │ │
│ │  │            消息格式转换                           │ │ │
│ │  │  • UI消息格式 → 模型所需格式                      │ │ │
│ │  │  • 维护对话上下文                                 │ │ │
│ │  └─────────────────────────────────────────────────────┘ │ │
│ │                                                         │ │
│ │  ┌─────────────────────────────────────────────────────┐ │ │
│ │  │             streamText 调用                      │ │ │
│ │  │  • 使用 deepseek 模型分析意图                     │ │ │
│ │  │  • 根据意图决定工具调用                           │ │ │
│ │  └─────────────────────────────────────────────────────┘ │ │
│ │                                                         │ │
│ │  ┌─────────────────────────────────────────────────────┐ │ │
│ │  │              工具模块                             │ │ │
│ │  │  • generateImage (阿里百炼)                      │ │ │
│ │  │  • generateVideo (阿里百炼)                      │ │ │
│ │  └─────────────────────────────────────────────────────┘ │ │
│ │                                                         │ │
│ │  ┌─────────────────────────────────────────────────────┐ │ │
│ │  │              流式响应返回                         │ │ │
│ │  │  • 转换为SSE格式                                 │ │ │
│ │  │  • 保持连接稳定性                                 │ │ │
│ │  └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## 技术栈

- **前端框架**: Next.js 14+ + React 18+
- **AI SDK**: Vercel AI SDK (`ai`)
- **模型**:
  - 意图识别: DeepSeek
  - 图片生成: 阿里百炼
  - 视频生成: 阿里百炼
- **API路由**: `/api/ai-sdk/multimodal`
- **状态管理**: useChat Hook

## 详细实现

### 1. 前端组件实现

#### MultimodalChat 组件

```tsx
// components/MultimodalChat.tsx
'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useState, useRef } from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{
    type: 'image' | 'video';
    url: string;
    metadata?: any;
  }>;
}

export default function MultimodalChat() {
  const [input, setInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const {
    messages,
    status,
    error,
    sendMessage,
    stop,
    clearError,
    resumeStream
  } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/ai-sdk/multimodal',
    }),
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    
    setIsChatLoading(true);
    try {
      await sendMessage({ text: input });
      setInput('');
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={message.id || index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${
                message.role === 'user'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-gray-900'
              }`}
            >
              {message.content}
              
              {/* 处理图片和视频附件 */}
              {message.attachments?.map((attachment, idx) => (
                <div key={idx} className="mt-2">
                  {attachment.type === 'image' ? (
                    <div className="relative group">
                      <img
                        src={attachment.url}
                        alt="Generated"
                        className="max-w-full rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => handleImageClick(attachment.url)}
                      />
                      <div className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                        <div className="flex gap-2">
                          <button onClick={() => handleCopyImage(attachment.url)}>
                            复制
                          </button>
                          <button onClick={() => handleDownloadImage(attachment.url)}>
                            下载
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <video
                      src={attachment.url}
                      controls
                      className="max-w-full rounded-lg"
                    >
                      您的浏览器不支持视频播放。
                    </video>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {status === 'streaming' && (
          <div className="flex justify-start">
            <div className="bg-gray-200 text-gray-900 rounded-lg p-3">
              <div className="flex items-center space-x-2">
                <div className="animate-pulse">AI 正在思考</div>
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <form onSubmit={handleSend} className="p-4 border-t">
        <div className="flex space-x-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入消息..."
            className="flex-1 border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={status === 'streaming' || isChatLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || status === 'streaming' || isChatLoading}
            className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            发送
          </button>
        </div>
      </form>
      
      {/* 错误恢复选项 */}
      {error && (
        <div className="flex justify-center space-x-2 mt-2">
          <button
            onClick={clearError}
            className="text-sm text-blue-500 hover:text-blue-700"
          >
            清除错误
          </button>
          <button
            onClick={resumeStream}
            className="text-sm text-green-500 hover:text-green-700"
          >
            恢复对话
          </button>
        </div>
      )}
    </div>
  );
}
```

### 2. 后端 API 实现

#### API 路由 `/api/ai-sdk/multimodal`

```typescript
// app/api/ai-sdk/multimodal/route.ts
import { streamText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { z } from 'zod';
import { generateImageTool, generateVideoTool } from '@/lib/tools';

// 初始化 DeepSeek 模型
const deepseek = createOpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: 'https://api.deepseek.com/v1',
});

export async function POST(req: Request) {
  try {
    const { messages, data } = await req.json();
    
    // 转换消息格式为模型需要的格式
    const modelMessages = messages.map((msg: any) => ({
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content,
    }));

    // 创建工具定义
    const tools = {
      generateImage: generateImageTool(),
      generateVideo: generateVideoTool(),
    };

    // 调用 streamText 生成流式响应
    const result = await streamText({
      model: deepseek,
      messages: modelMessages,
      system: `你是一个多模态 AI 助手，可以帮助用户：
1. 进行文本对话
2. 生成手绘风格的知识图片
3. 生成视频

工具使用规则：
- generateImage: 当用户明确要求生成图片时使用（关键词：生成图片、画一张、帮我生成一张图、创建图片等）
- generateVideo: 当用户明确要求生成视频时使用（关键词：生成视频、做一个视频、帮我生成一个视频、创建视频等）
- 其他情况：使用普通文本回复

重要提示：
- 只有当用户明确表达生成图片或视频的意图时，才调用工具
- 如果用户只是询问"什么是图片生成"，不要调用工具，而是用文本解释
- 如果用户说"我想看看图片"，不要调用工具，而是询问用户想看什么图片

工具使用示例：
用户: "帮我生成一张图，内容是一只小猫"
→ 调用 generateImage({ prompt: "一只小猫" })
用户: "做一个视频，展示日出"
→ 调用 generateVideo({ prompt: "日出" })
用户: "什么是图片生成？"
→ 不调用工具，用文本解释图片生成的概念
用户: "你好"
→ 不调用工具，普通问候回复

现在，根据用户的输入，决定是否需要调用工具。`,
      tools,
      maxSteps: 1, // 限制只执行一步
    });

    // 返回流式响应
    return result.toDataStreamResponse();
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
```

### 3. 工具模块实现

#### 图片生成工具

```typescript
// lib/tools/image.ts
import { tool } from 'ai';
import { z } from 'zod';
import { generateImage as callBailianImage } from '@/lib/bailian/image';

export function generateImageTool() {
  return tool({
    description: `根据用户描述生成手绘风格的知识图片。
    
触发条件（满足以下任一条件即可）：
- 用户明确说"生成图片"、"画一张"、"帮我生成一张图"、"创建图片"、"制作图片"
- 用户说"我想要一张..."、"给我画一个..."、"帮我画..."
- 用户询问"能生成图片吗？"、"可以画图吗？"

使用场景：
- 用户想要生成知识图谱、概念图、示意图等
- 用户想要生成手绘风格的图片
- 用户想要可视化某个概念或想法

注意事项：
- 生成的图片为手绘风格，适合知识展示
- 支持复杂的图片描述
- 如果用户没有指定风格，默认使用手绘风格`,
    
    parameters: z.object({
      prompt: z.string()
        .describe('图片生成提示词，描述用户想要生成的图片内容。从用户输入中提取，如果用户没有明确说明，可以基于对话上下文推断。')
        .min(1, '请提供图片描述')
        .max(500, '图片描述不能超过500个字符'),
    }),
    
    execute: async ({ prompt }) => {
      try {
        // 调用阿里百炼图片生成API
        const result = await callBailianImage({
          prompt,
          style: 'hand-drawn', // 手绘风格
          size: '1024x1024',   // 标准尺寸
        });
        
        return {
          imageUrl: result.url,
          thumbnailUrl: result.thumbnailUrl || result.url,
          metadata: {
            width: result.width,
            height: result.height,
            format: result.format || 'png',
            size: result.size,
            generationTime: result.generationTime,
          }
        };
      } catch (error) {
        console.error('Image generation error:', error);
        throw new Error('图片生成失败，请稍后重试');
      }
    },
  });
}
```

#### 视频生成工具

```typescript
// lib/tools/video.ts
import { tool } from 'ai';
import { z } from 'zod';
import { generateVideo as callBailianVideo } from '@/lib/bailian/video';

export function generateVideoTool() {
  return tool({
    description: `根据用户描述生成视频内容。
    
触发条件（满足以下任一条件即可）：
- 用户明确说"生成视频"、"做一个视频"、"帮我生成一个视频"、"创建视频"、"制作视频"
- 用户说"我想要一个视频..."、"给我做个视频..."、"帮我生成..."
- 用户询问"能生成视频吗？"、"可以做视频吗？"

使用场景：
- 用户想要生成教学演示视频
- 用户想要生成产品展示视频
- 用户想要生成动画或实拍视频

注意事项：
- 生成的视频时长通常为5-30秒
- 支持多种视频类型：动画、实拍、混合等
- 如果用户没有指定类型，默认使用动画类型`,
    
    parameters: z.object({
      prompt: z.string()
        .describe('视频生成提示词，描述用户想要生成的视频内容。从用户输入中提取，如果用户没有明确说明，可以基于对话上下文推断。')
        .min(1, '请提供视频描述')
        .max(500, '视频描述不能超过500个字符'),
      
      duration: z.enum(['5', '10', '15', '30'])
        .optional()
        .default('10')
        .describe('视频时长（秒），可选值：5、10、15、30'),
      
      type: z.enum(['animation', 'live-action', 'mixed'])
        .optional()
        .default('animation')
        .describe('视频类型：animation（动画）、live-action（实拍）、mixed（混合）'),
    }),
    
    execute: async ({ prompt, duration, type }) => {
      try {
        // 调用阿里百炼视频生成API
        const result = await callBailianVideo({
          prompt,
          duration: parseInt(duration),
          type,
          resolution: '1920x1080', // 高清分辨率
        });
        
        return {
          videoUrl: result.url,
          thumbnailUrl: result.thumbnailUrl || '',
          previewUrl: result.previewUrl || result.url,
          metadata: {
            width: result.width,
            height: result.height,
            duration: result.duration,
            format: result.format || 'mp4',
            size: result.size,
            generationTime: result.generationTime,
            quality: 'high',
          }
        };
      } catch (error) {
        console.error('Video generation error:', error);
        throw new Error('视频生成失败，请稍后重试');
      }
    },
  });
}
```

### 4. 阿里百炼 API 封装

#### 图片生成 API

```typescript
// lib/bailian/image.ts
interface BailianImageRequest {
  prompt: string;
  style?: string;
  size?: string;
}

interface BailianImageResponse {
  url: string;
  thumbnailUrl?: string;
  width: number;
  height: number;
  format: string;
  size: number;
  generationTime: number;
}

export async function generateImage(params: BailianImageRequest): Promise<BailianImageResponse> {
  const response = await fetch('https://bailian.aliyuncs.com/api/v1/image/generate', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.BAILIAN_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...params,
      model: 'flux-pro', // 使用Flux Pro模型
      style: params.style || 'hand-drawn',
    }),
  });

  if (!response.ok) {
    throw new Error(`Bailian API error: ${response.statusText}`);
  }

  return response.json();
}
```

#### 视频生成 API

```typescript
// lib/bailian/video.ts
interface BailianVideoRequest {
  prompt: string;
  duration: number;
  type: 'animation' | 'live-action' | 'mixed';
  resolution?: string;
}

interface BailianVideoResponse {
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  width: number;
  height: number;
  duration: number;
  format: string;
  size: number;
  generationTime: number;
}

export async function generateVideo(params: BailianVideoRequest): Promise<BailianVideoResponse> {
  const response = await fetch('https://bailian.aliyuncs.com/api/v1/video/generate', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.BAILIAN_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...params,
      model: 'sora-v2', // 使用Sora V2模型
      quality: 'high',
    }),
  });

  if (!response.ok) {
    throw new Error(`Bailian API error: ${response.statusText}`);
  }

  return response.json();
}
```

### 5. 意图识别机制

系统通过以下方式进行意图识别：

1. **关键词匹配**：
   - 图片生成关键词：生成图片、画一张、帮我生成一张图、创建图片、制作图片、我想要一张、给我画一个、帮我画、能生成图片吗、可以画图吗
   - 视频生成关键词：生成视频、做一个视频、帮我生成一个视频、创建视频、制作视频、我想要一个视频、给我做个视频、能生成视频吗、可以做视频吗

2. **DeepSeek 模型分析**：
   - 使用 DeepSeek 模型理解用户意图
   - 根据系统提示词指导工具调用决策
   - 避免误触发（如询问概念时不调用工具）

3. **上下文维护**：
   - 保持完整的对话历史
   - 理解多轮对话中的意图延续
   - 处理模糊和混合意图

### 6. 流式响应处理

```typescript
// 处理流式响应的工具函数
export function processStreamResponse(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('No reader found in response');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  return new ReadableStream({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') {
                controller.close();
                return;
              }
              
              try {
                const parsed = JSON.parse(data);
                controller.enqueue(parsed);
              } catch (e) {
                // 忽略解析错误
              }
            }
          }
        }
      } catch (error) {
        controller.error(error);
      } finally {
        reader.releaseLock();
      }
    },
  });
}
```

## 环境变量配置

创建 `.env.local` 文件：

```env
# DeepSeek API Key
DEEPSEEK_API_KEY=your_deepseek_api_key

# 阿里百炼 API Key
BAILIAN_API_KEY=your_bailian_api_key

# 应用 URL（用于生成资源链接）
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 部署配置

### Vercel 部署

1. 将代码推送到 GitHub
2. 连接到 Vercel
3. 配置环境变量
4. 部署

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 性能优化

### 1. 前端优化

- **虚拟滚动**：处理大量消息时的性能
- **图片懒加载**：延迟加载图片资源
- **缓存策略**：缓存对话历史
- **Web Workers**：处理复杂计算

### 2. 后端优化

- **请求缓存**：缓存相同请求的结果
- **并发控制**：限制并发请求数量
- **连接池**：复用 HTTP 连接
- **错误重试**：实现指数退避重试机制

## 监控和日志

### 1. 请求日志

```typescript
// middleware.ts
import { NextResponse } from 'next/server';
import { withAxiom } from 'next-axiom';

export function middleware(request: Request) {
  return withAxiom(async (log) => {
    log.info('API request', {
      method: request.method,
      url: request.url,
      timestamp: new Date().toISOString(),
    });
    
    const response = NextResponse.next();
    return response;
  });
}
```

### 2. 性能监控

```typescript
// lib/performance.ts
export class PerformanceMonitor {
  private static timers = new Map<string, number>();

  static startTimer(name: string) {
    this.timers.set(name, performance.now());
  }

  static endTimer(name: string) {
    const start = this.timers.get(name);
    if (start) {
      const duration = performance.now() - start;
      console.log(`${name} took ${duration}ms`);
      this.timers.delete(name);
      return duration;
    }
    return 0;
  }
}
```

## 安全考虑

### 1. 输入验证

```typescript
// lib/validation.ts
import { z } from 'zod';

export const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(10000),
  attachments: z.array(z.object({
    type: z.enum(['image', 'video']),
    url: z.string().url(),
  })).optional(),
});
```

### 2. API 安全

- 使用 HTTPS
- 实施 CORS 策略
- 验证请求来源
- 限制请求频率

### 3. 内容安全

- 图片和视频内容审核
- 敏感信息过滤
- 用户行为监控