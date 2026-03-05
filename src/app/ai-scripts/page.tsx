'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { FileText, Cpu, Zap, ScrollText, Copy, Check, RefreshCw, Wand2, Info } from 'lucide-react';

export default function AIScriptsPage() {
    const { data: session } = useSession();
    const [activeTab, setActiveTab] = useState<'hooks' | 'script'>('hooks');
    const [videos, setVideos] = useState<any[]>([]);
    const [loadingVideos, setLoadingVideos] = useState(false);
    const [selectedVideo, setSelectedVideo] = useState<any>(null);
    const [topic, setTopic] = useState('');
    const [audience, setAudience] = useState('General AI Enthusiasts');
    const [generating, setGenerating] = useState(false);
    const [output, setOutput] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (session) {
            fetchVideos();
        }
    }, [session]);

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

    const handleGenerate = () => {
        setGenerating(true);
        // Simulate AI generation for now
        setTimeout(() => {
            if (activeTab === 'hooks') {
                setOutput(`1. 🚨 STOP scrolling! This AI secret is about to change everything.\n2. China just entered the era of [Topic] and the world isn't ready.\n3. I tested 50+ AI tools so you don't have to. Here's why [Topic] is the winner.`);
            } else {
                setOutput(`[HOOK]\nSTOP scrolling! This AI secret is about to change everything.\n\n[VALUE]\nMost people think [Topic] is complicated, but with this one trick, you can automate it in seconds.\n\n[VISUAL CUE: Screen recording of the tool]\n\n[CTA]\nFollow for more AI hacks!`);
            }
            setGenerating(false);
        }, 1500);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(output);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (!session) return null;

    return (
        <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
            <header className="header" style={{ marginBottom: '3rem' }}>
                <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <FileText className="text-primary" size={28} />
                    AI Script Engine
                </h1>
                <p className="subtitle">Craft viral-ready scripts and scroll-stopping hooks in seconds.</p>
            </header>

            <div className="section-card" style={{ maxWidth: '1000px', margin: '0 auto' }}>
                {/* Tabs */}
                <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid #333', marginBottom: '2rem' }}>
                    <button
                        onClick={() => setActiveTab('hooks')}
                        style={{
                            padding: '1rem 2rem',
                            background: 'none',
                            border: 'none',
                            color: activeTab === 'hooks' ? 'var(--primary)' : '#666',
                            borderBottom: activeTab === 'hooks' ? '2px solid var(--primary)' : '2px solid transparent',
                            cursor: 'pointer',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem'
                        }}
                    >
                        <Zap size={18} />
                        Hook Generator
                    </button>
                    <button
                        onClick={() => setActiveTab('script')}
                        style={{
                            padding: '1rem 2rem',
                            background: 'none',
                            border: 'none',
                            color: activeTab === 'script' ? 'var(--primary)' : '#666',
                            borderBottom: activeTab === 'script' ? '2px solid var(--primary)' : '2px solid transparent',
                            cursor: 'pointer',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem'
                        }}
                    >
                        <ScrollText size={18} />
                        Viral Script
                    </button>
                </div>

                {/* Video Picker */}
                <div style={{ marginBottom: '2.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <label style={{ fontSize: '0.875rem', fontWeight: 600, color: '#aaa' }}>
                            Analyze an existing video:
                        </label>
                        {selectedVideo && (
                            <button onClick={() => setSelectedVideo(null)} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.75rem', cursor: 'pointer' }}>
                                Clear Selection
                            </button>
                        )}
                    </div>
                    {loadingVideos ? (
                        <div style={{ padding: '2rem', textAlign: 'center' }}>
                            <RefreshCw size={24} className="animate-spin text-primary" />
                        </div>
                    ) : (
                        <div style={{ display: 'flex', overflowX: 'auto', gap: '1rem', paddingBottom: '1rem' }} className="custom-scrollbar">
                            {videos.map((video) => (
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
                            ))}
                        </div>
                    )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '0.5rem' }}>Topic / Niche</label>
                            <input
                                type="text"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                placeholder="e.g. AI Automation for Real Estate"
                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#1a1a1a', border: '1px solid #333', color: 'white' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#aaa', marginBottom: '0.5rem' }}>Target Audience</label>
                            <input
                                type="text"
                                value={audience}
                                onChange={(e) => setAudience(e.target.value)}
                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#1a1a1a', border: '1px solid #333', color: 'white' }}
                            />
                        </div>
                        <button
                            className="action-button"
                            onClick={handleGenerate}
                            disabled={generating || !topic}
                            style={{ width: '100%', padding: '1rem', opacity: generating || !topic ? 0.5 : 1 }}
                        >
                            {generating ? <RefreshCw size={20} className="animate-spin" /> : <Wand2 size={20} />}
                            {generating ? 'Engine is thinking...' : 'Generate Viral Content'}
                        </button>
                    </div>

                    <div style={{ position: 'relative', background: '#0a0a0a', border: '1px solid #222', borderRadius: '12px', padding: '1.5rem' }}>
                        {output ? (
                            <>
                                <pre style={{ color: '#ccc', fontSize: '0.9rem', lineHeight: '1.6', whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                                    {output}
                                </pre>
                                <button
                                    onClick={handleCopy}
                                    style={{ position: 'absolute', top: '1rem', right: '1rem', background: '#222', border: '1px solid #333', color: '#888', padding: '0.5rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                                >
                                    {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                                    {copied ? 'Copied' : 'Copy'}
                                </button>
                            </>
                        ) : (
                            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#444' }}>
                                <Cpu size={48} style={{ marginBottom: '1rem' }} />
                                <p style={{ fontSize: '0.9rem' }}>AI output will appear here</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
