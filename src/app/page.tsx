'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { RefreshCw, TrendingUp, Users, Eye, Video, Plus, BarChart3 } from 'lucide-react';
import VideoCard from '@/components/VideoCard';

export default function YouTubeDashboard() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<any>(null);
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
      const [statsRes, videosRes] = await Promise.all([
        fetch('/api/youtube/stats'),
        fetch('/api/youtube/videos')
      ]);

      const statsData = await statsRes.json();
      const videosData = await videosRes.json();

      setStats(statsData);
      setVideos(videosData);
    } catch (error) {
      console.error('Error fetching YouTube data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!session) return null; // Unauthenticated state handled by layout now

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
      <header className="header animate-fade-in">
        <h1 className="title">Channel Operations</h1>
        <p className="subtitle">Welcome back, {session.user?.name?.split(' ')[0]}. {stats?.snippet?.title || 'Your channel'} is connected.</p>
      </header>

      {/* Stats Grid */}
      <div className="stats-grid animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <div className="stat-card">
          <div className="stat-label">Total Subscribers</div>
          <div className="stat-value">{stats?.statistics?.subscriberCount || '0'}</div>
          <div className="stat-trend positive">
            <Users size={14} style={{ marginRight: '4px' }} />
            Real-time
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Views</div>
          <div className="stat-value">{stats?.statistics?.viewCount || '0'}</div>
          <div className="stat-trend positive">
            <Eye size={14} style={{ marginRight: '4px' }} />
            Lifetime
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Videos</div>
          <div className="stat-value">{stats?.statistics?.videoCount || '0'}</div>
          <div className="stat-trend positive">
            <Video size={14} style={{ marginRight: '4px' }} />
            Uploads
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Engagement</div>
          <div className="stat-value">Active</div>
          <div className="stat-trend" style={{ color: '#888' }}>
            <BarChart3 size={14} style={{ marginRight: '4px' }} />
            Monitoring
          </div>
        </div>
      </div>

      {/* Action Header */}
      <div className="animate-fade-in" style={{ animationDelay: '0.2s', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', marginTop: '3rem' }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <TrendingUp size={22} className="text-primary" />
          Recent Activity
        </h2>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="action-button" style={{ background: '#262626', color: '#fff' }} onClick={fetchData}>
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            className="action-button"
            onClick={() => window.open('https://studio.youtube.com/channel/UC/videos/upload?d=ud', '_blank')}
          >
            <Plus size={18} />
            Upload New
          </button>
        </div>
      </div>

      {/* Video Grid */}
      <div className="video-grid animate-fade-in" style={{ animationDelay: '0.3s' }}>
        {videos.length > 0 ? (
          videos.slice(0, 4).map((video) => (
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
    </div>
  );
}
