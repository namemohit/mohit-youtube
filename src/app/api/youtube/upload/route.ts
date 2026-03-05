import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { uploadVideo, refreshChannelToken } from '@/lib/youtube';
import prisma from '@/lib/prisma';

export async function POST(req: NextRequest) {
    console.log("[Upload API] Received POST request");
    try {
        const session = await getServerSession(authOptions);
        console.log("[Upload API] Session state:", JSON.stringify(session, null, 2));

        if (!session?.user) {
            console.log("[Upload API] No session user found. Returning 401.");
            return NextResponse.json({ error: 'Unauthorized: No session user' }, { status: 401 });
        }

        if (!session?.accessToken) {
            console.log("[Upload API] No access token found. Proceeding with DB channels if channelId provided, else 401.");
        }

        const { remixId, title, description, channelId } = await req.json();
        console.log(`[Upload API] Payload parsed: remixId=${remixId}, channelId=${channelId}`);

        if (!remixId) {
            return NextResponse.json({ error: 'remixId is required' }, { status: 400 });
        }

        // 1. Fetch video from DB
        const video = await prisma.remixedVideo.findUnique({
            where: { id: remixId }
        });

        if (!video) {
            return NextResponse.json({ error: 'Video not found' }, { status: 404 });
        }

        if (video.userEmail !== session.user?.email) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        // 2. Resolve Channel Credentials
        let targetAccessToken: string | undefined = undefined;
        let targetRefreshToken: string | undefined = undefined;

        if (channelId) {
            const channel = await prisma.youTubeChannel.findUnique({
                where: { id: channelId }
            });

            if (!channel || channel.userEmail !== session.user?.email) {
                return NextResponse.json({ error: 'Target channel not found' }, { status: 404 });
            }

            // Check if expired and refresh if necessary
            if (channel.expiresAt < new Date()) {
                const refreshed = await refreshChannelToken(channel.id);
                targetAccessToken = refreshed.accessToken;
                targetRefreshToken = refreshed.refreshToken || undefined;
            } else {
                targetAccessToken = channel.accessToken;
                targetRefreshToken = channel.refreshToken || undefined;
            }
        } else {
            if (!session?.accessToken) {
                return NextResponse.json({ error: 'Unauthorized: Session access token expired and no valid channel selected.' }, { status: 401 });
            }
            targetAccessToken = session.accessToken as string;
        }

        if (!targetAccessToken) {
            return NextResponse.json({ error: 'Unauthorized: Could not resolve channel credentials.' }, { status: 401 });
        }

        // 3. Upload to YouTube
        console.log(`Uploading ${video.processedPath} to YouTube...`);
        const fs = require('fs');
        if (!fs.existsSync(video.processedPath)) {
            return NextResponse.json({ error: 'Video file no longer exists on server. Please remix it again.' }, { status: 404 });
        }

        const result = await uploadVideo(
            targetAccessToken,
            video.processedPath,
            {
                title: title || video.title || 'Processed Video',
                description: description || 'Created with YM AI Studio',
                tags: ['AI', 'Automation', 'YM']
            },
            targetRefreshToken
        );

        // 4. Update DB
        const updatedVideo = await prisma.remixedVideo.update({
            where: { id: remixId },
            data: {
                status: 'Published',
                youtubeId: result.id,
                targetChannelId: channelId || undefined
            }
        });

        return NextResponse.json({
            success: true,
            message: 'Video uploaded to YouTube successfully',
            youtubeId: result.id,
            video: updatedVideo
        });

    } catch (error: any) {
        console.error('YouTube Upload API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
