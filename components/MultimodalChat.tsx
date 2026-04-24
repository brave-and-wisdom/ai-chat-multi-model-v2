'use client'

import { useChat } from '@ai-sdk/react'
import { useState, useRef, useEffect } from 'react'
import AttachmentCard from '@/components/ui/AttachmentCard'
import { DefaultChatTransport } from 'ai'

export default function MultimodalChat() {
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

  const [input, setInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  console.log('当前消息数量:', messages.length); 


  // 处理消息数据，添加 attachments 属性
  const enhancedMessages = messages.map(msg => {
    // 调试：打印消息结构
    console.log('Message:', JSON.stringify(msg, null, 2))


    // 尝试解析工具调用结果
    let attachments: Array<{
      type: 'image' | 'video' | 'file'
      url: string
      metadata?: any
    }> = []

    // 1. 首先检查是否有 experimental_attachments（来自工具调用）
    // if (msg.experimental_attachments && Array.isArray(msg.experimental_attachments)) {
    //   attachments = msg.experimental_attachments.map((attachment: any) => ({
    //     type: attachment.type as 'image' | 'video' | 'file',
    //     url: attachment.url,
    //     metadata: attachment.metadata || {},
    //   }))
    // }
    // 2. 检查工具调用结果 (tool-result parts)
    if (msg.parts && Array.isArray(msg.parts)) {

      console.log('Tool Result Parts:', JSON.stringify(msg.parts, null, 2))
      // 先处理普通附件
      const normalAttachments = msg.parts
        .filter((part: any): part is { type: 'image' | 'file' } =>
          part.type === 'image' || part.type === 'file'
        )
        .map((part: any) => {
          if (part.type === 'image') {
            return {
              type: 'image' as const,
              url: part.image || part.url,
              metadata: {
                mediaType: part.mediaType,
                ...part.metadata,
              },
            }
          } else if (part.type === 'file') {
            return {
              type: 'file' as const,
              url: part.data || part.url,
              metadata: {
                filename: part.filename,
                mediaType: part.mediaType,
                ...part.metadata,
              },
            }
          }
          return null
        })
        .filter((item): item is NonNullable<typeof item> => item != null)

      if (normalAttachments.length > 0) {
        attachments = normalAttachments
      } else {
        // 检查工具调用结果 (tool-call 类型，如 tool-generateImage)
        const toolCallParts = msg.parts.filter((part: any) =>
          part.type?.startsWith('tool-') && part.type !== 'tool-result'
        ) as any[]
        for (const toolCall of toolCallParts) {
          const output = toolCall.output
          if (output) {
            if (output.imageUrl) {
              attachments.push({
                type: 'image',
                url: output.imageUrl,
                metadata: output.metadata || {},
              })
            }
            if (output.videoUrl) {
              attachments.push({
                type: 'video',
                url: output.videoUrl,
                metadata: output.metadata || {},
              })
            }
          }
        }

        // 如果没有找到，再检查 tool-result 类型
        if (attachments.length === 0) {
          const toolResultParts = (msg.parts.filter((part) => part.type === 'tool-result') as any[])
          for (const toolResult of toolResultParts) {
            const result = toolResult.result
            if (result) {
              if (result.imageUrl) {
                attachments.push({
                  type: 'image',
                  url: result.imageUrl,
                  metadata: result.metadata || {},
                })
              }
              if (result.videoUrl) {
                attachments.push({
                  type: 'video',
                  url: result.videoUrl,
                  metadata: result.metadata || {},
                })
              }
            }
          }
        }
      }
    }

    // 3. 检查 toolInvocations（某些版本的AI SDK使用此字段）
    const msgAny = msg as any
    if (attachments.length === 0 && msgAny.toolInvocations && Array.isArray(msgAny.toolInvocations)) {
      for (const invocation of msgAny.toolInvocations) {
        const result = invocation.result
        if (result) {
          if (result.imageUrl) {
            attachments.push({
              type: 'image',
              url: result.imageUrl,
              metadata: result.metadata || {},
            })
          }
          if (result.videoUrl) {
            attachments.push({
              type: 'video',
              url: result.videoUrl,
              metadata: result.metadata || {},
            })
          }
        }
      }
    }

    // 4. 检查 direct result（某些版本的AI SDK直接返回结果对象）
    if (attachments.length === 0 && msgAny.result) {
      const result = msgAny.result
      if (result.imageUrl) {
        attachments.push({
          type: 'image',
          url: result.imageUrl,
          metadata: result.metadata || {},
        })
      }
      if (result.videoUrl) {
        attachments.push({
          type: 'video',
          url: result.videoUrl,
          metadata: result.metadata || {},
        })
      }
    }

    return {
      ...msg,
      attachments,
    }
  })
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // 处理输入变化
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  // 处理文件选择
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setSelectedFiles(prev => [...prev, ...files])
  }

  // 移除已选择的文件
  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && selectedFiles.length === 0) return;

    setIsChatLoading(true);
    try {
      // 准备文件
      const fileParts = selectedFiles.map(file => ({
        type: 'file' as const,
        mediaType: file.type,
        url: URL.createObjectURL(file), // 创建本地 Data URL
        filename: file.name,
      }))

      // 发送消息，包含文本和文件
      await sendMessage({
        text: input,
        files: fileParts
      });

      setInput('');
      setSelectedFiles([]);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsChatLoading(false);
    }
  };

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // 处理图片点击
  const handleImageClick = (url: string) => {
    window.open(url, '_blank')
  }

  // 复制图片到剪贴板
  const handleCopyImage = async (url: string) => {
    try {
      const response = await fetch(url)
      const blob = await response.blob()

      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob
        })
      ])
      alert('图片已复制到剪贴板')
    } catch (err) {
      console.error('复制图片失败:', err)
      alert('复制图片失败，请手动下载')
    }
  }

  // 下载图片
  const handleDownloadImage = async (url: string) => {
    try {
      const response = await fetch(url)
      const blob = await response.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `image-${Date.now()}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(a.href)
    } catch (err) {
      console.error('下载图片失败:', err)
    }
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      {/* 头部 */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                AI多模态聊天助手
              </h1>
              <span className="ml-3 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100">
                在线
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <button className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
              <button className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 聊天区域 */}
      <main className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* 欢迎消息 */}
          {messages.length === 0 && (
            <div className="text-center py-8">
              <div className="mb-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-500 text-white">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                欢迎使用AI多模态聊天助手
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                我可以帮您进行文本对话，生成图片和视频。请告诉我您需要什么帮助？
              </p>
            </div>
          )}

          {/* 消息列表 */}
          {enhancedMessages.map((message, index) => (
            <div
              key={message.id || index}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-4 py-3 ${
                  message.role === 'user'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-md'
                }`}
              >
                <div className="text-sm font-medium mb-1">
                  {message.role === 'user' ? '您' : 'AI助手'}
                </div>
                <div className="whitespace-pre-wrap">
                  {message.parts?.find(part => part.type === 'text')?.text || ''}
                </div>

                {/* 处理附件 */}
                {message.attachments && message.attachments.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {message.attachments.map((attachment, idx) => (
                      <AttachmentCard key={idx} attachment={attachment} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* 加载状态 */}
          {status === 'streaming' && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-gray-800 rounded-lg px-4 py-3 shadow-md">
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

          {/* 错误提示 */}
          {error && (
            <div className="flex justify-start">
              <div className="bg-red-50 dark:bg-red-900 border border-red-200 dark:border-red-700 rounded-lg px-4 py-3">
                <div className="text-red-700 dark:text-red-200 text-sm">
                  {error.message || '发送消息时发生错误，请稍后重试'}
                </div>
              </div>
            </div>
          )}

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
                onClick={(e) => { e.preventDefault(); resumeStream(); }}
                className="text-sm text-green-500 hover:text-green-700"
              >
                恢复对话
              </button>
            </div>
          )}

          {/* 滚动锚点 */}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* 输入区域 */}
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="flex space-x-2">
            <div className="flex-1 space-y-2">
              {/* 已选择的文件预览 */}
              {selectedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  {selectedFiles.map((file, index) => (
                    <div key={index} className="flex items-center gap-2 bg-white dark:bg-gray-600 px-3 py-1 rounded-full text-sm">
                      <span className="truncate max-w-[150px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 文件输入 */}
              <div className="flex space-x-2">
                <label className="flex-shrink-0">
                  <input
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                    id="file-upload"
                    disabled={status === 'streaming' || isChatLoading}
                  />
                  <label
                    htmlFor="file-upload"
                    className="flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    附加文件
                  </label>
                </label>

                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={handleInputChange}
                  placeholder="输入消息..."
                  className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={status === 'streaming' || isChatLoading}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!input.trim() && selectedFiles.length === 0 || status === 'streaming' || isChatLoading}
              className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              <span>发送</span>
            </button>
          </form>

          {/* 使用提示 */}
          <div className="mt-3 text-xs text-gray-500 dark:text-gray-400 space-y-1">
            <p>💡 提示：您可以输入类似以下内容来生成图片或视频：</p>
            <p>
              • 生成图片：帮我画一张猫、画一只狗、生成一张关于春天的图片
            </p>
            <p>
              • 生成视频：帮我做一个视频、生成一个展示日出的视频
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}