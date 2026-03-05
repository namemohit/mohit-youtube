'use client';

import React from 'react';
import { useSession } from 'next-auth/react';
import { MessageSquare, Cpu } from 'lucide-react';

export default function AIInsightsPage() {
    const { data: session } = useSession();

    if (!session) return null;

    return (
        <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
            <header className="header" style={{ marginBottom: '3rem' }}>
                <h1 className="title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <MessageSquare className="text-primary" size={28} />
                    AI Insights
                </h1>
                <p className="subtitle">Automatically generated feedback based on your recent analytics performance.</p>
            </header>

            <div style={{ height: '40vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#111', borderRadius: '12px', border: '1px dashed #333' }}>
                <Cpu size={48} color="#444" style={{ marginBottom: '1rem' }} />
                <p style={{ color: '#666', fontSize: '1.2rem', marginBottom: '0.5rem' }}>Coming Soon</p>
                <p style={{ color: '#555', fontSize: '0.9rem', maxWidth: '400px' }}>Our analytics insight engines are gathering data to provide actionable advice. Check back later.</p>
            </div>
        </div>
    );
}
