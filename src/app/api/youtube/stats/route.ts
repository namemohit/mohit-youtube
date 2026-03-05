import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { listMyChannels } from '@/lib/youtube';

export async function GET(req: NextRequest) {
    const session: any = await getServerSession(authOptions);

    if (!session || !session.accessToken) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const channels = await listMyChannels(session.accessToken);

        if (!channels || channels.length === 0) {
            return NextResponse.json({ error: 'No YouTube channel found' }, { status: 404 });
        }

        const stats = channels[0];
        return NextResponse.json(stats, {
            headers: {
                'Cache-Control': 's-maxage=300, stale-while-revalidate=3600',
            },
        });
    } catch (error: any) {
        console.error('YouTube Stats API Error:', error);
        return NextResponse.json({
            error: error.message,
            details: error.response?.data || 'No response data',
            status: error.status || 500
        }, { status: 500 });
    }
}
