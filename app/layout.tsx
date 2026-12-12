import { Analytics } from "@vercel/analytics/next"
import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Khalid Study — Plan Smarter. Learn Better.',
  description:
    'A smarter learning workspace for secondary-school and university students.',
  applicationName: 'Khalid Study',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Khalid Study',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#7857e8',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
