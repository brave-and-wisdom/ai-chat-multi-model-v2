import { generateText, streamText, tool } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { z } from 'zod'

// 初始化 DeepSeek 模型
const deepseek = createOpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY || 'demo-key',
  baseURL: 'https://api.deepseek.com/v1',
})

// 初始化 GLM-Image 模型
const glmImage = createOpenAI({
  apiKey: process.env.GLM_API_KEY || 'demo-key',
  baseURL: 'https://open.bigmodel.cn/api/paas/v4',
})



export async function POST(req: Request) {
  try {
    const { messages } = await req.json()

    // 转换消息格式为模型需要的格式，处理文件
    const modelMessages = messages.map((msg: any) => {
      // 如果消息包含文件，将文件转换为模型支持的格式
      if (msg.parts && msg.parts.length > 0) {
        const parts = msg.parts.map((part: any) => {
          if (part.type === 'text') {
            return { type: 'text', text: part.text }
          } else if (part.type === 'file' && part.data) {
            // 如果是文件，返回base64编码的数据
            if (part.data instanceof File) {
              // 这里应该将文件转换为base64，但在实际项目中应该使用流式处理
              // 为了演示目的，我们返回一个URL
              return {
                type: 'file',
                data: part.data,
                metadata: {
                  filename: part.data.name,
                  mediaType: part.data.type,
                }
              }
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
          // 使用 generateText 调用 GLM-Image 模型生成图片
          console.log('生成图片:', prompt)

          // 构建图片生成的提示词
          const imagePrompt = `请根据以下描述生成一张高质量的手绘风格图片：
${prompt}

要求：
1. 手绘风格
2. 高质量细节
3. 清晰的主体
4. 适合知识展示`

          // 使用 generateText 调用 GLM-Image 模型
          const imageResult = await generateText({
            model: glmImage.chat('glm-image'),
            prompt: imagePrompt,
            maxOutputTokens: 1000,
            temperature: 0.7,
          })

          // 从结果中解析图片URL（假设GLM-Image返回包含图片URL的JSON）
          let imageUrl = ''
          let thumbnailUrl = ''

          try {
            // 假设返回的text中包含JSON格式的图片URL
            const imageResultData = JSON.parse(imageResult.text)
            imageUrl = imageResultData.imageUrl || imageResultData.url || ''
            thumbnailUrl = imageResultData.thumbnailUrl || imageUrl
          } catch (e) {
            // 如果不是JSON格式，直接使用返回的text
            imageUrl = imageResult.text
            thumbnailUrl = imageUrl
          }

          // 如果没有获取到图片URL，返回一个模拟的URL（用于演示）
          if (!imageUrl) {
            imageUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(prompt)}`
            thumbnailUrl = imageUrl
          }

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
- 生成的视频时长通常为5-30秒
- 支持多种视频类型：动画、实拍、混合等
- 如果用户没有指定类型，默认使用动画类型`,

      inputSchema: z.object({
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
          // 使用 generateText 调用 GLM 模型生成视频描述
          console.log('生成视频:', prompt, duration, type)

          // 构建视频生成的提示词
          const videoPrompt = `请根据以下描述生成一个视频内容：
${prompt}

要求：
- 时长：${duration}秒
- 类型：${type}
- 高质量内容
- 清晰的主题`

          // 使用 generateText 调用 GLM 模型
          const videoResult = await generateText({
            model: glmImage.chat('CogVideoX-3'), // 假设 GLM 支持视频生成
            prompt: videoPrompt,
            maxOutputTokens: 1000,
            temperature: 0.7,
          })

          // 从结果中解析视频URL（假设返回包含视频URL的JSON）
          let videoUrl = ''
          let thumbnailUrl = ''
          let previewUrl = ''

          try {
            const videoResultData = JSON.parse(videoResult.text)
            videoUrl = videoResultData.videoUrl || videoResultData.url || ''
            thumbnailUrl = videoResultData.thumbnailUrl || `https://via.placeholder.com/640x360?text=Video+Thumbnail`
            previewUrl = videoResultData.previewUrl || videoUrl
          } catch (e) {
            videoUrl = `https://sample-videos.com/zip/10/mp4/Sample${duration || '10'}.mp4`
            thumbnailUrl = `https://via.placeholder.com/640x360?text=Video+Thumbnail`
            previewUrl = videoUrl
          }

          return {
            videoUrl: videoUrl,
            thumbnailUrl: thumbnailUrl,
            previewUrl: previewUrl,
            metadata: {
              width: 1920,
              height: 1080,
              duration: parseInt(duration || '10'),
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