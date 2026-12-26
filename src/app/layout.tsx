import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter, Rajdhani } from 'next/font/google';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { ScrollProgressBar } from '@/components/motion/ScrollProgressBar';
import { StoreProvider } from '@/components/providers/StoreProvider';
import { MainContentWrapper } from '@/components/layout/MainContentWrapper';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['800'],
  style: ['italic'],
  variable: '--font-barlow-condensed',
  display: 'swap',
});

const rajdhani = Rajdhani({
  subsets: ['latin'],
  weight: ['600'],
  variable: '--font-rajdhani',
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
    <html
      lang="es-AR"
      className={`${inter.variable} ${barlowCondensed.variable} ${rajdhani.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-txt-primary antialiased selection:bg-[#438FCB]/30 selection:text-white">
        <MotionProvider>
          <ScrollProgressBar />
          <StoreProvider>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <MainContentWrapper>{children}</MainContentWrapper>
              <Footer />
            </div>
          </StoreProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
