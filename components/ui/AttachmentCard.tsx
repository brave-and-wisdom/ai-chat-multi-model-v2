'use client'

import { useState } from 'react'

interface Attachment {
  type: 'image' | 'video' | 'file'
  url: string
  metadata?: any
}

interface AttachmentCardProps {
  attachment: Attachment
}

export default function AttachmentCard({ attachment }: AttachmentCardProps) {
  const [isImageExpanded, setIsImageExpanded] = useState(false)

  const handleImageClick = () => {
    setIsImageExpanded(true)
    window.open(attachment.url, '_blank')
  }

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

  if (attachment.type === 'image') {
    return (
      <div className="border rounded-lg overflow-hidden">
        <div className="relative group">
          <img
            src={attachment.url}
            alt="Generated"
            className="w-full max-w-md cursor-pointer hover:opacity-90 transition-opacity"
            onClick={handleImageClick}
          />
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black bg-opacity-50 rounded p-1 flex gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleCopyImage(attachment.url)
              }}
              className="text-white hover:bg-gray-700 rounded p-1"
              title="复制图片"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleDownloadImage(attachment.url)
              }}
              className="text-white hover:bg-gray-700 rounded p-1"
              title="下载图片"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          </div>
        </div>
        {attachment.metadata && (
          <div className="p-2 bg-gray-100 dark:bg-gray-700 text-xs text-gray-600 dark:text-gray-400">
            尺寸: {attachment.metadata.width}x{attachment.metadata.height} |
            格式: {attachment.metadata.format} |
            生成耗时: {attachment.metadata.generationTime}ms
          </div>
        )}
      </div>
    )
  }

  if (attachment.type === 'file') {
    const filename = attachment.metadata?.filename || 'unknown'
    const fileSize = attachment.metadata?.size ? `${(attachment.metadata.size / 1024).toFixed(2)} KB` : 'Unknown'

    return (
      <div className="border rounded-lg overflow-hidden">
        <div className="p-4 bg-gray-50 dark:bg-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <div>
              <div className="font-medium">{filename}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{fileSize}</div>
            </div>
          </div>
          <button
            onClick={() => {
              window.open(attachment.url, '_blank')
            }}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors text-sm"
          >
            下载
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <video
        src={attachment.url}
        controls
        className="w-full max-w-md bg-black"
      >
        您的浏览器不支持视频播放。
      </video>
      {attachment.metadata && (
        <div className="p-2 bg-gray-100 dark:bg-gray-700 text-xs text-gray-600 dark:text-gray-400">
          时长: {attachment.metadata.duration}秒 |
          格式: {attachment.metadata.format} |
          生成耗时: {attachment.metadata.generationTime}ms
        </div>
      )}
    </div>
  )
}