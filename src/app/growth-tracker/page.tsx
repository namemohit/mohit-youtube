'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { RefreshCw, BookOpen, Lightbulb, CheckCircle2, Circle, Info } from 'lucide-react';

export default function GrowthTrackerPage() {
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

    if (!session) return null; // Handled by DashboardLayout
    if (loading) return (
        <div style={{ height: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <RefreshCw size={32} className="animate-spin text-primary" />
        </div>
    );

    return <GrowthTracker stats={stats} videos={videos} />;
}

function GrowthTracker({ stats, videos }: { stats: any, videos: any[] }) {
    const [manualChecks, setManualChecks] = useState<Record<string, boolean>>({});
    const [showGuide, setShowGuide] = useState(false);
    const [nichePitch, setNichePitch] = useState('');
    const [audienceAvatar, setAudienceAvatar] = useState('');
    const [isSyncing, setIsSyncing] = useState(false);
    const [isDBLoading, setIsDBLoading] = useState(true);

    const fetchDBData = async () => {
        setIsDBLoading(true);
        try {
            const res = await fetch('/api/growth');
            const data = await res.json();
            if (data.manualChecks) setManualChecks(data.manualChecks);
            if (data.nichePitch) setNichePitch(data.nichePitch);
            if (data.audienceAvatar) setAudienceAvatar(data.audienceAvatar);
        } catch (e) {
            console.error('Error fetching growth data from DB');
        } finally {
            setIsDBLoading(false);
        }
    };

    useEffect(() => {
        fetchDBData();
    }, []);

    const syncWithDB = async (checks: any, pitch: string, avatar: string) => {
        if (isDBLoading) return; // Prevent overwriting with defaults while loading
        setIsSyncing(true);
        try {
            await fetch('/api/growth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ manualChecks: checks, nichePitch: pitch, audienceAvatar: avatar }),
            });
        } catch (e) {
            console.error('Sync error');
        } finally {
            setIsSyncing(false);
        }
    };

    const saveNicheData = (pitch: string, avatar: string) => {
        setNichePitch(pitch);
        setAudienceAvatar(avatar);
        syncWithDB(manualChecks, pitch, avatar);
    };

    const handleRestore = () => {
        fetchDBData();
    };

    const toggleGoal = (phaseId: number, goalLabel: string) => {
        const key = `${phaseId}-${goalLabel}`;
        const newChecks = { ...manualChecks, [key]: !manualChecks[key] };
        setManualChecks(newChecks);
        syncWithDB(newChecks, nichePitch, audienceAvatar);
    };

    const subCount = parseInt(stats?.statistics?.subscriberCount || '0');
    const videoCount = parseInt(stats?.statistics?.videoCount || '0');

    const getGoalInfo = (phaseId: number, goal: any) => {
        let isChecked = false;
        let statusText = '';

        if (goal.auto) {
            if (goal.id === 'branding') {
                // More robust branding check for banner and logo
                const hasBanner = !!stats?.brandingSettings?.image?.bannerExternalUrl ||
                    !!stats?.brandingSettings?.image?.bannerImageUrl ||
                    !!stats?.brandingSettings?.image?.bannerTabletLowImageUrl;
                const hasLogo = !!stats?.snippet?.thumbnails?.high?.url ||
                    !!stats?.snippet?.thumbnails?.default?.url ||
                    !!stats?.snippet?.thumbnails?.medium?.url;
                const hasAbout = (stats?.snippet?.description || '').trim().length >= 3;

                const missing = [];
                if (!hasBanner) missing.push('Banner');
                if (!hasLogo) missing.push('Logo');
                if (!hasAbout) missing.push('About');

                isChecked = hasBanner && hasAbout; // Logo is almost always there if channel exists
                statusText = isChecked ? 'Complete' : `Missing: ${missing.join(', ')}`;

                if (!isChecked && stats) {
                    console.warn('Branding Verification Debug:', { hasBanner, hasLogo, hasAbout, branding: stats.brandingSettings, snippet: stats.snippet });
                }
            } else if (goal.id === 'videos-5') {
                isChecked = videoCount >= 5;
                statusText = `${Math.min(videoCount, 5)}/5 videos`;
            } else if (goal.id === 'subs-100') {
                isChecked = subCount >= 100;
                statusText = `${subCount.toLocaleString()}/100 subscribers`;
            } else if (goal.id === 'subs-1000') {
                isChecked = subCount >= 1000;
                statusText = `${subCount.toLocaleString()}/1,000 subscribers`;
            } else if (goal.id === 'subs-10000') {
                isChecked = subCount >= 10000;
                statusText = `${subCount.toLocaleString()}/10,000 subscribers`;
            } else if (goal.id === 'subs-50000') {
                isChecked = subCount >= 50000;
                statusText = `${subCount.toLocaleString()}/50,000 subscribers`;
            }
        } else {
            isChecked = manualChecks[`${phaseId}-${goal.label}`] || false;
            if (goal.id === 'niche') {
                const hasNiche = !!nichePitch && !!audienceAvatar;
                statusText = hasNiche ? 'Strategy recorded' : 'Define in Workspace';
            }
        }

        return { isChecked, statusText };
    };

    const phases = [
        {
            id: 1,
            name: 'Phase 1: Building the Foundation',
            description: 'Focus: Channel setup and early learning (0-100 subscribers).',
            goals: [
                { id: 'niche', label: 'Define precise niche and target audience', auto: false },
                { id: 'branding', label: 'Complete channel branding (Banner, Logo, About)', auto: true },
                { id: 'videos-5', label: 'Publish first 5 high-quality videos', auto: true },
                { id: 'seo', label: 'Implement basic SEO for each video', auto: false },
                { id: 'subs-100', label: 'Reach 100 subscribers', auto: true },
            ]
        },
        {
            id: 2,
            name: 'Phase 2: Optimizing for Clicks and Pacing',
            description: 'Focus: Improving Retention and CTR (100-1,000 subscribers).',
            goals: [
                { id: 'schedule', label: 'Achieve a consistent weekly upload schedule', auto: false },
                { id: 'shorts', label: 'Experiment with 5 YouTube Shorts for discovery', auto: false },
                { id: 'ctr', label: 'Improve average CTR by optimizing thumbnails', auto: false },
                { id: 'subs-1000', label: 'Reach 1,000 subscribers', auto: true },
                { id: 'watch-hours', label: 'Reach 4,000 watch hours', auto: false },
            ]
        },
        {
            id: 3,
            name: 'Phase 3: Scaling and Community',
            description: 'Focus: Deepening community engagement (1,000-10,000 subscribers).',
            goals: [
                { id: 'community', label: 'Engage with audience via Community Tab', auto: false },
                { id: 'comments', label: 'Respond to most comments on every video', auto: false },
                { id: 'collab', label: 'Collaborate with at least one other creator', auto: false },
                { id: 'analytics', label: 'Refine content based on analytics', auto: false },
                { id: 'subs-10000', label: 'Reach 10,000 subscribers', auto: true },
            ]
        },
        {
            id: 4,
            name: 'Phase 4: Media House Growth',
            description: 'Focus: Professionalization and expansion (10,000+ subscribers).',
            goals: [
                { id: 'workflow', label: 'Establish a production workflow (scripting, editing)', auto: false },
                { id: 'playlists', label: 'Diversify into series or playlists', auto: false },
                { id: 'partners', label: 'Explore brand partnerships or memberships', auto: false },
                { id: 'subs-50000', label: 'Reach 50,000+ subscribers', auto: true },
            ]
        }
    ];

    return (
        <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
            <header className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        Growth Tracker
                        {isSyncing && <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 400, opacity: 0.8 }} className="animate-pulse">Syncing...</span>}
                    </h1>
                    <p className="subtitle">Targeting growth in specific phases and achieving established milestones.</p>
                </div>
                <button
                    onClick={() => setShowGuide(!showGuide)}
                    className="action-button"
                    style={{ background: showGuide ? 'var(--primary)' : '#262626', color: '#fff', border: 'none' }}
                >
                    <BookOpen size={18} />
                    {showGuide ? 'Close Workspace' : 'Strategy Workspace'}
                </button>
            </header>

            {showGuide && (
                <div className="section-card animate-fade-in" style={{ marginBottom: '2rem', border: '1px solid var(--primary)', background: 'rgba(255, 69, 58, 0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '1.5rem', fontWeight: 800 }}>
                            <Lightbulb className="text-primary" />
                            Niche & Audience Strategy
                        </h2>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            <div style={{ background: '#111', padding: '1.5rem', borderRadius: '12px', border: '1px solid #222' }}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--primary)' }}>1. Define a Precise Niche</h3>
                                <p style={{ fontSize: '0.9rem', color: '#ccc', lineHeight: '1.5', marginBottom: '1rem' }}>
                                    Don't just pick a topic; pick a <strong>specific angle</strong>. Instead of "AI videos", try "AI automation for marketing professionals".
                                </p>
                                <div style={{ background: '#1a1a1a', padding: '1rem', borderRadius: '8px', fontSize: '0.85rem' }}>
                                    <strong>The 10-Video Test:</strong> If you can't brainstorm 10 specific video titles right now, your niche is either too broad or too narrow.
                                </div>
                            </div>

                            <div style={{ background: '#111', padding: '1.5rem', borderRadius: '12px', border: '1px solid #222' }}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--primary)' }}>2. Create an Audience Avatar</h3>
                                <p style={{ fontSize: '0.9rem', color: '#ccc', lineHeight: '1.5', marginBottom: '1rem' }}>
                                    Identify a "real person" you are talking to. Define their age, their 2 AM pain points, and what other channels they currently watch.
                                </p>
                                <div style={{ background: '#1a1a1a', padding: '1rem', borderRadius: '8px', fontSize: '0.85rem' }}>
                                    <strong>Pro Tip:</strong> Your audience avatar helps you decide on the tone, thumbnail style, and vocabulary for every video.
                                </div>
                            </div>
                        </div>

                        <div style={{ background: '#111', padding: '2rem', borderRadius: '12px', border: '1px solid var(--primary)', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>Record Your Strategy</h3>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>One Sentence Pitch</label>
                                <textarea
                                    value={nichePitch}
                                    onChange={(e) => saveNicheData(e.target.value, audienceAvatar)}
                                    placeholder="I help [audience] achieve [result] through [method]..."
                                    style={{ width: '100%', minHeight: '80px', background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', padding: '0.75rem', color: '#fff', fontSize: '0.9rem', resize: 'vertical' }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>Target Audience Avatar</label>
                                <textarea
                                    value={audienceAvatar}
                                    onChange={(e) => saveNicheData(nichePitch, e.target.value)}
                                    placeholder="Describe your ideal viewer (Age, pain points, interests)..."
                                    style={{ width: '100%', minHeight: '120px', background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', padding: '0.75rem', color: '#fff', fontSize: '0.9rem', resize: 'vertical' }}
                                />
                            </div>

                            <div style={{ padding: '0.75rem', background: 'rgba(16, 185, 129, 0.05)', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <CheckCircle2 size={16} color="#10b981" />
                                    <span style={{ fontSize: '0.75rem', color: '#10b981' }}>Saved automatically.</span>
                                </div>
                                <button
                                    onClick={handleRestore}
                                    style={{
                                        fontSize: '0.7rem',
                                        background: '#222',
                                        color: '#aaa',
                                        border: '1px solid #333',
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        cursor: 'pointer'
                                    }}>
                                    Restore from DB
                                </button>
                            </div>
                        </div>
                    </div>

                    <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981', fontWeight: 600, fontSize: '0.9rem' }}>
                            <Info size={16} />
                            Algorithm Tip:
                        </div>
                        <p style={{ fontSize: '0.85rem', color: '#aaa', marginTop: '0.5rem' }}>
                            Defining this is for <strong>both</strong> your own reference and for YouTube's algorithm. Use the keywords from your workspace here in your video titles and descriptions!
                        </p>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
                {phases.map((phase) => {
                    const processedGoals = phase.goals.map(g => ({ ...g, ...getGoalInfo(phase.id, g) }));
                    const completedGoals = processedGoals.filter(g => g.isChecked).length;
                    const progress = (completedGoals / phase.goals.length) * 100;

                    return (
                        <div key={phase.id} className="section-card" style={{ borderLeft: `4px solid ${progress === 100 ? '#10b981' : progress > 0 ? 'var(--primary)' : '#333'}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.25rem', color: progress === 100 ? '#10b981' : '#fff' }}>
                                        {phase.name}
                                    </h3>
                                    <p style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>{phase.description}</p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: progress === 100 ? '#10b981' : 'var(--primary)' }}>
                                        {Math.round(progress)}%
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                                        {completedGoals} / {phase.goals.length} Goals
                                    </div>
                                </div>
                            </div>

                            {/* Progress Bar */}
                            <div style={{ width: '100%', height: '6px', background: '#1a1a1a', borderRadius: '3px', marginBottom: '1.5rem', overflow: 'hidden' }}>
                                <div style={{
                                    width: `${progress}%`,
                                    height: '100%',
                                    background: progress === 100 ? '#10b981' : 'var(--primary)',
                                    boxShadow: progress > 0 ? '0 0 10px var(--primary)' : 'none',
                                    transition: 'width 0.5s ease'
                                }} />
                            </div>

                            {/* Goal List */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                                {processedGoals.map((goal, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => !goal.auto && toggleGoal(phase.id, goal.label)}
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.5rem',
                                            padding: '1rem',
                                            background: goal.isChecked ? 'rgba(16, 185, 129, 0.05)' : '#161616',
                                            borderRadius: '10px',
                                            border: goal.isChecked ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid #222',
                                            transition: 'all 0.3s',
                                            cursor: goal.auto ? 'default' : 'pointer',
                                            position: 'relative',
                                            overflow: 'hidden'
                                        }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                            {goal.isChecked ?
                                                <CheckCircle2 size={18} color="#10b981" /> :
                                                <Circle size={18} color="#444" />
                                            }
                                            <span style={{
                                                fontSize: '0.875rem',
                                                fontWeight: 500,
                                                color: goal.isChecked ? '#10b981' : '#ccc',
                                                textDecoration: goal.isChecked ? 'line-through' : 'none',
                                                opacity: goal.isChecked ? 0.8 : 1
                                            }}>
                                                {goal.label}
                                            </span>
                                            {goal.auto ? (
                                                <span style={{
                                                    marginLeft: 'auto',
                                                    fontSize: '0.6rem',
                                                    padding: '2px 6px',
                                                    background: '#222',
                                                    borderRadius: '4px',
                                                    color: '#666',
                                                    fontWeight: 600,
                                                    letterSpacing: '0.05em'
                                                }}>AUTO</span>
                                            ) : (
                                                <span style={{
                                                    marginLeft: 'auto',
                                                    fontSize: '0.6rem',
                                                    padding: '2px 6px',
                                                    background: '#222',
                                                    borderRadius: '4px',
                                                    color: '#666',
                                                    fontWeight: 600,
                                                    letterSpacing: '0.05em'
                                                }}>MANUAL</span>
                                            )}
                                        </div>

                                        {/* Status Row */}
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            marginTop: '0.25rem',
                                            padding: '0.4rem 0.75rem',
                                            background: goal.isChecked ? 'rgba(16, 185, 129, 0.1)' : '#0f0f0f',
                                            borderRadius: '6px',
                                            fontSize: '0.75rem',
                                            color: goal.isChecked ? '#10b981' : (goal.statusText.includes('Missing') ? 'var(--primary)' : '#888'),
                                            fontWeight: 600
                                        }}>
                                            {goal.isChecked ? 'Verified' : goal.statusText}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
