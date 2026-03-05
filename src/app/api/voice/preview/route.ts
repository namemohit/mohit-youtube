import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import * as textToSpeech from '@google-cloud/text-to-speech';
import fs from 'fs';
import path from 'path';
import os from 'os';

export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { text, voice } = await req.json();
        if (!text) {
            return NextResponse.json({ error: 'Text is required' }, { status: 400 });
        }

        const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
        const keyJson = process.env.GOOGLE_CLOUD_KEY_JSON;

        if (!credentialsPath && !keyJson) {
            return NextResponse.json({
                error: 'Google Cloud credentials missing. Please set GOOGLE_APPLICATION_CREDENTIALS or GOOGLE_CLOUD_KEY_JSON in your .env file.'
            }, { status: 500 });
        }

        const voices: Record<string, { languageCode: string, name: string }> = {
            'Male-A': { languageCode: 'en-US', name: 'en-US-Neural2-A' },
            'Male-D': { languageCode: 'en-US', name: 'en-US-Neural2-D' },
            'Female-C': { languageCode: 'en-US', name: 'en-US-Neural2-C' },
            'Female-F': { languageCode: 'en-US', name: 'en-US-Neural2-F' },
            'UK-Male': { languageCode: 'en-GB', name: 'en-GB-Neural2-B' },
            'UK-Female': { languageCode: 'en-GB', name: 'en-GB-Neural2-A' }
        };

        const config = voices[voice] || voices['Male-A'];

        const client = new textToSpeech.TextToSpeechClient();
        const [response] = await client.synthesizeSpeech({
            input: { text },
            voice: { languageCode: config.languageCode, name: config.name },
            audioConfig: { audioEncoding: 'MP3' },
        });

        // Return as base64 for immediate playback
        const audioBase64 = Buffer.from(response.audioContent as Uint8Array).toString('base64');

        return NextResponse.json({
            success: true,
            audio: `data:audio/mp3;base64,${audioBase64}`
        });

    } catch (error: any) {
        console.error('Voice Preview Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
