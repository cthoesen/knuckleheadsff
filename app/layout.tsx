import './globals.css';
import { Pridi, Public_Sans } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

const pridi = Pridi({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-pridi', display: 'swap' });
const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-public-sans', display: 'swap' });

export const metadata = {
  title: 'Knuckleheads Fantasy Football',
  description: 'Tools, standings and draft order for the four Knuckleheads fantasy football leagues.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${pridi.variable} ${publicSans.variable}`}>
      <body>
        {children}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  )
}
