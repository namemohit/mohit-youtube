import { google } from 'googleapis';
import prisma from '@/lib/prisma';

export async function getYouTubeClient(accessToken: string, refreshToken?: string) {
    const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
    );
    auth.setCredentials({
        access_token: accessToken,
        refresh_token: refreshToken
    });
    return google.youtube({ version: 'v3', auth });
}

export async function refreshChannelToken(channelId: string) {
    const channel = await prisma.youTubeChannel.findUnique({
        where: { id: channelId }
    });

    if (!channel || !channel.refreshToken) {
        throw new Error('Channel or refresh token not found');
    }

    const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
    );
    auth.setCredentials({ refresh_token: channel.refreshToken });

    const { credentials } = await auth.refreshAccessToken();

    const updatedChannel = await prisma.youTubeChannel.update({
        where: { id: channelId },
        data: {
            accessToken: credentials.access_token!,
            expiresAt: new Date(Date.now() + (credentials.expiry_date || 3600 * 1000)),
            refreshToken: credentials.refresh_token || channel.refreshToken,
        }
    });

    return updatedChannel;
}

export async function listMyChannels(accessToken: string) {
    const youtube = await getYouTubeClient(accessToken);
    const response = await youtube.channels.list({
        part: ['statistics', 'snippet', 'brandingSettings'],
        mine: true,
    });

    return response.data.items || [];
}

export async function getRecentVideos(accessToken: string, maxResults: number = 10) {
    const youtube = await getYouTubeClient(accessToken);
    const response = await youtube.search.list({
        part: ['snippet'],
        forMine: true,
        type: ['video'],
        order: 'date',
        maxResults,
    });

    return response.data.items || [];
}

export async function uploadVideo(
    accessToken: string,
    filePath: string,
    metadata: { title: string; description: string; tags?: string[] },
    refreshToken?: string
) {
    const youtube = await getYouTubeClient(accessToken, refreshToken);
    const fs = require('fs');

    const response = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: {
            snippet: {
                title: metadata.title,
                description: metadata.description,
                tags: metadata.tags,
            },
            status: {
                privacyStatus: 'unlisted',
            },
        },
        media: {
            body: fs.createReadStream(filePath),
        },
    });

    return response.data;
}
