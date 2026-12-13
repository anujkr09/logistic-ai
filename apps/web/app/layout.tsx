import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'ZYRAVIQ | Logistics operations', description: 'Secure logistics operations for your delivery team.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
