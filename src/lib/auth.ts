import GoogleProvider from 'next-auth/providers/google';
import type { NextAuthOptions } from 'next-auth';
import prisma from '@/lib/prisma';
import { listMyChannels } from '@/lib/youtube';
import { cookies } from 'next/headers';

export const authOptions: NextAuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            authorization: {
                params: {
                    scope: 'openid email profile https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.upload',
                    prompt: "select_account",
                    access_type: "offline",
                    response_type: "code"
                }
            }
        }),
    ],
    callbacks: {
        async jwt({ token, account, user, session, trigger }: any) {
            // Initial sign in or adding a new account
            if (account && user) {
                try {
                    const channels = await listMyChannels(account.access_token!);
                    const googleEmail = user.email!; // This is the Google account used NOW

                    // Mother ID Logic: 
                    // 1. Check if we already have an existing session in the token
                    // 2. If not, check if we have a Mother ID in the cookies (set by client)
                    let motherEmail = token?.user?.email;

                    if (!motherEmail) {
                        try {
                            const cookieStore = await cookies();
                            motherEmail = (cookieStore as any).get('ym_mother_id')?.value;
                        } catch (e) { }
                    }

                    if (!motherEmail) {
                        motherEmail = googleEmail;
                    }

                    console.log(`[Auth] Syncing ${channels.length} channels for Mother ID: ${motherEmail} (Source: ${googleEmail})`);

                    // 1. Ensure a profile exists for the Mother ID
                    const profile = await prisma.userGrowthData.upsert({
                        where: { userEmail: motherEmail },
                        update: {
                            // Only update name/image if we either don't have them or we're on the first login
                            name: token?.user?.name || user.name,
                            image: token?.user?.image || user.image,
                        },
                        create: {
                            userEmail: motherEmail,
                            name: user.name,
                            image: user.image,
                        }
                    });

                    // 2. Sync all discovered channels
                    for (const stats of channels) {
                        await prisma.youTubeChannel.upsert({
                            where: { channelId: stats.id! },
                            update: {
                                userEmail: motherEmail,
                                googleEmail: googleEmail, // Who authorized this?
                                title: stats.snippet?.title || 'Unknown Channel',
                                thumbnail: stats.snippet?.thumbnails?.default?.url,
                                accessToken: account.access_token!,
                                refreshToken: account.refresh_token || undefined,
                                expiresAt: new Date(account.expires_at! * 1000),
                            },
                            create: {
                                userEmail: motherEmail,
                                googleEmail: googleEmail,
                                channelId: stats.id!,
                                title: stats.snippet?.title || 'Unknown Channel',
                                thumbnail: stats.snippet?.thumbnails?.default?.url,
                                accessToken: account.access_token!,
                                refreshToken: account.refresh_token,
                                expiresAt: new Date(account.expires_at! * 1000),
                            },
                        });
                    }

                    // If we are already logged in (linking case), return original token 
                    // to keep the Mother name/image active in the session
                    if (token?.user?.email) {
                        console.log(`[Auth] Linking to existing session, keeping ID: ${token.user.name}`);
                        return token;
                    }

                    // If we restored from cookie or this is the first login, 
                    // force the session to use the Mother profile info
                    console.log(`[Auth] Establishing Mother ID session: ${profile.name}`);
                    return {
                        ...token,
                        accessToken: account.access_token,
                        accessTokenExpires: account.expires_at * 1000,
                        refreshToken: account.refresh_token,
                        user: {
                            ...user,
                            email: motherEmail,
                            name: profile.name,
                            image: profile.image,
                        }
                    };
                } catch (err) {
                    console.error('Failed to sync channel on signin:', err);
                }

                // Fallback for first time login
                return {
                    accessToken: account.access_token,
                    accessTokenExpires: account.expires_at * 1000,
                    refreshToken: account.refresh_token,
                    user,
                };
            }

            // Return previous token if the access token has not expired yet
            if (Date.now() < token.accessTokenExpires) {
                return token;
            }

            // Access token has expired, try to update it
            return refreshAccessToken(token);
        },
        async session({ session, token }: any) {
            session.user = token.user;
            session.accessToken = token.accessToken;
            session.error = token.error;
            return session;
        },
    },
    secret: process.env.NEXTAUTH_SECRET,
};

async function refreshAccessToken(token: any) {
    try {
        const url =
            "https://oauth2.googleapis.com/token?" +
            new URLSearchParams({
                client_id: process.env.GOOGLE_CLIENT_ID!,
                client_secret: process.env.GOOGLE_CLIENT_SECRET!,
                grant_type: "refresh_token",
                refresh_token: token.refreshToken,
            });

        const response = await fetch(url, {
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method: "POST",
        });

        const refreshedTokens = await response.json();

        if (!response.ok) {
            throw refreshedTokens;
        }

        return {
            ...token,
            accessToken: refreshedTokens.access_token,
            accessTokenExpires: Date.now() + refreshedTokens.expires_in * 1000,
            refreshToken: refreshedTokens.refresh_token ?? token.refreshToken, // Fall back to old refresh token
        };
    } catch (error) {
        console.error("RefreshAccessTokenError", error);

        return {
            ...token,
            error: "RefreshAccessTokenError",
        };
    }
}
