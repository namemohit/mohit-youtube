import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    try {
        const outroDir = path.join(process.cwd(), 'public', 'outro_options');
        if (!fs.existsSync(outroDir)) {
            return NextResponse.json({ outros: [] });
        }
        const files = fs.readdirSync(outroDir).filter(file => file.endsWith('.mp4'));
        return NextResponse.json({ outros: files });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to list outros' }, { status: 500 });
    }
}
