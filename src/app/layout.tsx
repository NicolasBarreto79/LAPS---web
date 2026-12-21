import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { ScrollProgressBar } from '@/components/motion/ScrollProgressBar';
import { TelemetryTicker } from '@/components/motion/TelemetryTicker';
import { StoreProvider } from '@/components/providers/StoreProvider';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#05080f',
};

export const metadata: Metadata = {
  title: 'L.A.P.S. — Liga Argentina de Pilotos de Simuladores',
  description:
    'Plataforma oficial de L.A.P.S. para rFactor y Automobilista. Campeonatos individuales, tabla de posiciones, resultados semanales, sanciones, estadísticas históricas e inscripciones por transferencia bancaria.',
  icons: {
    icon: '/images/laps-logo.png',
    apple: '/images/laps-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-AR" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-sans text-txt-primary antialiased selection:bg-[#1d4ed8]/15 selection:text-[#0c2348]">
        <MotionProvider>
          <ScrollProgressBar />
          <StoreProvider>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <div className="carbon-fiber-glossy pt-[72px] sm:pt-[84px]">
                <TelemetryTicker />
              </div>
              <main className="flex-1">{children}</main>
              <Footer />
            </div>
          </StoreProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
