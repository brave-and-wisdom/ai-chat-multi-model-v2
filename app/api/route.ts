import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    message: 'AI Chat API is running',
    version: '1.0.0',
    endpoints: {
      '/api/ai-sdk/multimodal': 'AI multimodal chat endpoint'
    }
  })
}