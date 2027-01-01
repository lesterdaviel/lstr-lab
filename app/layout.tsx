import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Silkscreen } from 'next/font/google';
import Reveals from './ui/Reveals';
import Telemetry from './ui/Telemetry';
import { CONTACT } from './data/contact';
import './globals.css';

// Tipografías de la identidad LSTR LAB, servidas en local (WOFF2, licencia SIL OFL en app/fonts).
const grotesk = localFont({
  src: [
    { path: './fonts/space-grotesk-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/space-grotesk-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/space-grotesk-latin-600-normal.woff2', weight: '600' },
    { path: './fonts/space-grotesk-latin-700-normal.woff2', weight: '700' },
  ],
  variable: '--font-grotesk',
  display: 'swap',
});
const plex = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/ibm-plex-mono-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/ibm-plex-mono-latin-600-normal.woff2', weight: '600' },
  ],
  variable: '--font-plex',
  display: 'swap',
});
// Letra pixel: solo para la identidad propia de LIFE//SIM y las teclas.
const pixel = Silkscreen({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-silkscreen' });

const description =
  `${CONTACT.name}, ${CONTACT.role}. Diseño mundos virtuales, desarrollo videojuegos y exploro nuevas formas de crear con inteligencia artificial. Madrid, España · Fundador de LSTR LAB. Juegos jugables en el navegador: LIFE//SIM y Dota 2 Career Sim.`;
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : 'http://localhost:4321'),
  title: `${CONTACT.name} · ${CONTACT.role}`,
  applicationName: 'LSTR LAB',
  description,
  openGraph: { title: `${CONTACT.name} · ${CONTACT.role}`, siteName: 'LSTR LAB', description, images: ['/img/plaza-noche.png'], type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${grotesk.variable} ${plex.variable} ${pixel.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <Reveals />
        <Telemetry />
      </body>
    </html>
  );
}
import './portfolio.css';
