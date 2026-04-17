'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  LayoutDashboard,
  MapPin,
  Wrench,
  Calendar,
  Truck,
  Package,
  Target,
  Users,
  LogOut,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './Navbar.module.css';

const iconProps = { size: 17, strokeWidth: 1.85 };

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [userRole, setUserRole] = useState('');
  const [userName, setUserName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const role = localStorage.getItem('userRole');
    const name = localStorage.getItem('userName') || 'Utilisateur';
    setUserRole(role || '');
    setUserName(name);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userId');
    closeMenu();
    router.refresh();
    router.push('/login');
  };

  const isActive = (path: string) => pathname === path;
  const closeMenu = () => setMenuOpen(false);

  const userInitial =
    userName.trim().charAt(0).toUpperCase() || 'U';

  return (
    <nav className={styles.navbar} aria-label="Navigation principale">
      <div className={styles.inner}>
        <div className={styles.start}>
          <Link href="/" className={styles.brand} onClick={closeMenu}>
            <Image
              src="/logo-washpro.png"
              alt="Wash Pro"
              width={200}
              height={56}
              className={styles.brandLogo}
              priority
            />
          </Link>

          <button
            type="button"
            className={styles.burger}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            aria-controls="main-nav-menu"
          >
            <span className={menuOpen ? styles.burgerOpen : ''} />
            <span className={menuOpen ? styles.burgerOpen : ''} />
            <span className={menuOpen ? styles.burgerOpen : ''} />
          </button>
        </div>

        {menuOpen && (
          <button
            type="button"
            className={styles.backdrop}
            aria-label="Fermer le menu"
            tabIndex={-1}
            onClick={closeMenu}
          />
        )}

        <div
          className={`${styles.menu} ${menuOpen ? styles.menuOpen : ''}`}
          id="main-nav-menu"
        >
          <div className={styles.navLinks}>
            <Link
              href="/"
              className={`${styles.menuItem} ${isActive('/') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <LayoutDashboard {...iconProps} className={styles.menuIcon} />
              <span>Accueil</span>
            </Link>

            <Link
              href="/laverie"
              className={`${styles.menuItem} ${pathname?.startsWith('/laverie') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <MapPin {...iconProps} className={styles.menuIcon} />
              <span>Laveries</span>
            </Link>

            <Link
              href="/intervention"
              className={`${styles.menuItem} ${pathname?.startsWith('/intervention') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <Wrench {...iconProps} className={styles.menuIcon} />
              <span>Interventions</span>
            </Link>

            <Link
              href="/planning"
              className={`${styles.menuItem} ${isActive('/planning') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <Calendar {...iconProps} className={styles.menuIcon} />
              <span>Planning</span>
            </Link>

            <Link
              href="/tournee"
              className={`${styles.menuItem} ${isActive('/tournee') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <Truck {...iconProps} className={styles.menuIcon} />
              <span>Tournée</span>
            </Link>

            <Link
              href="/commande"
              className={`${styles.menuItem} ${pathname === '/commande' || pathname?.startsWith('/commande/') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <Package {...iconProps} className={styles.menuIcon} />
              <span>Commande</span>
            </Link>

            <Link
              href="/prospection"
              className={`${styles.menuItem} ${isActive('/prospection') ? styles.active : ''}`}
              onClick={closeMenu}
            >
              <Target {...iconProps} className={styles.menuIcon} />
              <span>Prospection</span>
            </Link>

            {userRole === 'patron' && (
              <Link
                href="/comptes"
                className={`${styles.menuItem} ${isActive('/comptes') ? styles.active : ''}`}
                onClick={closeMenu}
              >
                <Users {...iconProps} className={styles.menuIcon} />
                <span>Utilisateurs</span>
              </Link>
            )}
          </div>

          <div className={styles.userMenu}>
            <div className={styles.userBlock}>
              <span className={styles.userAvatar} aria-hidden>
                {userInitial}
              </span>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{userName}</span>
                {userRole && (
                  <span className={styles.userRole}>
                    {userRole === 'patron' ? 'Patron' : 'Employé'}
                  </span>
                )}
              </div>
            </div>
            <button type="button" onClick={handleLogout} className={styles.btnLogout}>
              <LogOut size={16} strokeWidth={1.85} aria-hidden />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
