import React from 'react';
import { Play } from 'lucide-react';

export default function VideoCard({ title, views, date, thumbnail }: { title: string, views: string, date: string, thumbnail: string }) {
    return (
        <div className="video-card">
            <div className="video-thumbnail">
                <img src={thumbnail} alt={title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }} />
                <div style={{
                    position: 'absolute',
                    bottom: '10px',
                    right: '10px',
                    background: 'rgba(0,0,0,0.8)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontSize: '0.75rem'
                }}>
                    Video
                </div>
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(0,0,0,0.3)',
                    opacity: 0,
                    transition: 'opacity 0.3s'
                }} className="hover-play">
                    <Play size={40} fill="white" color="white" />
                </div>
            </div>
            <div className="video-info">
                <h3 className="video-title" style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.5rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{title}</h3>
                <div className="video-meta">
                    <span>{date}</span>
                </div>
            </div>
            <style jsx>{`
        .video-card:hover .hover-play {
          opacity: 1;
        }
      `}</style>
        </div>
    );
}
