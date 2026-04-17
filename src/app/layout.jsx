'use client';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import './globals.css';

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const hideNavbar = pathname === '/login';

  return (
    <html lang="fr">
      <body>
        {!hideNavbar && <Navbar />}
        {children}
      </body>
    </html>
  );
}