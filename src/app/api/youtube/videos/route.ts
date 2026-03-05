import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getRecentVideos } from '@/lib/youtube';

export async function GET(req: NextRequest) {
    const session: any = await getServerSession(authOptions);

    if (!session || !session.accessToken) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const videos = await getRecentVideos(session.accessToken);
        return NextResponse.json(videos, {
            headers: {
                'Cache-Control': 's-maxage=300, stale-while-revalidate=3600',
            },
        });
    } catch (error: any) {
        console.error('YouTube Videos API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
