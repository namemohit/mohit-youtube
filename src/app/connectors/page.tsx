'use client';

import React, { useState, useEffect } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { RefreshCw, Plus, Youtube, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';

export default function ConnectorsPage() {
    const { data: session } = useSession();
    const [channels, setChannels] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchChannels = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/youtube/channels');
            if (!res.ok) throw new Error('Failed to fetch channels');
            const data = await res.json();
            setChannels(data);
        } catch (err) {
            setError('Could not load connected channels.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (session?.user?.email) {
            // Persist the Mother ID in a cookie so the OAuth callback can link new accounts back to it
            document.cookie = `ym_mother_id=${session.user.email}; path=/; max-age=3600; SameSite=Lax`;
            fetchChannels();
        }
    }, [session]);

    const handleConnectNew = () => {
        // Sign in with Google again to add another account
        signIn('google', { callbackUrl: '/connectors' });
    };

    const handleDeleteChannel = async (id: string, name: string) => {
        if (!confirm(`Are you sure you want to unlink "${name}"?`)) return;

        try {
            const res = await fetch('/api/youtube/channels', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });

            if (res.ok) {
                fetchChannels();
            } else {
                throw new Error('Failed to delete');
            }
        } catch (err) {
            alert('Error unlinking channel');
        }
    };

    if (!session) return null;

    return (
        <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem 1rem' }}>
            <header className="header" style={{ marginBottom: '3rem' }}>
                <h1 className="title">Connectors</h1>
                <p className="subtitle">Manage multiple YouTube channels across different accounts.</p>
            </header>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Linked Channels</h2>
                    <button
                        onClick={handleConnectNew}
                        className="action-button"
                        style={{ padding: '0.5rem 1rem' }}
                    >
                        <Plus size={18} />
                        Connect New Account
                    </button>
                </div>

                {loading ? (
                    <div style={{ padding: '4rem', textAlign: 'center' }}>
                        <RefreshCw size={32} className="animate-spin" style={{ color: 'var(--primary)' }} />
                    </div>
                ) : error ? (
                    <div style={{ padding: '2rem', background: '#2a1a1a', border: '1px solid #4a2a2a', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <AlertCircle color="#ef4444" size={24} />
                        <div>{error}</div>
                    </div>
                ) : channels.length === 0 ? (
                    <div style={{ padding: '4rem', textAlign: 'center', background: '#111', borderRadius: '12px', border: '1px dashed #333' }}>
                        <Youtube size={48} color="#444" style={{ marginBottom: '1rem' }} />
                        <p style={{ color: '#666' }}>No channels connected yet.</p>
                        <button
                            onClick={handleConnectNew}
                            className="text-primary"
                            style={{ marginTop: '0.5rem', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                            Click here to connect your first channel
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {channels.map((channel) => (
                            <div
                                key={channel.id}
                                style={{
                                    padding: '1.25rem',
                                    background: '#1a1a1a',
                                    borderRadius: '12px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    border: '1px solid #262626'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <img
                                        src={channel.thumbnail || ''}
                                        alt={channel.title}
                                        style={{ width: '48px', height: '48px', borderRadius: '12px' }}
                                    />
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{channel.title}</div>
                                        <div style={{ fontSize: '0.85rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                            <CheckCircle2 size={12} color="#10b981" />
                                            Active Connection
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-end' }}>
                                        <div
                                            style={{
                                                fontSize: '0.65rem',
                                                padding: '0.1rem 0.4rem',
                                                background: '#262626',
                                                borderRadius: '4px',
                                                color: '#aaa',
                                                border: '1px solid #333'
                                            }}
                                        >
                                            Connected via: <strong>{channel.googleEmail || channel.userEmail}</strong>
                                        </div>
                                        <div
                                            style={{
                                                fontSize: '0.65rem',
                                                padding: '0.1rem 0.4rem',
                                                background: 'rgba(59, 130, 246, 0.1)',
                                                borderRadius: '4px',
                                                color: '#60a5fa',
                                                border: '1px solid rgba(59, 130, 246, 0.2)'
                                            }}
                                        >
                                            Linked to Profile: {channel.userEmail}
                                        </div>
                                    </div>
                                    <button
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            padding: '0.5rem',
                                            color: '#666',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                        title="Remove connection"
                                        onClick={() => handleDeleteChannel(channel.id, channel.title)}
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#0a0a0a', border: '1px solid #222', borderRadius: '12px' }}>
                    <h3 style={{ fontWeight: 600, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Youtube size={18} color="#f00" />
                        Multi-Channel Support
                    </h3>
                    <p style={{ fontSize: '0.875rem', color: '#888', lineHeight: 1.6, marginBottom: '1rem' }}>
                        YM allows you to connect multiple YouTube channels even if they are on different Gmail accounts or Brand Accounts.
                    </p>
                    <div style={{ padding: '0.75rem', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Pro Tip</div>
                        <p style={{ fontSize: '0.8rem', color: '#aaa', margin: 0 }}>
                            To add multiple <strong>Brand Accounts</strong> from the same Gmail, simply click "Connect New Account" again and choose the next channel you'd like to link!
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
