'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import styles from './laverie.module.css';

interface Laverie {
  id: number;
  nom: string;
  adresse: string;
  code_postal: string;
  ville: string;
  telephone?: string;
  email?: string;
  photo_principale?: string;
  created_at: string;
}

export default function LaveriesPage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState('');
  const [laveries, setLaveries] = useState<Laverie[]>([]);
  const [filteredLaveries, setFilteredLaveries] = useState<Laverie[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const role = localStorage.getItem('userRole');

    if (!isCrmAuthSkipped() && !isLoggedIn) {
      router.push('/login');
    } else {
      setUserRole(role || '');
      loadLaveries();
    }
  }, [router]);

  const loadLaveries = async () => {
    try {
      setSyncNotice(null);
      const apiUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/api/laveries/sync`
          : '/api/laveries/sync';

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;

      const res = await fetch(apiUrl, {
        method: 'POST',
        credentials: 'include',
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });

      const json = await res.json().catch(() => ({}));

      if (res.ok) {
        const list = (json.laveries ?? []) as Laverie[];
        setLaveries(list);
        setFilteredLaveries(list);

        const parts: string[] = [];
        if (json.boardSkipped && json.boardSkippedReason) {
          parts.push(json.boardSkippedReason);
        }
        if (json.boardError) {
          parts.push(`Board : ${json.boardError}`);
          if (json.hint) parts.push(json.hint);
        }
        if (Array.isArray(json.syncWarnings) && json.syncWarnings.length) {
          parts.push(...json.syncWarnings);
        }
        if (typeof json.syncedFromBoard === 'number' && json.syncedFromBoard > 0) {
          parts.push(`${json.syncedFromBoard} laverie(s) importée(s) depuis le board.`);
        }
        setSyncNotice(parts.length ? parts.join(' ') : null);
        return;
      }

      if (res.status === 401) {
        setSyncNotice(
          (json.hint as string) ||
            'Session CRM absente. Déconnecte-toi et reconnecte-toi (cookies Supabase).'
        );
        if (!isCrmAuthSkipped()) {
          router.push('/login');
        }
        return;
      }

      if (res.status === 404) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        setSyncNotice(
          '404 : la route /api/laveries/sync est introuvable sur ce serveur. ' +
            'Souvent : déploiement Vercel pas à jour, ou mauvais dossier racine (Root Directory) sur Vercel. ' +
            'Test : ouvre ' +
            origin +
            '/api/laveries/sync dans le navigateur — tu dois voir un JSON avec ok: true. ' +
            'Ce problème ne vient pas du format des infos saisies sur le board.'
        );
        const { data, error } = await supabase
          .from('laveries')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error) {
          setLaveries(data || []);
          setFilteredLaveries(data || []);
        }
        return;
      }

      const errMsg = json.error != null ? String(json.error) : '';
      const hintMsg = json.hint != null ? String(json.hint) : '';
      const host = json.boardHost != null ? String(json.boardHost) : '';
      const pieces = [errMsg, hintMsg, host && `(URL board : ${host})`].filter(Boolean);
      setSyncNotice(pieces.length ? pieces.join(' — ') : `Erreur sync (${res.status})`);
      console.error('[laveries/sync]', json);

      const { data, error } = await supabase
        .from('laveries')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erreur Supabase:', error);
        alert('Erreur de chargement des laveries');
        return;
      }

      setLaveries(data || []);
      setFilteredLaveries(data || []);
    } catch (error) {
      console.error('Erreur:', error);
      setSyncNotice('Erreur réseau ou serveur lors de la synchronisation.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);

    if (query.trim() === '') {
      setFilteredLaveries(laveries);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const filtered = laveries.filter(laverie =>
      laverie.nom.toLowerCase().includes(lowerQuery) ||
      laverie.ville.toLowerCase().includes(lowerQuery) ||
      laverie.code_postal.includes(lowerQuery) ||
      laverie.adresse.toLowerCase().includes(lowerQuery)
    );

    setFilteredLaveries(filtered);
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Chargement des laveries...</div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.wrapper}>
        {syncNotice && (
          <div className={styles.syncNotice} role="status">
            {syncNotice}
          </div>
        )}

        <div className={styles.header}>
          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Rechercher par ville, code postal, rue ou nom..."
              className={styles.searchInput}
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => handleSearch('')}
                aria-label="Effacer la recherche"
              >
                <X size={18} strokeWidth={2} />
              </button>
            )}
          </div>

          {userRole === 'patron' && (
            <Link href="/laverie/ajouter" className={styles.btnAdd}>
              Ajouter une laverie
            </Link>
          )}
        </div>

        {filteredLaveries.length > 0 ? (
          <div className={styles.grid}>
            {filteredLaveries.map(laverie => (
              <Link 
                key={laverie.id} 
                href={`/laverie/${laverie.id}`}
                className={styles.card}
              >
                <div className={styles.cardImage}>
                  {laverie.photo_principale ? (
                    <Image 
                      src={laverie.photo_principale} 
                      alt={laverie.nom}
                      fill
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <div className={styles.noImage}></div>
                  )}
                </div>

                <div className={styles.cardContent}>
                  <h2 className={styles.cardTitle}>{laverie.nom}</h2>

                  <p className={styles.cardAddress}>
                    {laverie.adresse}, {laverie.code_postal} {laverie.ville}
                  </p>

                  <div className={styles.cardContact}>
                    {laverie.telephone && (
                      <div className={styles.contactItem}>
                        {laverie.telephone}
                      </div>
                    )}
                    {laverie.email && (
                      <div className={styles.contactItem}>
                        {laverie.email}
                      </div>
                    )}
                  </div>

                  <div className={styles.cardButton}>
                    Voir la fiche détaillée
                  </div>

                  <p className={styles.cardDate}>
                    Ajoutée le {new Date(laverie.created_at).toLocaleDateString('fr-FR')}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>Aucune laverie trouvée</h2>
            <p className={styles.emptyText}>
              {searchQuery 
                ? `Aucun résultat pour "${searchQuery}"`
                : 'Ajoutez votre première laverie pour commencer'
              }
            </p>
            {userRole === 'patron' && !searchQuery && (
              <Link href="/laverie/ajouter" className={styles.btnAdd}>
                Ajouter une laverie
              </Link>
            )}
            {searchQuery && (
              <button
                className={styles.btnAdd}
                onClick={() => handleSearch('')}
              >
                Réinitialiser la recherche
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}