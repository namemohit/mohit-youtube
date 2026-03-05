'use client';

import React, { useState } from 'react';
import { Sparkles, Image as ImageIcon, Zap, TrendingUp, Video, Wand2, Info, RefreshCw } from 'lucide-react';
import { useSession } from 'next-auth/react';

export default function AIStudioPage() {
    const { data: session } = useSession();
    const [activeTool, setActiveTool] = useState<string | null>(null);
    const [videos, setVideos] = useState<any[]>([]);
    const [loadingVideos, setLoadingVideos] = useState(false);
    const [selectedVideo, setSelectedVideo] = useState<any>(null);
    const [topic, setTopic] = useState('');
    const [style, setStyle] = useState('High Contrast / Viral');
    const [aspectRatio, setAspectRatio] = useState('16:9 (Landscape)');

    React.useEffect(() => {
        if (session && activeTool === 'thumbnails') {
            fetchVideos();
        }
    }, [session, activeTool]);

    const fetchVideos = async () => {
        setLoadingVideos(true);
        try {
            const res = await fetch('/api/youtube/videos');
            const data = await res.json();
            setVideos(data || []);
        } catch (error) {
            console.error('Error fetching videos:', error);
        } finally {
            setLoadingVideos(false);
        }
    };

    const handleSelectVideo = (video: any) => {
        setSelectedVideo(video);
        setTopic(video.snippet.title);
    };

    const viralTools = [
        {
            id: 'thumbnails',
            name: 'Viral Thumbnail Generator',
            description: 'Generate high-contrast, click-worthy thumbnails using Imagen 3.',
            icon: <ImageIcon size={24} />,
            color: '#4285F4', // Google Blue
            isNew: true,
        },
        {
            id: 'hooks',
            name: 'Viral Hook Engine',
            description: 'Analyze viral transcripts and rewrite your scripts for maximum retention.',
            icon: <Zap size={24} />,
            color: '#FBBC05', // Google Yellow
            isNew: true,
        },
        {
            id: 'radar',
            name: 'Viral Radar',
            description: 'Real-time Google Trends analysis for your specific AI niche.',
            icon: <TrendingUp size={24} />,
            color: '#34A853', // Google Green
        },
        {
            id: 'clip',
            name: 'Auto-Clip Viral Moments',
            description: 'AI-driven detection of high-intensity moments for YouTube Shorts.',
            icon: <Video size={24} />,
            color: '#EA4335', // Google Red
        },
    ];

    if (!session) return null;

    return (
        <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
            <header className="header" style={{ marginBottom: '3rem' }}>
                <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Sparkles className="text-primary" size={28} />
                    Google AI Studio
                </h1>
                <p className="subtitle">Premium "Viral-First" tools powered by Vertex AI & Gemini.</p>
            </header>

            {!activeTool ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '2rem' }}>
                    {viralTools.map((tool) => (
                        <div
                            key={tool.id}
                            className="section-card hover-lift"
                            onClick={() => setActiveTool(tool.id)}
                            style={{
                                cursor: 'pointer',
                                border: '1px solid #333',
                                transition: 'all 0.3s ease',
                                position: 'relative',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '1rem'
                            }}
                        >
                            {tool.isNew && (
                                <div style={{
                                    position: 'absolute',
                                    top: '1rem',
                                    right: '1rem',
                                    background: 'var(--primary)',
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '0.2rem 0.5rem',
                                    borderRadius: '4px',
                                    textTransform: 'uppercase'
                                }}>
                                    New
                                </div>
                            )}
                            <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '12px',
                                background: `${tool.color}15`,
                                color: tool.color,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                {tool.icon}
                            </div>
                            <div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>{tool.name}</h3>
                                <p style={{ color: '#888', fontSize: '0.9rem', lineHeight: '1.5' }}>{tool.description}</p>
                            </div>
                            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontWeight: 600, fontSize: '0.875rem' }}>
                                Launch Tool <Wand2 size={16} />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div>
                    <button
                        onClick={() => setActiveTool(null)}
                        style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        ← Back to AI Studio
                    </button>

                    {activeTool === 'thumbnails' ? (
                        <div className="section-card animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto' }}>
                            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <ImageIcon className="text-primary" />
                                Viral Thumbnail Generator
                            </h2>

                            {/* Video Picker */}
                            <div style={{ marginBottom: '2.5rem' }}>
                                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '1rem' }}>
                                    Pick a video to transform:
                                </label>
                                {loadingVideos ? (
                                    <div style={{ padding: '2rem', textAlign: 'center' }}>
                                        <RefreshCw size={24} className="animate-spin text-primary" />
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', overflowX: 'auto', gap: '1rem', paddingBottom: '1rem' }} className="custom-scrollbar">
                                        {videos.length > 0 ? (
                                            videos.map((video) => (
                                                <div
                                                    key={video.id.videoId}
                                                    onClick={() => handleSelectVideo(video)}
                                                    style={{
                                                        flexShrink: 0,
                                                        width: '180px',
                                                        cursor: 'pointer',
                                                        borderRadius: '12px',
                                                        overflow: 'hidden',
                                                        border: selectedVideo?.id.videoId === video.id.videoId ? '2px solid var(--primary)' : '2px solid transparent',
                                                        transition: 'all 0.2s ease',
                                                        opacity: selectedVideo && selectedVideo.id.videoId !== video.id.videoId ? 0.6 : 1
                                                    }}
                                                >
                                                    <img
                                                        src={video.snippet.thumbnails.medium.url}
                                                        alt={video.snippet.title}
                                                        style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }}
                                                    />
                                                    <div style={{ padding: '0.5rem', background: '#111' }}>
                                                        <p style={{ fontSize: '0.75rem', color: 'white', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {video.snippet.title}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <p style={{ color: '#444', fontSize: '0.9rem' }}>No recent videos found.</p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '0.5rem' }}>Video Topic / Hook</label>
                                        <textarea
                                            value={topic}
                                            onChange={(e) => setTopic(e.target.value)}
                                            placeholder="e.g., How I built an AI Agent in 5 minutes..."
                                            style={{ width: '100%', height: '100px', padding: '1rem', borderRadius: '8px', background: '#1a1a1a', border: '1px solid #333', color: 'white', resize: 'none' }}
                                        />
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '0.5rem' }}>Style</label>
                                            <select
                                                value={style}
                                                onChange={(e) => setStyle(e.target.value)}
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#1a1a1a', border: '1px solid #333', color: 'white' }}
                                            >
                                                <option>High Contrast / Viral</option>
                                                <option>Minimalist Tech</option>
                                                <option>Futuristic Cyberpunk</option>
                                                <option>Clean Educational</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '0.5rem' }}>Aspect Ratio</label>
                                            <select
                                                value={aspectRatio}
                                                onChange={(e) => setAspectRatio(e.target.value)}
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#1a1a1a', border: '1px solid #333', color: 'white' }}
                                            >
                                                <option>16:9 (Landscape)</option>
                                                <option>9:16 (Shorts/Reels)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <button
                                        className="action-button"
                                        style={{ width: '100%', padding: '1rem' }}
                                    >
                                        <Wand2 size={20} />
                                        Generate Viral Thumbnail
                                    </button>
                                </div>
                                <div style={{ border: '2px dashed #333', borderRadius: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.2)', position: 'relative', overflow: 'hidden' }}>
                                    {selectedVideo ? (
                                        <>
                                            <img
                                                src={selectedVideo.snippet.thumbnails.high.url}
                                                alt="Base"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.3, filter: 'blur(4px)' }}
                                            />
                                            <div style={{ position: 'absolute', textAlign: 'center', zIndex: 1 }}>
                                                <Wand2 size={48} className="text-primary" style={{ marginBottom: '1rem', margin: '0 auto' }} />
                                                <p style={{ color: '#888', fontSize: '0.9rem' }}>AI is analyzing "{selectedVideo.snippet.title}"</p>
                                                <p style={{ color: '#555', fontSize: '0.75rem' }}>Original thumbnail will be used as base</p>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <ImageIcon size={48} color="#444" style={{ marginBottom: '1rem' }} />
                                            <p style={{ color: '#666', fontSize: '0.9rem' }}>Select a video to start</p>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="section-card" style={{ minHeight: '400px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                            <div style={{
                                width: '80px',
                                height: '80px',
                                borderRadius: '20px',
                                background: 'rgba(255,255,255,0.05)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: '2rem'
                            }}>
                                {viralTools.find(t => t.id === activeTool)?.icon}
                            </div>
                            <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '1rem' }}>
                                {viralTools.find(t => t.id === activeTool)?.name}
                            </h2>
                            <div style={{ maxWidth: '500px', padding: '1.5rem', background: 'rgba(66, 133, 244, 0.1)', border: '1px solid rgba(66, 133, 244, 0.2)', borderRadius: '12px', display: 'flex', gap: '1rem', textAlign: 'left' }}>
                                <Info className="text-primary" style={{ flexShrink: 0 }} />
                                <p style={{ fontSize: '0.9rem', color: '#ccc' }}>
                                    <strong>Integration in Progress:</strong> I am currently connecting the Vertex AI API for this tool. You'll be able to generate viral content directly here shortly.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
