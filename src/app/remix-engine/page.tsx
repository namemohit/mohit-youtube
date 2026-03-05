'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { RefreshCw, Download, Youtube, CheckCircle2, Clock, Zap, Play, Pause } from 'lucide-react';

interface YouTubeChannel {
    id: string;
    channelId: string;
    title: string;
    thumbnail?: string;
}

interface RemixedVideo {
    id: string;
    title: string;
    originalUrl: string;
    downloadUrl: string;
    status: string;
    youtubeId?: string;
    targetChannelId?: string;
    createdAt: string;
}

import dynamic from 'next/dynamic';

const RemixEnginePage = () => {
    console.log("--- REMIX ENGINE MOUNTED ---");
    const { data: session } = useSession();
    const [remixUrl, setRemixUrl] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState('');
    const [history, setHistory] = useState<RemixedVideo[]>([]);
    const [isUploading, setIsUploading] = useState<string | null>(null);
    const [transformOptions, setTransformOptions] = useState<{
        watermark: boolean;
        watermarkPosition: string;
        short: boolean;
        text: boolean;
        flip: boolean;
        color: boolean;
        speed: boolean;
        pip: boolean;
        blur: boolean;
        voice: boolean;
        [key: string]: boolean | string;
    }>({
        watermark: true,
        watermarkPosition: 'bottomRight',
        short: false,
        text: false,
        flip: false,
        color: false,
        speed: false,
        pip: false,
        blur: false,
        voice: false,
        outro: false,
        outroFile: 'outro.mp4',
        outroAudio: 'thud.mp3'
    });
    const [pipText, setPipText] = useState({ profile: 'YM', caption: 'Enter your caption here...' });
    const [narration, setNarration] = useState({ script: '', voice: 'Male-A' });
    const [previewLoading, setPreviewLoading] = useState(false);
    const [outroFiles, setOutroFiles] = useState<string[]>([]);
    const [outroAudios, setOutroAudios] = useState<string[]>([]);
    const [channels, setChannels] = useState<YouTubeChannel[]>([]);
    const [selectedChannels, setSelectedChannels] = useState<{ [videoId: string]: string }>({});
    const [metadata, setMetadata] = useState<{ title: string; thumbnail: string; description?: string; isShort?: boolean } | null>(null);
    const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);
    const [editedTitle, setEditedTitle] = useState('');
    const [editedDescription, setEditedDescription] = useState('');
    const [filterChannelId, setFilterChannelId] = useState<string | null>(null);

    // Upload Modal State
    const [uploadModalVideo, setUploadModalVideo] = useState<RemixedVideo | null>(null);
    const [uploadModalChannel, setUploadModalChannel] = useState<string>('session');
    const [uploadModalTitle, setUploadModalTitle] = useState<string>('');
    const [uploadModalDesc, setUploadModalDesc] = useState<string>('');
    const [uploadMessage, setUploadMessage] = useState<{ text: string, type: 'error' | 'success' } | null>(null);


    // Player State
    const playerRef = useRef<any>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playerReady, setPlayerReady] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (session) {
            fetchHistory();
            fetchChannels();
        }

        const fetchOutros = async () => {
            try {
                const res = await fetch('/api/outros');
                if (res.ok) {
                    const data = await res.json();
                    setOutroFiles(data.outros || []);
                    if (data.outros.length > 0 && !data.outros.includes(transformOptions.outroFile as string)) {
                        setTransformOptions(prev => ({ ...prev, outroFile: data.outros[0] }));
                    }
                }
                const resA = await fetch('/api/outro-audio');
                if (resA.ok) {
                    const dataA = await resA.json();
                    setOutroAudios(dataA.audios || []);
                    if (dataA.audios.length > 0 && !dataA.audios.includes(transformOptions.outroAudio as string)) {
                        setTransformOptions(prev => ({ ...prev, outroAudio: dataA.audios[0] }));
                    }
                }
            } catch (err) {
                console.error('Fetch assets failed', err);
            }
        };
        fetchOutros();
    }, [session]);

    // Single source of truth for Video ID
    const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

    // Metadata Fetching
    useEffect(() => {
        const fetchMetadata = async () => {
            if (!remixUrl || !remixUrl.includes('youtube.com') && !remixUrl.includes('youtu.be')) {
                setMetadata(null);
                setActiveVideoId(null);
                return;
            }

            setIsLoadingMetadata(true);
            try {
                const res = await fetch(`/api/youtube/metadata?url=${encodeURIComponent(remixUrl)}`);
                if (res.ok) {
                    const data = await res.json();
                    console.log("--- METADATA FETCHED ---", data.title);
                    setMetadata(data);
                    setEditedTitle(data.title || '');
                    setEditedDescription(data.description || '');

                    const videoIdMatch = remixUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:.*v=|\/shorts\/|embed\/|v\/|.+\?v=))([^?&"'>]+)/);
                    if (videoIdMatch) {
                        console.log("--- SETTING VIDEO ID ---", videoIdMatch[1]);
                        setActiveVideoId(videoIdMatch[1]);
                    }
                }
            } catch (err) {
                console.error('Failed to fetch metadata');
            } finally {
                setIsLoadingMetadata(false);
            }
        };

        const timer = setTimeout(fetchMetadata, 500);
        return () => clearTimeout(timer);
    }, [remixUrl]);

    // Player Initialization & Lifecycle
    useEffect(() => {
        if (!activeVideoId || !mounted) {
            if (playerRef.current) {
                try { playerRef.current.destroy(); } catch (e) { }
                playerRef.current = null;
                setPlayerReady(false);
            }
            return;
        }

        const loadScript = () => {
            if (!(window as any).YT || !(window as any).YT.Player) {
                if (!document.getElementById('yt-iframe-sdk')) {
                    console.log('--- LOADING YT SDK ---');
                    const tag = document.createElement('script');
                    tag.id = 'yt-iframe-sdk';
                    tag.src = "https://www.youtube.com/iframe_api";
                    const firstScriptTag = document.getElementsByTagName('script')[0];
                    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
                }
                (window as any).onYouTubeIframeAPIReady = () => {
                    console.log('--- YT SDK READY ---');
                    createPlayer();
                };
            } else {
                createPlayer();
            }
        };

        const createPlayer = () => {
            const el = document.getElementById('youtube-preview-player');
            if (!el) {
                setTimeout(createPlayer, 100);
                return;
            }

            if (playerRef.current && playerRef.current.loadVideoById) {
                console.log('--- YT LOADING VIDEO ---', activeVideoId);
                playerRef.current.loadVideoById(activeVideoId);
                return;
            }

            console.log('--- YT CREATING PLAYER ---', activeVideoId);
            playerRef.current = new (window as any).YT.Player('youtube-preview-player', {
                videoId: activeVideoId,
                width: '100%',
                height: '100%',
                playerVars: {
                    autoplay: 0,
                    controls: 0,
                    disablekb: 1,
                    origin: window.location.origin,
                    enablejsapi: 1,
                    modestbranding: 1,
                },
                events: {
                    onReady: (event: any) => {
                        console.log('--- YT PLAYER READY ---');
                        setDuration(event.target.getDuration());
                        setPlayerReady(true);
                    },
                    onStateChange: (event: any) => {
                        console.log('--- YT STATE CHANGE ---', event.data);
                        setIsPlaying(event.data === 1);
                    },
                    onError: (err: any) => console.error('--- YT PLAYER ERROR ---', err)
                }
            });
        };

        loadScript();
    }, [activeVideoId, mounted]);

    const fetchChannels = async () => {
        try {
            const res = await fetch('/api/youtube/channels');
            if (res.ok) {
                const data = await res.json();
                // API returns array directly
                if (Array.isArray(data)) {
                    setChannels(data);
                } else if (data.channels && Array.isArray(data.channels)) {
                    setChannels(data.channels);
                }
            }
        } catch (err) {
            console.error('Failed to fetch channels');
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await fetch('/api/remix-history');
            const data = await res.json();
            if (data.success) {
                setHistory(data.history);
            }
        } catch (err) {
            console.error('Failed to fetch history');
        }
    };

    const handleUnlinkChannel = async (id: string) => {
        if (!confirm('Are you sure you want to unlink this channel?')) return;
        try {
            const res = await fetch('/api/youtube/channels', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            if (res.ok) fetchChannels();
        } catch (err) {
            console.error('Failed to unlink channel');
        }
    };

    // Track Time
    useEffect(() => {
        let interval: any;
        if (isPlaying && playerRef.current) {
            interval = setInterval(() => {
                if (playerRef.current.getCurrentTime) {
                    setCurrentTime(playerRef.current.getCurrentTime());
                }
            }, 500);
        }
        return () => clearInterval(interval);
    }, [isPlaying]);

    const togglePlay = () => {
        if (!playerRef.current || !playerReady) return;
        if (isPlaying) {
            playerRef.current.pauseVideo();
        } else {
            playerRef.current.playVideo();
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const time = parseFloat(e.target.value);
        setCurrentTime(time);
        playerRef.current?.seekTo(time, true);
    };

    const handleRemix = async () => {
        if (!remixUrl) return;
        setIsProcessing(true);
        setStatus('Downloading and rebranding...');

        try {
            const response = await fetch('/api/remix', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: remixUrl,
                    action: 'rebrand',
                    watermarkText: 'YM',
                    options: transformOptions,
                    pipText: pipText,
                    narration: narration,
                    title: editedTitle,
                    description: editedDescription
                }),
            });

            const data = await response.json();
            if (data.success) {
                setStatus(`Success! Video saved to history.`);
                setRemixUrl('');
                setMetadata(null);
                fetchHistory();
            } else {
                setStatus(`Error: ${data.error}`);
            }
        } catch (error) {
            setStatus('Failed to process video.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleOpenUploadModal = (video: RemixedVideo) => {
        setUploadModalVideo(video);
        setUploadModalChannel(selectedChannels[video.id] || video.targetChannelId || 'session');
        setUploadModalTitle(video.title || '');
        setUploadModalDesc('Created with YM AI Studio');
        setUploadMessage(null);
    };

    const handleUpload = async () => {
        if (!uploadModalVideo) return;
        setIsUploading(uploadModalVideo.id);
        const channelId = uploadModalChannel;
        try {
            setUploadMessage(null);
            const response = await fetch('/api/youtube/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    remixId: uploadModalVideo.id,
                    channelId: channelId === 'session' ? undefined : channelId,
                    title: uploadModalTitle,
                    description: uploadModalDesc
                }),
            });

            const data = await response.json();
            if (data.success) {
                setUploadMessage({ text: 'Uploaded to YouTube successfully! Closing...', type: 'success' });
                fetchHistory();
                setTimeout(() => setUploadModalVideo(null), 2000); // Close modal after delay
            } else {
                setUploadMessage({ text: `Upload failed: ${data.error}`, type: 'error' });
            }
        } catch (error) {
            setUploadMessage({ text: 'Failed to upload video due to a network error.', type: 'error' });
        } finally {
            setIsUploading(null);
        }
    };

    if (!session) return null;

    return (
        <>
            <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
                <header className="header" style={{ marginBottom: '2rem' }}>
                    <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Youtube className="text-primary" size={28} />
                        Youtube Manager
                    </h1>
                    <p className="subtitle">Your professional multi-channel YouTube growth command center.</p>
                </header>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                        {/* Input Section */}
                        <div className="section-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <div>
                                    <h3 className="section-title" style={{ marginBottom: '0.25rem' }}>
                                        <RefreshCw size={20} className={`text-primary ${isProcessing ? 'animate-spin' : ''}`} />
                                        AI Studio
                                    </h3>
                                    <p style={{ color: '#888', fontSize: '0.9rem' }}>
                                        {status || "Paste a YouTube URL to optimization for multi-channel growth."}
                                    </p>
                                </div>
                            </div>

                            <div style={{ position: 'relative', width: '100%' }}>
                                <input
                                    type="text"
                                    value={remixUrl}
                                    onChange={(e) => setRemixUrl(e.target.value)}
                                    placeholder="https://youtube.com/watch?v=..."
                                    disabled={isProcessing}
                                    style={{
                                        width: '100%',
                                        padding: '1rem',
                                        borderRadius: '12px',
                                        background: '#151515',
                                        border: '1px solid #333',
                                        color: '#fff',
                                        fontSize: '1rem',
                                        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
                                    }}
                                />
                                {isLoadingMetadata && (
                                    <div style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }}>
                                        <RefreshCw size={18} className="animate-spin text-primary" />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Growth Transformations Section */}
                        <div className="section-card">
                            <h4 style={{ fontSize: '0.9rem', color: '#aaa', fontWeight: 600, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                                Growth Transformations
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                                {[
                                    { key: 'watermark', label: 'Add Watermark', desc: 'Overlays your logo on the video' },
                                    { key: 'pip', label: 'Social PiP Layout', desc: 'Vertical quote-tweet style frame' },
                                    { key: 'blur', label: 'Blur Orig. Logos', desc: 'Smudges center-bottom corner' },
                                    { key: 'short', label: 'Crop to Short (9:16)', desc: 'Vertical crop & trim to 59s' },
                                    { key: 'speed', label: 'Speed Up (1.15x)', desc: 'Bypasses Content ID automatically' },
                                    { key: 'flip', label: 'Horizontal Flip', desc: 'Mirrors video horizontally' },
                                    { key: 'color', label: 'Color Boost', desc: 'Increases contrast and saturation' },
                                    { key: 'text', label: 'Text Overlay', desc: 'Adds "Wait for it..." text on top' },
                                    { key: 'voice', label: 'AI Voice-Over', desc: 'Professional narration from script' },
                                    { key: 'reelFrame', label: 'Branded Frame', desc: 'Apply reel_frame.png overlay' },
                                    { key: 'outro', label: 'Video Outro (4s)', desc: 'Append standard 4s outro video' },
                                    { key: 'bgMusicToggle', label: 'Music Library', desc: 'Add background music tracks' }
                                ].map(({ key, label, desc }) => (
                                    <label key={key} style={{
                                        display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
                                        background: transformOptions[key as keyof typeof transformOptions] ? 'rgba(255, 204, 0, 0.05)' : '#1a1a1a',
                                        padding: '1rem', borderRadius: '12px',
                                        cursor: isProcessing ? 'not-allowed' : 'pointer',
                                        border: '1px solid',
                                        borderColor: transformOptions[key as keyof typeof transformOptions] ? 'var(--primary)' : '#262626',
                                        transition: 'all 0.2s ease'
                                    }}>
                                        <input
                                            type="checkbox"
                                            checked={transformOptions[key] as boolean}
                                            onChange={(e) => setTransformOptions({ ...transformOptions, [key]: e.target.checked })}
                                            disabled={isProcessing}
                                            style={{ marginTop: '0.2rem', accentColor: 'var(--primary)' }}
                                        />
                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                            <span style={{ fontWeight: 600, color: transformOptions[key as keyof typeof transformOptions] ? 'white' : '#aaa', fontSize: '0.9rem' }}>{label}</span>
                                            <span style={{ fontSize: '0.75rem', color: '#666' }}>{desc}</span>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Preview Component */}
                    <div style={{ position: 'sticky', top: '2rem', height: 'fit-content' }}>
                        <div className="section-card" style={{ padding: '1.25rem', border: '1px solid #333', background: '#0a0a0a' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: '#aaa', fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase' }}>
                                <Zap size={14} className="text-primary" />
                                Live Remix Preview
                            </div>

                            {/* Preview Screen */}
                            <div style={{
                                width: '100%',
                                aspectRatio: (transformOptions.short || transformOptions.pip || metadata?.isShort) ? '9/16' : '16/9',
                                background: '#000',
                                borderRadius: '12px',
                                overflow: 'hidden',
                                position: 'relative',
                                border: '1px solid #222',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                                transition: 'aspect-ratio 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
                            }}>
                                {metadata ? (
                                    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                                        {/* YouTube Player Instance (Lowest Layer) */}
                                        {mounted && (
                                            <div
                                                key={activeVideoId} // FORCE REMOUNT on ID change
                                                id="youtube-preview-player"
                                                style={{
                                                    position: 'absolute',
                                                    inset: 0,
                                                    width: '100%',
                                                    height: '100%',
                                                    pointerEvents: 'auto',
                                                    zIndex: 1
                                                }}
                                            />
                                        )}

                                        {/* Visual Transformations Overlay (Simulated via CSS) */}
                                        <div style={{
                                            position: 'absolute',
                                            inset: 0,
                                            width: '100%',
                                            height: '100%',
                                            pointerEvents: 'none', // Allow clicks to pass to player/controls
                                            zIndex: 10,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            filter: transformOptions.color ? 'saturate(1.8) contrast(1.1)' : 'none',
                                            transform: transformOptions.flip ? 'scaleX(-1)' : 'none',
                                        }}>
                                            {/* PiP Caption Simulation */}
                                            {transformOptions.pip && (
                                                <div style={{
                                                    position: 'absolute',
                                                    top: '12%',
                                                    width: '90%',
                                                    padding: '0 1rem',
                                                    color: 'white',
                                                    fontSize: '1.2rem',
                                                    fontWeight: 700,
                                                    lineHeight: 1.2,
                                                    textAlign: 'left',
                                                    textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                                                    fontFamily: 'Inter, sans-serif'
                                                }}>
                                                    {pipText.caption || 'Your Caption Here...'}
                                                </div>
                                            )}

                                            {/* Branded Frame Simulation */}
                                            {transformOptions.reelFrame && (
                                                <img
                                                    src="/reel_frame.png"
                                                    alt="Frame"
                                                    style={{
                                                        position: 'absolute',
                                                        inset: 0,
                                                        width: '100%',
                                                        height: '100%',
                                                        objectFit: 'fill',
                                                    }}
                                                />
                                            )}

                                            {/* Watermark Simulation */}
                                            {transformOptions.watermark && (
                                                <div style={{
                                                    position: 'absolute',
                                                    padding: '4px 8px',
                                                    background: 'rgba(0,0,0,0.6)',
                                                    borderRadius: '4px',
                                                    fontSize: '10px',
                                                    fontWeight: 900,
                                                    color: '#fff',
                                                    border: '1px solid rgba(255,255,255,0.2)',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em',
                                                    ...(transformOptions.watermarkPosition === 'topLeft' ? { top: '30px', left: '20px' } :
                                                        transformOptions.watermarkPosition === 'topCenter' ? { top: '30px', left: '50%', transform: 'translateX(-50%)' } :
                                                            { top: '30px', right: '20px' })
                                                }}>
                                                    YM
                                                </div>
                                            )}

                                            {/* Text Overlay Simulation */}
                                            {transformOptions.text && (
                                                <div style={{
                                                    position: 'absolute',
                                                    top: transformOptions.reelFrame ? '85%' : '15%',
                                                    width: '100%',
                                                    textAlign: 'center',
                                                    color: 'white',
                                                    fontSize: '1.5rem',
                                                    fontWeight: 900,
                                                    textShadow: '-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000',
                                                    letterSpacing: '0.1em'
                                                }}>
                                                    WAIT FOR IT...
                                                </div>
                                            )}
                                        </div>

                                        {/* Interaction & Controls Overlay (Topmost Layer) */}
                                        <div style={{
                                            position: 'absolute',
                                            inset: 0,
                                            width: '100%',
                                            height: '100%',
                                            zIndex: 100,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'center',
                                            alignItems: 'center',
                                            pointerEvents: 'none' // Elements inside will have pointer-events: auto
                                        }}>
                                            {/* Center Play/Pause Button */}
                                            <button
                                                onClick={togglePlay}
                                                style={{
                                                    pointerEvents: 'auto',
                                                    background: 'rgba(0,0,0,0.5)',
                                                    border: '1px solid rgba(255,255,255,0.2)',
                                                    borderRadius: '50%',
                                                    width: '64px',
                                                    height: '64px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: 'white',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.2s',
                                                    opacity: isPlaying ? 0 : 1,
                                                    transform: isPlaying ? 'scale(0.8)' : 'scale(1)',
                                                }}
                                                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,204,0,0.8)'}
                                                onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.5)'}
                                            >
                                                {isPlaying ? <Pause size={32} fill="currentColor" /> : <Play size={32} style={{ marginLeft: '4px' }} fill="currentColor" />}
                                            </button>

                                            {/* Bottom Control Bar */}
                                            <div style={{
                                                position: 'absolute',
                                                bottom: 0,
                                                left: 0,
                                                right: 0,
                                                background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                                                padding: '1.5rem 1rem 1rem 1rem',
                                                pointerEvents: 'auto',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.5rem'
                                            }}>
                                                <input
                                                    type="range"
                                                    min={0}
                                                    max={duration}
                                                    value={currentTime}
                                                    onChange={handleSeek}
                                                    style={{
                                                        width: '100%',
                                                        height: '4px',
                                                        accentColor: 'var(--primary)',
                                                        cursor: 'pointer'
                                                    }}
                                                />
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'white', fontSize: '0.7rem', fontWeight: 600 }}>
                                                    <span>{Math.floor(currentTime / 60)}:{Math.floor(currentTime % 60).toString().padStart(2, '0')}</span>
                                                    <span>{Math.floor(duration / 60)}:{Math.floor(duration % 60).toString().padStart(2, '0')}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#444', gap: '1rem' }}>
                                        <div style={{ background: '#111', padding: '1.5rem', borderRadius: '50%', border: '1px solid #222' }}>
                                            <Youtube size={48} color="var(--primary)" />
                                        </div>
                                        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#666', textAlign: 'center', padding: '0 2rem' }}>
                                            Enter a YouTube URL to see high-fidelity preview
                                        </div>
                                    </div>
                                )}

                                {/* Processing Overlay */}
                                {isProcessing && (
                                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.9)', zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', backdropFilter: 'blur(4px)' }}>
                                        <div style={{ position: 'relative' }}>
                                            <RefreshCw className="animate-spin text-primary" size={48} />
                                            <Zap size={20} className="text-primary" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} />
                                        </div>
                                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'white' }}>Finalizing Remix...</span>
                                        <div style={{ width: '60%', height: '4px', background: '#333', borderRadius: '10px', overflow: 'hidden' }}>
                                            <div className="animate-pulse" style={{ width: '100%', height: '100%', background: 'var(--primary)' }}></div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {metadata && (
                                <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div style={{ background: '#111', padding: '1rem', borderRadius: '12px', border: '1px solid #222' }}>
                                        <label style={{ color: '#888', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem', display: 'block' }}>Video Title</label>
                                        <input
                                            type="text"
                                            value={editedTitle}
                                            onChange={(e) => setEditedTitle(e.target.value)}
                                            style={{ width: '100%', background: 'transparent', border: 'none', borderBottom: '1px solid #333', color: 'white', fontSize: '0.9rem', padding: '0.25rem 0', outline: 'none' }}
                                        />
                                    </div>
                                    <div style={{ background: '#111', padding: '1rem', borderRadius: '12px', border: '1px solid #222' }}>
                                        <label style={{ color: '#888', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem', display: 'block' }}>Description</label>
                                        <textarea
                                            value={editedDescription}
                                            onChange={(e) => setEditedDescription(e.target.value)}
                                            style={{ width: '100%', background: 'transparent', border: 'none', borderBottom: '1px solid #333', color: 'white', fontSize: '0.9rem', padding: '0.25rem 0', outline: 'none', minHeight: '80px', resize: 'none' }}
                                        />
                                    </div>
                                </div>
                            )}

                            <button
                                onClick={handleRemix}
                                disabled={isProcessing || !remixUrl}
                                style={{
                                    marginTop: '1.5rem',
                                    width: '100%',
                                    background: isProcessing ? '#333' : 'var(--primary)',
                                    color: '#000',
                                    padding: '1rem',
                                    borderRadius: '12px',
                                    border: 'none',
                                    fontSize: '1rem',
                                    fontWeight: 700,
                                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
                                    transition: 'all 0.2s ease',
                                    boxShadow: isProcessing ? 'none' : '0 10px 20px rgba(255, 204, 0, 0.2)'
                                }}
                            >
                                <RefreshCw size={20} className={isProcessing ? 'animate-spin' : ''} />
                                Start Transformation
                            </button>
                        </div>
                    </div>
                </div>


                {/* History Section */}
                <div className="section-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h3 className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Clock size={20} className="text-primary" />
                            Processing History
                        </h3>

                        {/* Filter Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div
                                onClick={() => setFilterChannelId(null)}
                                style={{
                                    border: filterChannelId === null ? '2px solid var(--primary)' : '2px solid transparent',
                                    padding: '2px', borderRadius: '50%', cursor: 'pointer', transition: 'all 0.2s',
                                    width: '40px', height: '40px', background: '#333', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#fff'
                                }}
                            >ALL</div>
                            {channels.map(channel => (
                                <div
                                    key={channel.id}
                                    onClick={() => setFilterChannelId(channel.id)}
                                    style={{
                                        border: filterChannelId === channel.id ? '2px solid var(--primary)' : '2px solid transparent',
                                        padding: '2px', borderRadius: '50%', cursor: 'pointer', transition: 'all 0.2s',
                                        width: '40px', height: '40px', overflow: 'hidden'
                                    }}
                                    title={channel.title}
                                >
                                    <img src={channel.thumbnail || '/avatar-placeholder.png'} alt={channel.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                </div>
                            ))}
                        </div>
                    </div>

                    {history.filter(v => !filterChannelId || v.targetChannelId === filterChannelId).length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '3rem', color: '#666', border: '1px dashed #333', borderRadius: '12px' }}>
                            No videos found for this filter.
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
                            {history.filter(v => !filterChannelId || v.targetChannelId === filterChannelId).map((video) => (
                                <div key={video.id} style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div style={{ width: '100%', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#000', aspectRatio: '16/9' }}>
                                        <video src={video.downloadUrl} controls style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div style={{ overflow: 'hidden' }}>
                                            <h4 style={{ fontWeight: 600, marginBottom: '0.25rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{video.title}</h4>
                                            <div style={{ fontSize: '0.75rem', color: '#666' }}>{new Date(video.createdAt).toLocaleDateString()}</div>
                                        </div>
                                        <div style={{ padding: '0.25rem 0.6rem', borderRadius: '20px', fontSize: '0.7rem', fontWeight: 600, background: video.status === 'Published' ? 'rgba(76, 175, 80, 0.1)' : 'rgba(255, 193, 7, 0.1)', color: video.status === 'Published' ? '#4caf50' : '#ffc107' }}>
                                            {video.status}
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                        <label style={{ fontSize: '0.75rem', color: '#888', fontWeight: 600 }}>Target Channel</label>
                                        <div style={{ background: '#111', color: '#aaa', border: '1px solid #333', padding: '0.5rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                                            {video.status === 'Published' ? 'Published successfully' : 'Ready to post'}
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <a href={video.downloadUrl} download style={{ flex: 1, background: '#333', color: 'white', padding: '0.6rem', borderRadius: '6px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', textDecoration: 'none' }}>
                                            <Download size={16} /> Download
                                        </a>
                                        {video.status !== 'Published' && (
                                            <button onClick={() => handleOpenUploadModal(video)} disabled={isUploading === video.id} style={{ flex: 1, background: 'var(--primary)', color: 'white', border: 'none', padding: '0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                                {isUploading === video.id ? <RefreshCw size={16} className="animate-spin" /> : <Youtube size={16} />} Post
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {uploadModalVideo && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', padding: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(5px)' }}>
                    <div className="animate-fade-in" style={{ background: '#0a0a0a', border: '1px solid #333', borderRadius: '16px', padding: '2.5rem', width: '100%', maxWidth: '500px', display: 'flex', flexDirection: 'column', gap: '1.5rem', boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'white' }}>
                                <Youtube className="text-primary" size={28} /> Publish Video
                            </h3>
                            <button onClick={() => setUploadModalVideo(null)} style={{ background: 'transparent', border: 'none', color: '#666', cursor: 'pointer', fontSize: '2rem', lineHeight: '1rem', padding: 0 }} aria-label="Close modal">&times;</button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: '#888', fontWeight: 600 }}>Select Destination Channel</label>
                            <select
                                value={uploadModalChannel}
                                onChange={(e) => setUploadModalChannel(e.target.value)}
                                style={{ background: '#151515', color: 'white', border: '1px solid #333', padding: '1rem', borderRadius: '8px', fontSize: '1rem', cursor: 'pointer', appearance: 'none' }}
                            >
                                <option value="session">Primary Account (Mother ID)</option>
                                {channels.map(c => <option key={c.id} value={c.id}>{c.title} (Connected Identity)</option>)}
                            </select>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: '#888', fontWeight: 600 }}>Video Title</label>
                            <input
                                type="text"
                                value={uploadModalTitle}
                                onChange={(e) => setUploadModalTitle(e.target.value)}
                                placeholder="Enter an engaging title..."
                                style={{ background: '#151515', color: 'white', border: '1px solid #333', padding: '1rem', borderRadius: '8px', fontSize: '1rem' }}
                            />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: '#888', fontWeight: 600 }}>Description</label>
                            <textarea
                                value={uploadModalDesc}
                                onChange={(e) => setUploadModalDesc(e.target.value)}
                                placeholder="Tell viewers about your video..."
                                rows={4}
                                style={{ background: '#151515', color: 'white', border: '1px solid #333', padding: '1rem', borderRadius: '8px', fontSize: '1rem', resize: 'vertical' }}
                            />
                        </div>

                        {uploadMessage && (
                            <div style={{ padding: '1rem', borderRadius: '8px', background: uploadMessage.type === 'error' ? 'rgba(244, 67, 54, 0.1)' : 'rgba(76, 175, 80, 0.1)', color: uploadMessage.type === 'error' ? '#f44336' : '#4caf50', fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                {uploadMessage.type === 'error' ? <Zap size={18} /> : <CheckCircle2 size={18} />}
                                {uploadMessage.text}
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                            <button onClick={() => setUploadModalVideo(null)} disabled={isUploading === uploadModalVideo.id} style={{ flex: 1, padding: '1rem', background: '#222', color: 'white', border: '1px solid #333', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}>Cancel</button>
                            <button onClick={handleUpload} disabled={isUploading === uploadModalVideo.id} style={{ flex: 2, padding: '1rem', background: 'var(--primary)', color: 'black', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', fontSize: '1rem', boxShadow: '0 4px 15px rgba(255, 204, 0, 0.3)' }}>
                                {isUploading === uploadModalVideo.id ? <RefreshCw className="animate-spin" size={20} /> : <Youtube size={20} />}
                                {isUploading === uploadModalVideo.id ? 'Uploading...' : 'Confirm & Post'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
export default dynamic(() => Promise.resolve(RemixEnginePage), {
    ssr: false
});
