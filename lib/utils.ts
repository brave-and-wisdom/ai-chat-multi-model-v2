import type { UIMessage } from 'ai'

export function generateMockResponse(
  content: string,
  attachments?: Array<{
    type: 'image' | 'video'
    url: string
    metadata?: any
  }>
): Partial<UIMessage> {
  return {
    id: Date.now().toString(),
    role: 'assistant',
    parts: [
      {
        type: 'text',
        text: content
      }
    ],
    ...(attachments && { attachments })
  }
}

export function getPlaceholderImage(prompt: string) {
  const seed = encodeURIComponent(prompt.replace(/\s+/g, '-'))
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`
}

export function getPlaceholderVideo(duration: number = 10) {
  return `https://sample-videos.com/zip/10/mp4/Sample${duration}.mp4`
}