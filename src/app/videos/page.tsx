'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { RefreshCw, Video } from 'lucide-react';
import VideoCard from '@/components/VideoCard';

export default function VideosPage() {
    const { data: session } = useSession();
    const [videos, setVideos] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (session) {
            fetchData();
        }
    }, [session]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/youtube/videos');
            const data = await res.json();
            setVideos(data);
        } catch (error) {
            console.error('Error fetching YouTube videos:', error);
        } finally {
            setLoading(false);
        }
    };

    if (!session) return null;

    return (
        <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
            <header className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Video className="text-primary" size={28} />
                        Your Videos
                    </h1>
                    <p className="subtitle">Manage and review your published channel content.</p>
                </div>
                <button className="action-button" style={{ background: '#262626', color: '#fff' }} onClick={fetchData}>
                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    Refresh
                </button>
            </header>

            {loading ? (
                <div style={{ padding: '4rem', display: 'flex', justifyContent: 'center' }}>
                    <RefreshCw size={32} className="animate-spin text-primary" />
                </div>
            ) : (
                <div className="video-grid">
                    {videos.length > 0 ? (
                        videos.map((video) => (
                            <VideoCard
                                key={video.id.videoId}
                                title={video.snippet.title}
                                views=""
                                date={new Date(video.snippet.publishedAt).toLocaleDateString()}
                                thumbnail={video.snippet.thumbnails.high.url}
                            />
                        ))
                    ) : (
                        <div style={{ gridColumn: '1 / -1', padding: '4rem', textAlign: 'center', background: '#111', borderRadius: '12px', border: '1px dashed #333' }}>
                            <Video size={48} color="#444" style={{ marginBottom: '1rem' }} />
                            <p style={{ color: '#666' }}>No videos found on this channel yet.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
