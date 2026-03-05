'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signIn, signOut } from 'next-auth/react';
import {
    LayoutDashboard,
    Video,
    RefreshCw,
    FileText,
    MessageSquare,
    Settings,
    Zap,
    LogOut,
    LogIn,
    Trophy,
    Sparkles,
} from 'lucide-react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession();
    const pathname = usePathname();

    // Show nothing while checking auth status to prevent flash
    if (status === 'loading') {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a' }}>
                <div className="animate-spin text-primary"><RefreshCw size={32} /></div>
            </div>
        );
    }

    return (
        <div className="dashboard-container">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-logo">
                    <Zap size={28} fill="currentColor" />
                    <span>YM</span>
                </div>

                <nav className="nav-links">
                    <Link href="/" className={`nav-link ${pathname === '/' ? 'active' : ''}`}>
                        <LayoutDashboard size={20} />
                        Dashboard
                    </Link>
                    <Link href="/videos" className={`nav-link ${pathname === '/videos' ? 'active' : ''}`}>
                        <Video size={20} />
                        Videos
                    </Link>
                    <Link href="/growth-tracker" className={`nav-link ${pathname === '/growth-tracker' ? 'active' : ''}`}>
                        <Trophy size={20} />
                        Growth Tracker
                    </Link>
                    <Link href="/remix-engine" className={`nav-link ${pathname === '/remix-engine' ? 'active' : ''}`}>
                        <RefreshCw size={20} />
                        Remix Engine
                    </Link>
                    <Link href="/ai-scripts" className={`nav-link ${pathname === '/ai-scripts' ? 'active' : ''}`}>
                        <FileText size={20} />
                        AI Scripts
                    </Link>
                    <Link href="/ai-insights" className={`nav-link ${pathname === '/ai-insights' ? 'active' : ''}`}>
                        <MessageSquare size={20} />
                        AI Insights
                    </Link>
                    <Link href="/ai-studio" className={`nav-link ${pathname === '/ai-studio' ? 'active' : ''}`}>
                        <Sparkles size={20} className="text-primary" />
                        AI Studio
                    </Link>
                </nav>

                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div style={{ padding: '0 1rem', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Profile Section</span>
                    </div>

                    {session ? (
                        <div style={{
                            margin: '0 0.5rem 1rem 0.5rem',
                            padding: '1rem',
                            background: 'linear-gradient(145deg, #1a1a1a, #111)',
                            borderRadius: '12px',
                            border: '1px solid var(--card-border)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.4)'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ position: 'relative' }}>
                                    <img
                                        src={session.user?.image || ''}
                                        alt="Profile"
                                        style={{ width: '40px', height: '40px', borderRadius: '10px', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.1)' }}
                                    />
                                    <div style={{
                                        position: 'absolute',
                                        bottom: '-2px',
                                        right: '-2px',
                                        width: '10px',
                                        height: '10px',
                                        background: 'var(--success)',
                                        borderRadius: '50%',
                                        border: '2px solid #1a1a1a'
                                    }}></div>
                                </div>
                                <div style={{ overflow: 'hidden' }}>
                                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{session.user?.name}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <div style={{ fontSize: '0.65rem', color: '#10b981', fontWeight: 800, background: 'rgba(16, 185, 129, 0.1)', padding: '0.1rem 0.4rem', borderRadius: '4px', border: '1px solid rgba(16, 185, 129, 0.2)', textTransform: 'uppercase' }}>Primary</div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 500 }}>Mother ID</div>
                                    </div>
                                </div>
                            </div>
                            <div style={{
                                fontSize: '0.75rem',
                                color: 'var(--muted)',
                                padding: '0.5rem 0.75rem',
                                background: 'rgba(255,255,255,0.03)',
                                borderRadius: '6px',
                                border: '1px solid rgba(255,255,255,0.05)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem'
                            }}>
                                <span style={{ opacity: 0.5 }}>Identity:</span>
                                {session.user?.email}
                            </div>
                        </div>
                    ) : (
                        <button onClick={() => signIn('google')} className="nav-link" style={{ background: 'var(--primary)', color: 'white', margin: '0 0.5rem 1rem 0.5rem' }}>
                            <LogIn size={20} />
                            Login with YouTube
                        </button>
                    )}

                    <Link href="/connectors" className={`nav-link ${pathname === '/connectors' ? 'active' : ''}`}>
                        <RefreshCw size={20} />
                        Connectors
                    </Link>

                    <button className="nav-link">
                        <Settings size={20} />
                        Account Settings
                    </button>

                    {session && (
                        <button
                            onClick={() => {
                                document.cookie = "ym_mother_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
                                signOut();
                            }}
                            className="nav-link"
                            style={{ marginTop: '0.5rem', opacity: 0.7 }}
                        >
                            <LogOut size={20} />
                            Sign Out
                        </button>
                    )}
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                {!session ? (
                    <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', animation: 'fadeIn 0.5s ease' }}>
                        <Zap size={64} color="var(--primary)" style={{ marginBottom: '1.5rem' }} />
                        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '1rem' }}>Connect Your Channel</h1>
                        <p style={{ color: 'var(--muted)', maxWidth: '500px', marginBottom: '2rem' }}>
                            Authentication is required to pull your real-time channel statistics, manage videos, and use the AI remix engine.
                        </p>
                        <button
                            onClick={() => signIn('google')}
                            className="action-button"
                            style={{ fontSize: '1.1rem', padding: '1rem 2.5rem' }}
                        >
                            <LogIn size={22} />
                            Get Started with YouTube
                        </button>
                    </div>
                ) : (
                    children
                )}
            </main>
        </div>
    );
}
