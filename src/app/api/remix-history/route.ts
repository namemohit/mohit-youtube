import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const history = await prisma.remixedVideo.findMany({
            where: { userEmail: session.user.email },
            orderBy: { createdAt: 'desc' },
        });

        return NextResponse.json({ success: true, history });

    } catch (error: any) {
        console.error('Remix History API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
