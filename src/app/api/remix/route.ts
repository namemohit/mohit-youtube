import { NextRequest, NextResponse } from 'next/server';
import { downloadVideo, addWatermark } from '@/lib/video';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';

const RemixRequestSchema = z.object({
    url: z.string().url("Must be a valid URL").regex(/^(https?:\/\/)?(www\.youtube\.com|youtu\.?be)\/.+$/, "Must be a valid YouTube URL"),
    action: z.enum(['rebrand', 'download']).optional(),
    watermarkText: z.string().optional(),
    options: z.object({
        watermark: z.boolean().default(true),
        watermarkPosition: z.string().default('bottomRight'),
        short: z.boolean().default(false),
        text: z.boolean().default(false),
        speed: z.boolean().default(false),
        flip: z.boolean().default(false),
        color: z.boolean().default(false),
        pip: z.boolean().default(false),
        blur: z.boolean().default(false),
        voice: z.boolean().default(false),
        reelFrame: z.boolean().default(false),
        bgMusic: z.string().default('none'),
        bgMusicToggle: z.boolean().default(false),
        outro: z.boolean().default(false),
        outroFile: z.string().default('outro.mp4'),
        outroAudio: z.string().default('none')
    }).optional(),
    pipText: z.object({
        caption: z.string().default('')
    }).optional(),
    narration: z.object({
        script: z.string().default(''),
        voice: z.string().default('Male-A')
    }).optional()
});

export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const parsed = RemixRequestSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid input', details: parsed.error.format() }, { status: 400 });
        }

        const { url, action, watermarkText, options, pipText, narration } = parsed.data;

        // 1. Download & Process
        const videoId = new URL(url).searchParams.get('v') || `remix_${Date.now()}`;
        const rawPath = await downloadVideo(url, videoId);

        let finalPath = rawPath;
        if (action === 'rebrand') {
            finalPath = await addWatermark(rawPath, options, watermarkText || 'Global AI Lab', pipText, narration);
        }

        // 2. Move to public/processed for easy access
        const publicDir = path.join(process.cwd(), 'public', 'processed');
        if (!fs.existsSync(publicDir)) {
            fs.mkdirSync(publicDir, { recursive: true });
        }

        const fileName = path.basename(finalPath);
        const destPath = path.join(publicDir, fileName);
        fs.copyFileSync(finalPath, destPath);

        const downloadUrl = `/processed/${fileName}`;

        // 3. Store in Database
        const videoRecord = await prisma.remixedVideo.create({
            data: {
                userEmail: session.user.email,
                title: videoId, // Default title to video ID for now
                originalUrl: url,
                processedPath: destPath,
                downloadUrl: downloadUrl,
                status: 'Ready',
            }
        });

        return NextResponse.json({
            success: true,
            message: 'Video processed and saved successfully',
            downloadUrl: downloadUrl,
            videoId: videoRecord.id
        });

    } catch (error: any) {
        console.error('Remix API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
