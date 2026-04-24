import { NextRequest, NextResponse } from 'next/server'

/**
 * 媒体代理 API（图片和视频）
 *
 * 用于解决外部 CDN/OSS 媒体的 CORS 问题。
 * 前端请求此 API，后端先下载远程资源，再返回给前端，同时添加 CORS 响应头。
 */
export async function GET(request: NextRequest) {
  try {
    const url = request.nextUrl.searchParams.get('url')
    const type = request.nextUrl.searchParams.get('type') || 'image' // 'image' 或 'video'

    if (!url) {
      return NextResponse.json(
        { error: 'Missing url parameter' },
        { status: 400 }
      )
    }

    const isVideo = type === 'video'
    const resourceType = isVideo ? 'video' : 'image'
    console.log(`[${resourceType.charAt(0).toUpperCase() + resourceType.slice(1)} Proxy] Fetching:`, url)

    // 获取远程资源
    const response = await fetch(url, {
      headers: {
        // 模拟浏览器请求头
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': isVideo ? 'video/mp4,video/x-m4v,video/*' : 'image/*,*/*',
      },
      timeout: isVideo ? 30000 : 10000, // 视频超时更长
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch ${resourceType}: ${response.status}`)
    }

    // 获取内容类型
    let contentType = response.headers.get('content-type')
    if (!contentType) {
      // 基于扩展名推断
      contentType = isVideo ? 'video/mp4' : 'image/png'
    } else if (isVideo && !contentType.startsWith('video/')) {
      // 如果服务器返回错误的 content-type，修正它
      contentType = 'video/mp4'
    }

    // 读取资源数据
    const body = await response.arrayBuffer()

    // 创建响应并添加 CORS 头部
    const proxyResponse = new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        // 核心：允许任何来源访问（生产环境可限制为特定域名）
        'Access-Control-Allow-Origin': '*',
        // 允许的请求头
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        // 允许的 HTTP 方法
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        // 预检缓存时间
        'Access-Control-Max-Age': '86400',
        // 启用范围请求（支持视频拖拽播放）
        'Accept-Ranges': 'bytes',
        'Cache-Control': isVideo ? 'public, max-age=3600' : 'public, max-age=31536000, immutable',
      },
    })

    return proxyResponse
  } catch (error) {
    console.error('[Proxy Error]:', error)
    return NextResponse.json(
      { error: `Failed to proxy ${type === 'video' ? 'video' : 'image'}`, details: String(error) },
      { status: 500 }
    )
  }
}

// 支持 OPTIONS 预检请求
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
    },
  })
}
