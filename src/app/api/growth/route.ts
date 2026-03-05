import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const GrowthDataSchema = z.object({
    manualChecks: z.any().optional().nullable().default({}),
    nichePitch: z.string().optional().nullable(),
    audienceAvatar: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const data = await prisma.userGrowthData.findUnique({
            where: { userEmail: session.user.email },
        });

        return NextResponse.json(data || {});
    } catch (error) {
        console.error('Fetch growth data error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const body = await req.json();
        const parsed = GrowthDataSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid payload', details: parsed.error.format() }, { status: 400 });
        }

        const { manualChecks, nichePitch, audienceAvatar } = parsed.data;

        const data = await prisma.userGrowthData.upsert({
            where: { userEmail: session.user.email },
            update: {
                manualChecks: manualChecks || {},
                nichePitch,
                audienceAvatar,
            },
            create: {
                userEmail: session.user.email,
                manualChecks: manualChecks || {},
                nichePitch,
                audienceAvatar,
            },
        });

        return NextResponse.json(data);
    } catch (error) {
        console.error('Save growth data error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
