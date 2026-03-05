import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    try {
        const audioDir = path.join(process.cwd(), 'public', 'outro_audio');
        if (!fs.existsSync(audioDir)) {
            return NextResponse.json({ audios: [] });
        }
        const files = fs.readdirSync(audioDir).filter(file => file.endsWith('.mp3') || file.endsWith('.wav'));
        return NextResponse.json({ audios: files });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to list outro audios' }, { status: 500 });
    }
}
