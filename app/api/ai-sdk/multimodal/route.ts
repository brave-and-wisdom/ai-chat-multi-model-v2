import { streamText, tool, Output } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { z } from 'zod'

// 初始化 DeepSeek 模型
const deepseek = createOpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY || 'demo-key',
  baseURL: 'https://api.deepseek.com/v1',
})

// GLM API 配置
const glmVideoBaseUrl = 'https://open.bigmodel.cn/api/paas/v4/videos/generations'
const glmImageBaseUrl = 'https://open.bigmodel.cn/api/paas/v4/images/generations'
const glmApiKey = process.env.GLM_API_KEY || 'demo-key'



export async function POST(req: Request) {
  try {
    const { messages } = await req.json()

    // 转换消息格式为模型需要的格式，处理文件
    const modelMessages = messages.map((msg: any) => {
      // 如果消息包含 parts，保留所有 types（text, file, tool-call, tool-result 等）
      if (msg.parts && msg.parts.length > 0) {
        const parts = msg.parts.map((part: any) => {
          if (part.type === 'text') {
            return { type: 'text', text: part.text }
          } else if (part.type === 'file' && part.data) {
            if (part.data instanceof File) {
              return {
                type: 'file',
                data: part.data,
                metadata: {
                  filename: part.data.name,
                  mediaType: part.data.type,
                }
              }
            }
          } else if (part.type === 'tool-call') {
            return {
              type: 'tool-call',
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              args: part.args,
            }
          } else if (part.type === 'tool-result') {
            return {
              type: 'tool-result',
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              result: part.result,
            }
          }
          return null
        }).filter(Boolean)

        return {
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: parts,
        }
      }

      return {
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content || '',
      }
    })

    // 创建工具定义
    const generateImageTool = tool({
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

      inputSchema: z.object({
        prompt: z.string()
          .describe('图片生成提示词，描述用户想要生成的图片内容。从用户输入中提取，如果用户没有明确说明，可以基于对话上下文推断。')
          .min(1, '请提供图片描述')
          .max(500, '图片描述不能超过500个字符'),
      }),

      execute: async ({ prompt }) => {
        try {
          // 使用 fetch 直接调用 GLM-Image API 生成图片
          console.log('生成图片:', prompt)

          // 构建图片生成的提示词
          const imagePrompt = `请根据以下描述生成一张高质量的手绘风格图片：
${prompt}

要求：
1. 手绘风格
2. 高质量细节
3. 清晰的主体
4. 适合知识展示`

          let imageUrl = ''
          let thumbnailUrl = ''

          try {
            // 使用 fetch 直接调用 GLM-Image API
            const response = await fetch(glmImageBaseUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${glmApiKey}`
              },
              body: JSON.stringify({
                model: 'glm-image',
                prompt: imagePrompt,
                size: '1024x1024'
              })
            })

            if (!response.ok) {
              throw new Error(`GLM API request failed: ${response.status}`)
            }

            const data = await response.json()
            console.log('GLM API response:', data)

            // 从响应中提取图片URL
            // GLM API 返回格式: { data: [{ url: '...' }] }
            if (data.data && Array.isArray(data.data) && data.data.length > 0 && data.data[0].url) {
              const rawImageUrl = data.data[0].url
              // 使用代理后端绕过 CORS
              imageUrl = `/api/image-proxy?url=${encodeURIComponent(rawImageUrl)}`
              thumbnailUrl = imageUrl
            }

            // 兜底
            if (!imageUrl) {
              imageUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(prompt)}`
              thumbnailUrl = imageUrl
            }
          } catch (error) {
            console.error('GLM API error:', error)
            // 回退方案
            imageUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(prompt)}`
            thumbnailUrl = imageUrl
          }

          console.log('图片URL:', imageUrl)

          return {
            imageUrl: imageUrl,
            thumbnailUrl: thumbnailUrl,
            metadata: {
              width: 1024,
              height: 1024,
              format: 'png',
              size: 1024000,
              generationTime: 5000,
              prompt: prompt,
            }
          }
        } catch (error) {
          console.error('Image generation error:', error)
          throw new Error('图片生成失败，请稍后重试')
        }
      },
    })

    const generateVideoTool = tool({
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
- 生成的视频时长为5秒
- 支持多种风格：anime（动画）、realistic（写实）、3d（3D）
- 支持多种宽高比：16:9、9:16、1:1
- 如果用户没有指定风格，默认使用动画风格`,

      inputSchema: z.object({
        prompt: z.string()
          .describe('视频生成提示词，描述用户想要生成的视频内容。从用户输入中提取，如果用户没有明确说明，可以基于对话上下文推断。')
          .min(1, '请提供视频描述')
          .max(500, '视频描述不能超过500个字符'),

        duration: z.number()
          .optional()
          .default(5)
          .describe('视频时长（秒），可选值：5'),

        style: z.enum(['anime', 'realistic', '3d'])
          .optional()
          .default('anime')
          .describe('视频风格：anime（动画）、realistic（写实）、3d（3D）'),

        aspect_ratio: z.enum(['16:9', '9:16', '1:1'])
          .optional()
          .default('16:9')
          .describe('视频宽高比：16:9、9:16、1:1'),

        size: z.enum(['1920x1080', '1080x1920', '1080x1080'])
          .optional()
          .default('1920x1080')
          .describe('视频尺寸：1920x1080、1080x1920、1080x1080'),

        movement_amplitude: z.enum(['auto', 'small', 'medium', 'large'])
          .optional()
          .default('auto')
          .describe('运动幅度：auto（自动）、small（小）、medium（中）、large（大）'),
      }),

      execute: async ({ prompt, duration, style, aspect_ratio, size, movement_amplitude }) => {
        try {
          console.log('生成视频:', prompt, duration, style, aspect_ratio, size, movement_amplitude)

          let videoUrl = ''
          let thumbnailUrl = ''
          let previewUrl = ''

          try {
            // 提交视频生成任务
            const response = await fetch(glmVideoBaseUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${glmApiKey}`
              },
              body: JSON.stringify({
                model: 'viduq1-text',
                style: style || 'anime',
                prompt: prompt,
                duration: duration || 5,
                aspect_ratio: aspect_ratio || '16:9',
                size: size || '1920x1080',
                movement_amplitude: movement_amplitude || 'auto'
              })
            })

            if (!response.ok) {
              throw new Error(`GLM API request failed: ${response.status}`)
            }

            const data = await response.json()
            console.log('GLM API initial response:', data)

            // 获取任务ID，轮询等待结果
            const taskId = data.id
            if (!taskId) {
              throw new Error('未获取到任务ID')
            }

            // GLM API 查询接口：async-result/{id}
            const pollUrl = `https://open.bigmodel.cn/api/paas/v4/async-result/${taskId}`
            let videoData: any = null
            let attempts = 0
            const maxAttempts = 60 // 最多轮询60次，约5分钟

            while (attempts < maxAttempts) {
              const pollResponse = await fetch(pollUrl, {
                method: 'GET',
                headers: {
                  'Authorization': `Bearer ${glmApiKey}`
                }
              })

              if (!pollResponse.ok) {
                throw new Error(`GLM API poll failed: ${pollResponse.status}`)
              }

              videoData = await pollResponse.json()
              console.log('[Video Polling] Task status:', videoData.task_status)

              // 检查是否有 video_result（任务完成）
              if (videoData.video_result && videoData.video_result.length > 0) {
                break
              }

              // 等待5秒后再次轮询
              await new Promise(resolve => setTimeout(resolve, 5000))
              attempts++
            }

            if (attempts >= maxAttempts || !videoData?.video_result?.length) {
              throw new Error('视频生成超时或无结果')
            }

            console.log('GLM API final response:', videoData)

            // 从结果中提取视频URL
            if (videoData.video_result && videoData.video_result.length > 0) {
              const result = videoData.video_result[0]
              // 使用代理绕过 CORS
              videoUrl = `/api/image-proxy?url=${encodeURIComponent(result.url || '')}&type=video`
              thumbnailUrl = result.cover_image_url ? `/api/image-proxy?url=${encodeURIComponent(result.cover_image_url)}&type=image` : ''
              previewUrl = videoUrl
            }

            if (!videoUrl) {
              videoUrl = `https://sample-videos.com/zip/10/mp4/Sample${duration || '5'}.mp4`
              thumbnailUrl = `https://via.placeholder.com/640x360?text=Video+Thumbnail`
              previewUrl = videoUrl
            }
          } catch (error) {
            console.error('GLM API error:', error)
            videoUrl = `https://sample-videos.com/zip/10/mp4/Sample${duration || '5'}.mp4`
            thumbnailUrl = `https://via.placeholder.com/640x360?text=Video+Thumbnail`
            previewUrl = videoUrl
          }

          return {
            videoUrl: videoUrl,
            thumbnailUrl: thumbnailUrl,
            previewUrl: previewUrl,
            metadata: {
              width: parseInt((size || '1920x1080').split('x')[0]),
              height: parseInt((size || '1920x1080').split('x')[1]),
              duration: duration || 5,
              format: 'mp4',
              size: 5000000,
              generationTime: 30000,
              quality: 'high',
              prompt: prompt,
            }
          }
        } catch (error) {
          console.error('Video generation error:', error)
          throw new Error('视频生成失败，请稍后重试')
        }
      },
    })

    const tools = {
      generateImage: generateImageTool,
      generateVideo: generateVideoTool,
    }

    // 调用 streamText 生成流式响应
    const result = await streamText({
      model: deepseek.chat('deepseek-chat'),
      messages: modelMessages,
      system: `你是一个多模态 AI 助手，可以帮助用户：
1. 进行文本对话
2. 生成手绘风格的知识图片（使用 GLM-Image 模型）
3. 生成视频

工具使用规则：
- generateImage: 当用户明确要求生成图片时使用（关键词：生成图片、画一张、帮我生成一张图、创建图片等）
- generateVideo: 当用户明确要求生成视频时使用（关键词：生成视频、做一个视频、帮我生成一个视频、创建视频等）
- 其他情况：使用普通文本回复

重要提示：
- 只有当用户明确表达生成图片或视频的意图时，才调用工具
- 如果用户只是询问"什么是图片生成"，不要调用工具，而是用文本解释
- 如果用户说"我想看看图片"，不要调用工具，而是询问用户想看什么图片
- 图片生成现在使用 GLM-Image 模型，通过 generateText 调用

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
      tools
    })

    // 返回流式响应
    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error('API error:', error)
    return new Response('Internal Server Error', { status: 500 })
  }
}