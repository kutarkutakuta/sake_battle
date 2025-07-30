import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "日本酒バトル ー Sake Battler ー",
  description: "日本酒のフレーバーチャートを使ったカードバトルゲーム",
  icons: {
    icon: [
      { url: '/icon.png', type: 'image/png' },
      { url: '/favicon.png', sizes: '32x32', type: 'image/png' }
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }
    ],
    shortcut: '/favicon.png'
  },
  manifest: '/manifest.json',
  openGraph: {
    title: '日本酒バトル ー Sake Battler ー',
    description: '日本酒のフレーバーチャートを使ったカードバトルゲーム',
    url: 'https://sake-battle.vercel.app/',
    siteName: '日本酒バトル ー Sake Battler ー',
    images: [
      {
        url: 'https://sake-battle.vercel.app/icon.png',
        width: 512,
        height: 512,
        alt: '日本酒バトル ー Sake Battler ー',
      },
    ],
    locale: 'ja_JP',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    site: '@kutakutakutar',
    creator: '@kutakutakutar',
    title: '日本酒バトル ー Sake Battler ー',
    description: '日本酒のフレーバーチャートを使ったカードバトルゲーム',
    images: ['https://sake-battle.vercel.app/icon.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
