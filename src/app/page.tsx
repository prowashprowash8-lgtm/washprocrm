'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import styles from './page.module.css';

const MapComponent = dynamic(() => import('../components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className={styles.mapLoading}>
      <p className={styles.loadingText}>Chargement de la carte...</p>
    </div>
  ),
});

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    if (isCrmAuthSkipped()) return;
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (!isLoggedIn) {
      router.push('/login');
    }
  }, [router]);

  return (
    <div className={styles.container}>
      <div className={styles.wrapper}>
        <section className={styles.mapSection} aria-label="Carte des laveries">
          <div className={styles.mapFrame}>
            <MapComponent />
          </div>
        </section>
      </div>
    </div>
  );
}
