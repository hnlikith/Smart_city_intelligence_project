import type { Metadata } from 'next';
import './globals.css';
import AuthWrapper from '@/components/AuthWrapper';

export const metadata: Metadata = {
  title: 'SmartCity Intelligence — Multi-Tenant City Analytics Platform',
  description: 'AI-powered city intelligence platform for traffic prediction, waste optimization, and water anomaly detection across multiple city tenants.',
  keywords: ['smart city', 'IoT', 'traffic prediction', 'waste management', 'water analytics'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthWrapper>
          {children}
        </AuthWrapper>
      </body>
    </html>
  );
}
