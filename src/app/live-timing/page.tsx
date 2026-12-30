import type { Metadata } from 'next';
import { LiveTimingPageClient } from '@/components/live-timing/LiveTimingPageClient';

export const metadata: Metadata = {
  title: 'Live Timing — L.A.P.S.',
  description: 'Tiempos en vivo, récords de pista y telemetría oficial de L.A.P.S.',
};

export default function LiveTimingPage() {
  return <LiveTimingPageClient />;
}
