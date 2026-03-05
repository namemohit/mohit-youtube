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

        const channels = await prisma.youTubeChannel.findMany({
            where: { userEmail: session.user.email },
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json(channels);
    } catch (error: any) {
        console.error('List Channels API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await req.json();
        if (!id) {
            return NextResponse.json({ error: 'Channel ID is required' }, { status: 400 });
        }

        await prisma.youTubeChannel.delete({
            where: {
                id,
                userEmail: session.user.email
            }
        });

        return NextResponse.json({ success: true, message: 'Channel unlinked successfully' });
    } catch (error: any) {
        console.error('Delete Channel API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
