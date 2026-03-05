import { create } from 'youtube-dl-exec';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import util from 'util';
import { z } from 'zod';
import * as textToSpeech from '@google-cloud/text-to-speech';

const ytDownloader = create('/opt/homebrew/bin/yt-dlp');

const TEMP_DIR = path.join(process.cwd(), 'tmp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

export async function downloadVideo(url: string, outputName: string): Promise<string> {
    const outputPath = path.join(TEMP_DIR, `${outputName}.mp4`);
    const cookiesBrowser = process.env.YT_DLP_COOKIES_BROWSER || 'chrome';

    console.log(`Downloading video from: ${url} using cookies from: ${cookiesBrowser}`);

    await ytDownloader(url, {
        output: outputPath,
        format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
        // @ts-ignore - cookiesFromBrowser is a valid yt-dlp flag but may not be in the type def
        cookiesFromBrowser: cookiesBrowser,
    } as any);

    return outputPath;
}

export async function getMetadata(inputPath: string): Promise<any> {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
            if (err) reject(err);
            else resolve(metadata);
        });
    });
}

export async function addWatermark(
    inputPath: string,
    options: any = { watermark: true, watermarkPosition: 'bottomRight', reelFrame: false, bgMusic: 'none', outro: false },
    watermarkText: string = 'YM',
    pipText: any = { profile: 'YM', caption: '' },
    narration: any = { script: '', voice: 'Male-A' }
): Promise<string> {
    const outputPath = inputPath.replace('.mp4', `_remixed_${Date.now()}.mp4`);

    // Generate Voice if requested
    let voicePath: string | null = null;
    if (options.voice && narration.script) {
        if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.GOOGLE_CLOUD_KEY_JSON) {
            throw new Error('Google Cloud credentials missing. Please set GOOGLE_APPLICATION_CREDENTIALS in your .env file.');
        }
        voicePath = await generateVoice(narration.script, narration.voice);
    }

    const metadata = await getMetadata(inputPath);
    const videoStream = metadata.streams.find((s: any) => s.codec_type === 'video');
    const audioStream = metadata.streams.find((s: any) => s.codec_type === 'audio');

    // Probe Outro if needed
    let outroMetadata: any = null;
    let outroHasAudio = false;
    if (options.outro) {
        const outroName = options.outroFile || 'outro.mp4';
        const outroPath = path.join(process.cwd(), 'public', 'outro_options', outroName);
        if (fs.existsSync(outroPath)) {
            outroMetadata = await getMetadata(outroPath);
            outroHasAudio = outroMetadata.streams.some((s: any) => s.codec_type === 'audio');
        }
    }

    // Initial Source dimensions (For reference calculation)
    const rawW = videoStream?.width || 1280;
    const rawH = videoStream?.height || 720;
    let currentW = Math.floor(rawW / 2) * 2;
    let currentH = Math.floor(rawH / 2) * 2;

    return new Promise((resolve, reject) => {
        let command = ffmpeg(inputPath);
        const complexFilters: any[] = [];

        let activeV = '0:v';
        let activeA = audioStream ? '0:a' : null;
        let nextInIdx = 1;

        // Helpers for Mapping Labels
        const wrap = (l: string) => {
            if (l.startsWith('[') && l.endsWith(']')) return l;
            return `[${l}]`;
        };
        const mapL = (l: string) => l.match(/^\d+:[va]$/) ? l : `[${l}]`;

        // 1. Mandatory Pre-Scale (Enforces even dimensions for encoder stability)
        complexFilters.push({
            filter: 'scale', options: `${currentW}:${currentH}`, inputs: wrap(activeV), outputs: 'v_init'
        });
        activeV = 'v_init';

        // 2. Horizontal Flip
        if (options.flip) {
            complexFilters.push({ filter: 'hflip', inputs: wrap(activeV), outputs: 'v_flip' });
            activeV = 'v_flip';
        }

        // 3. Social PiP
        if (options.pip) {
            const yOff = options.reelFrame ? 160 : 420;
            const maxH = options.reelFrame ? (1280 - yOff - 40) : 800;

            let tw = 720;
            let th = Math.round(rawH * (720 / rawW));
            if (th > maxH) {
                th = maxH;
                tw = Math.round(rawW * (maxH / rawH));
            }
            tw = Math.floor(tw / 2) * 2;
            th = Math.floor(th / 2) * 2;
            const xOff = Math.round((720 - tw) / 2);

            complexFilters.push(
                { filter: 'scale', options: `${tw}:${th}`, inputs: wrap(activeV), outputs: 'v_pip_sc' },
                { filter: 'pad', options: `720:1280:${xOff}:${yOff}:black`, inputs: wrap('v_pip_sc'), outputs: 'v_pip_canvas' }
            );

            if (!options.reelFrame) {
                const cap = (pipText.caption || ' ').replace(/[':]/g, "");
                complexFilters.push({
                    filter: 'drawtext',
                    options: `text='${cap}':fontcolor=white:fontsize=42:x=40:y=150:fontfile='/System/Library/Fonts/Supplemental/Arial.ttf'`,
                    inputs: wrap('v_pip_canvas'),
                    outputs: 'v_pip_layout'
                });
                activeV = 'v_pip_layout';
            } else {
                activeV = 'v_pip_canvas';
            }
            currentW = 720;
            currentH = 1280;
        }

        // 4. Crop to Short
        if (options.short && !options.pip) {
            let outW = Math.floor(Math.round(currentH * (9 / 16)) / 2) * 2;
            complexFilters.push({
                filter: 'crop', options: `w=${outW}:h=${currentH}:x=(iw-ow)/2:y=0`, inputs: wrap(activeV), outputs: 'v_crop'
            });
            activeV = 'v_crop';
            currentW = outW;
            command = command.duration(59);
        }

        // 5. Blur Logos
        if (options.blur) {
            const bw = Math.min(currentW, 300);
            const bh = Math.min(currentH, 100);
            const bx = Math.round(Math.max(0, (currentW - bw) / 2));
            const by = Math.round(Math.max(0, currentH - bh - 40));

            complexFilters.push({
                filter: 'delogo',
                options: `x=${bx}:y=${by}:w=${bw}:h=${bh}`,
                inputs: wrap(activeV),
                outputs: 'v_blur'
            });
            activeV = 'v_blur';
        }

        // 6. Color & Speed
        if (options.color) {
            complexFilters.push({ filter: 'eq', options: 'saturation=1.3:contrast=1.1', inputs: wrap(activeV), outputs: 'v_color' });
            activeV = 'v_color';
        }
        if (options.speed) {
            complexFilters.push({ filter: 'setpts', options: '0.85*PTS', inputs: wrap(activeV), outputs: 'v_speed' });
            activeV = 'v_speed';
            if (activeA) {
                complexFilters.push({ filter: 'atempo', options: '1.15', inputs: wrap(activeA), outputs: 'a_speed' });
                activeA = 'a_speed';
            }
        }

        // 7. Branded Frame
        if (options.reelFrame) {
            const fPath = path.join(process.cwd(), 'public', 'reel_frame.png');
            if (fs.existsSync(fPath)) {
                command = command.input(fPath);
                const fIdx = nextInIdx++;
                complexFilters.push(
                    { filter: 'scale2ref', options: 'iw:ih', inputs: [wrap(fIdx + ':v'), wrap(activeV)], outputs: ['f_sc', 'v_ref'] },
                    { filter: 'overlay', options: 'x=0:y=0', inputs: [wrap('v_ref'), wrap('f_sc')], outputs: 'v_frame' }
                );
                activeV = 'v_frame';
            }
        }

        // 8. Watermark
        if (options.watermark) {
            const wPath = path.join(process.cwd(), 'public', 'watermark.png');
            if (fs.existsSync(wPath)) {
                command = command.input(wPath);
                const lIdx = nextInIdx++;

                let lw = options.pip ? 70 : Math.floor(Math.round(currentW * 0.15) / 2) * 2;

                // Fixed gaps: 40px horizontal, 60px vertical
                const hGap = 40;
                const vGap = 60;
                let c = `(W-w)/2:${vGap}`; // default topCenter

                switch (options.watermarkPosition) {
                    case 'topLeft': c = `${hGap}:${vGap}`; break;
                    case 'topCenter': c = `(W-w)/2:${vGap}`; break;
                    case 'topRight': c = `W-w-${hGap}:${vGap}`; break;
                    default: c = `(W-w)/2:${vGap}`;
                }

                if (options.pip) {
                    // Special override for PiP to stay within safe areas
                    if (options.reelFrame) c = 'W-w-20:170';
                    else c = '30:60';
                }

                complexFilters.push(
                    { filter: 'scale', options: `${lw}:-2`, inputs: wrap(lIdx + ':v'), outputs: 'logo_sc' },
                    { filter: 'overlay', options: c, inputs: [wrap(activeV), wrap('logo_sc')], outputs: 'v_water' }
                );
                activeV = 'v_water';
            }
        }

        // 9. Text
        if (options.text) {
            const ty = options.reelFrame ? Math.round(currentH * 0.85) : Math.round(currentH * 0.1);
            complexFilters.push({
                filter: 'drawtext',
                options: `text='Wait for it...':fontcolor=white:fontsize=64:x=(w-text_w)/2:y=${ty}:borderw=3:bordercolor=black:fontfile='/System/Library/Fonts/Supplemental/Arial.ttf'`,
                inputs: wrap(activeV),
                outputs: 'v_txt'
            });
            activeV = 'v_txt';
        }

        // 10. AI Voice & Music
        let vIdx = -1;
        if (voicePath) {
            command = command.input(voicePath);
            vIdx = nextInIdx++;
        }
        let mIdx = -1;
        if (options.bgMusic && options.bgMusic !== 'none') {
            const mPath = path.join(process.cwd(), 'public', 'music', `${options.bgMusic}.mp3`);
            if (fs.existsSync(mPath)) {
                command = command.input(mPath).inputOptions('-stream_loop', '-1');
                mIdx = nextInIdx++;
            }
        }

        // 11. Audio Mix
        if (vIdx !== -1 || mIdx !== -1) {
            const mix = [];
            if (activeA) {
                complexFilters.push({
                    filter: 'volume',
                    options: vIdx !== -1 ? '0.2' : '0.5',
                    inputs: wrap(activeA),
                    outputs: 'bg_dk'
                });
                // Ensure stereo/44100 for mixing
                complexFilters.push({
                    filter: 'aformat',
                    options: 'channel_layouts=stereo:sample_rates=44100',
                    inputs: wrap('bg_dk'),
                    outputs: 'bg_dk_sync'
                });
                mix.push('bg_dk_sync');
            }
            if (vIdx !== -1) {
                // Ensure voice is stereo/44100
                complexFilters.push({
                    filter: 'aformat',
                    options: 'channel_layouts=stereo:sample_rates=44100',
                    inputs: wrap(vIdx + ':a'),
                    outputs: 'voice_sync'
                });
                mix.push('voice_sync');
            }
            if (mIdx !== -1) {
                complexFilters.push({ filter: 'volume', options: '0.4', inputs: wrap(mIdx + ':a'), outputs: 'm_vol' });
                // Ensure music is stereo/44100
                complexFilters.push({
                    filter: 'aformat',
                    options: 'channel_layouts=stereo:sample_rates=44100',
                    inputs: wrap('m_vol'),
                    outputs: 'music_sync'
                });
                mix.push('music_sync');
            }

            if (mix.length > 1) {
                complexFilters.push({
                    filter: 'amix',
                    options: `inputs=${mix.length}:duration=first`,
                    inputs: mix.map(wrap),
                    outputs: 'a_fin'
                });
                activeA = 'a_fin';
            } else if (mix.length === 1) {
                activeA = mix[0];
            }
        }

        // 12. Video Outro (Concatenation)
        if (options.outro && outroMetadata) {
            const outroName = options.outroFile || 'outro.mp4';
            const outroPath = path.join(process.cwd(), 'public', 'outro_options', outroName);

            command = command.input(outroPath);
            const outroIdx = nextInIdx++;

            // Handle Outro Audio Effect (e.g. swoosh, thud)
            let outroAEffectIdx = -1;
            if (options.outroAudio && options.outroAudio !== 'none') {
                const oaPath = path.join(process.cwd(), 'public', 'outro_audio', options.outroAudio);
                if (fs.existsSync(oaPath)) {
                    command = command.input(oaPath);
                    outroAEffectIdx = nextInIdx++;
                }
            }

            // 12a. Main Audio preparation (Safety Silence)
            let mainA = activeA;
            if (!mainA) {
                const dur = metadata.format?.duration || 5;
                complexFilters.push({
                    filter: 'anullsrc',
                    options: `channel_layout=stereo:sample_rate=44100:d=${dur}`,
                    outputs: 'main_a_sil'
                });
                mainA = 'main_a_sil';
            }

            // 12b. Outro Audio preparation (Safety Silence if missing)
            let rawOutroA = wrap(outroIdx + ':a');
            if (!outroHasAudio) {
                const oDur = outroMetadata.format?.duration || 4;
                complexFilters.push({
                    filter: 'anullsrc',
                    options: `channel_layout=stereo:sample_rate=44100:d=${oDur}`,
                    outputs: 'outro_a_sil'
                });
                rawOutroA = wrap('outro_a_sil');
            }

            // Mix the audio effect if requested
            let finalOutroA = rawOutroA;
            if (outroAEffectIdx !== -1) {
                complexFilters.push({
                    filter: 'amix',
                    options: 'inputs=2:duration=first',
                    inputs: [rawOutroA, wrap(outroAEffectIdx + ':a')],
                    outputs: 'outro_a_mixed'
                });
                finalOutroA = wrap('outro_a_mixed');
            }

            // 12c. Video Scaling & Padding for Outro
            complexFilters.push(
                { filter: 'scale', options: `${currentW}:${currentH}:force_original_aspect_ratio=decrease`, inputs: wrap(outroIdx + ':v'), outputs: 'o_scale' },
                { filter: 'pad', options: `${currentW}:${currentH}:(ow-iw)/2:(oh-ih)/2:color=black`, inputs: wrap('o_scale'), outputs: 'o_pad' }
            );

            // --- 12d. SUPER SYNC HANDSHAKE (V1, A1, V2, A2) ---
            // Force identical FPS, SAR, PIX_FMT, SAMPLE_RATE, LAYOUT
            const vS1 = 'vs1_sync'; const aS1 = 'as1_sync';
            const vS2 = 'vs2_sync'; const aS2 = 'as2_sync';

            complexFilters.push(
                { filter: 'fps', options: '30', inputs: wrap(activeV), outputs: 'vs1_fps' },
                { filter: 'setsar', options: '1', inputs: wrap('vs1_fps'), outputs: 'vs1_sar' },
                { filter: 'format', options: 'yuv420p', inputs: wrap('vs1_sar'), outputs: vS1 },
                { filter: 'aformat', options: 'sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo', inputs: wrap(mainA!), outputs: aS1 }
            );

            complexFilters.push(
                { filter: 'fps', options: '30', inputs: wrap('o_pad'), outputs: 'vs2_fps' },
                { filter: 'setsar', options: '1', inputs: wrap('vs2_fps'), outputs: 'vs2_sync_sar' },
                { filter: 'format', options: 'yuv420p', inputs: wrap('vs2_sync_sar'), outputs: vS2 },
                { filter: 'aformat', options: 'sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo', inputs: finalOutroA, outputs: aS2 }
            );

            // Final Concat
            complexFilters.push({
                filter: 'concat',
                options: 'n=2:v=1:a=1',
                inputs: [wrap(vS1), wrap(aS1), wrap(vS2), wrap(aS2)],
                outputs: ['v_cat', 'a_cat']
            });

            activeV = 'v_cat';
            activeA = 'a_cat';
        }

        // 13. Final Mapping Logic
        if (complexFilters.length > 0) {
            command = command.complexFilter(complexFilters);
            command = command.outputOptions('-map', mapL(activeV));
            if (activeA) {
                command = command.outputOptions('-map', mapL(activeA));
                command = command.audioCodec('aac');
            } else {
                command = command.outputOptions('-an');
            }
        } else {
            command = command.outputOptions('-map', '0:v');
            if (audioStream) {
                command = command.outputOptions('-map', '0:a');
                command = command.audioCodec('aac');
            } else {
                command = command.outputOptions('-an');
            }
        }

        command
            .videoCodec('libx264')
            .outputOptions('-pix_fmt yuv420p')
            .outputOptions('-preset fast')
            .on('start', (cmd) => console.log('FFmpeg:', cmd))
            .on('end', () => resolve(outputPath))
            .on('error', (err, stdout, stderr) => {
                console.error('FFmpeg Error Logs:', stderr);
                reject(err);
            })
            .save(outputPath);
    });
}


export async function createShort(inputPath: string): Promise<string> {
    const outputPath = inputPath.replace('.mp4', '_short.mp4');

    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .size('720x1280') // Vertical 9:16
            .aspect('9:16')
            .duration(59) // Under 60 seconds
            .on('end', () => {
                console.log('Short created successfully');
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error('Error creating short:', err);
                reject(err);
            })
            .save(outputPath);
    });
}

async function generateVoice(text: string, voiceName: string): Promise<string | null> {
    const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!credentialsPath && !process.env.GOOGLE_CLOUD_KEY_JSON) {
        return null;
    }

    const voices: Record<string, { languageCode: string, name: string }> = {
        'Male-A': { languageCode: 'en-US', name: 'en-US-Neural2-A' },
        'Male-D': { languageCode: 'en-US', name: 'en-US-Neural2-D' },
        'Female-C': { languageCode: 'en-US', name: 'en-US-Neural2-C' },
        'Female-F': { languageCode: 'en-US', name: 'en-US-Neural2-F' },
        'UK-Male': { languageCode: 'en-GB', name: 'en-GB-Neural2-B' },
        'UK-Female': { languageCode: 'en-GB', name: 'en-GB-Neural2-A' }
    };

    const config = voices[voiceName] || voices['Male-A'];
    const outputPath = path.join(TEMP_DIR, `narration_${Date.now()}.mp3`);

    try {
        const client = new textToSpeech.TextToSpeechClient();
        const request = {
            input: { text },
            voice: { languageCode: config.languageCode, name: config.name },
            audioConfig: { audioEncoding: 'MP3' as const },
        };
        const [response] = await client.synthesizeSpeech(request);
        const writeFile = util.promisify(fs.writeFile);
        await writeFile(outputPath, response.audioContent as string, 'binary');
        return outputPath;
    } catch (err) {
        console.error('Google TTS Error:', err);
        return null;
    }
}
