import type { Metadata } from 'next';
import { Manrope, DM_Serif_Display } from 'next/font/google';
import { RequestSpinner } from '@/components/ui/request-spinner';

import './globals.css';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' });
const serif = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
});
export const metadata: Metadata = {
  title: { default: 'TravelWise — Find your kind of trip', template: '%s | TravelWise' },
  description:
    'Thoughtful city guides, remarkable stays, and a travel notebook for your next adventure.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${serif.variable}`}>
      <body id="top">
        <RequestSpinner />
        <main id="main-content">{children}</main>
      </body>
    </html>
  );
}
