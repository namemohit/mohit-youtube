import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const url = searchParams.get('url');

    if (!url) {
        return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    try {
        // Use YouTube's oEmbed endpoint to get metadata safely without an API key
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
        const response = await fetch(oembedUrl);

        if (!response.ok) {
            throw new Error('Failed to fetch video metadata');
        }

        const data = await response.json();
        const isShort = url.includes('/shorts/') || (data.height > data.width);

        return NextResponse.json({
            title: data.title,
            thumbnail: data.thumbnail_url,
            author: data.author_name,
            provider: data.provider_name,
            isShort
        });
    } catch (error: any) {
        console.error('Metadata Fetch Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
