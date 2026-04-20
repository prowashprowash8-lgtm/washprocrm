'use client';
import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '@/lib/supabase';
import styles from './carte.module.css';

// Fix de l'icône Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

interface Laverie {
  id: string | number;
  nom: string;
  adresse: string | null;
  code_postal: string | null;
  ville: string | null;
  latitude?: number;
  longitude?: number;
  photo_principale?: string;
}

interface MappedLaverie extends Laverie {
  latitude: number;
  longitude: number;
}

export default function MapComponent() {
  const [laveries, setLaveries] = useState<MappedLaverie[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
    loadLaveries();
  }, []);

  const geocodeAddress = async (laverie: Laverie): Promise<{ latitude: number; longitude: number } | null> => {
    const queries = [
      [laverie.adresse, `${laverie.code_postal ?? ''} ${laverie.ville ?? ''}`.trim(), 'France']
        .filter(Boolean)
        .join(', '),
      [laverie.nom, laverie.ville ?? '', 'France'].filter(Boolean).join(', '),
      [laverie.nom, 'France'].filter(Boolean).join(', '),
    ].filter((q) => q.trim().length > 0);

    for (const query of queries) {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=fr&limit=1`
        );
        if (!response.ok) continue;
        const data = await response.json();
        if (!Array.isArray(data) || data.length === 0) continue;
        const lat = Number.parseFloat(data[0].lat);
        const lon = Number.parseFloat(data[0].lon);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        return { latitude: lat, longitude: lon };
      } catch {
        // Essai suivant
      }
    }
    return null;
  };

  const loadLaveries = async () => {
    try {
      const { data, error } = await supabase
        .from('laveries')
        .select('*');

      if (error) {
        console.error('Erreur Supabase:', error);
        return;
      }

      const withCoords: MappedLaverie[] = [];
      const missingCoords: Laverie[] = [];

      (data as Laverie[]).forEach((l) => {
        const lat = Number(l.latitude);
        const lng = Number(l.longitude);
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
          withCoords.push({
            ...l,
            latitude: lat,
            longitude: lng,
          });
          return;
        }
        missingCoords.push(l);
      });

      // Fallback: géocoder les laveries importées depuis le board qui n'ont pas encore de GPS.
      for (const laverie of missingCoords) {
        const geo = await geocodeAddress(laverie);
        if (!geo) continue;
        withCoords.push({
          ...laverie,
          latitude: geo.latitude,
          longitude: geo.longitude,
        });
      }

      setLaveries(withCoords);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const laverieIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  if (!mounted) return null;

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px', color: 'white' }}>
        <p>Chargement de la carte...</p>
      </div>
    );
  }

  return (
    <>
      <div className={styles.statsBar}>
        <div className={styles.statCard}>
          <p className={styles.statNumber}>{laveries.length}</p>
          <p className={styles.statLabel}>Laveries sur la carte</p>
        </div>
        <div className={styles.statCard}>
          <p className={styles.statNumber}>
            {new Set(laveries.map((l) => String(l.code_postal ?? '').slice(0, 2)).filter(Boolean)).size}
          </p>
          <p className={styles.statLabel}>Départements couverts</p>
        </div>
        <div className={styles.statCard}>
          <p className={styles.statNumber}>
            {new Set(laveries.map((l) => String(l.ville ?? '').trim()).filter(Boolean)).size}
          </p>
          <p className={styles.statLabel}>Villes</p>
        </div>
      </div>

      <div className={styles.mapContainer}>
        <MapContainer
          center={[46.603354, 1.888334]} // Centre de la France
          zoom={6}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {laveries.map(laverie => {
            return (
              <Marker
                key={laverie.id}
                position={[laverie.latitude, laverie.longitude]}
                icon={laverieIcon}
              >
                <Popup>
                  <div className={styles.popup}>
                    {laverie.photo_principale && (
                      <img 
                        src={laverie.photo_principale} 
                        alt={laverie.nom}
                        className={styles.popupImage}
                      />
                    )}
                    <h3 className={styles.popupTitle}>{laverie.nom}</h3>
                    <p className={styles.popupAddress}>
                      {laverie.adresse || 'Adresse à compléter'}<br />
                      {String(laverie.code_postal ?? '').trim()} {String(laverie.ville ?? '').trim()}
                    </p>
                    <a 
                      href={`/laverie/${laverie.id}`}
                      className={styles.popupButton}
                    >
                      Voir la fiche
                    </a>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      <div className={styles.legend}>
        <p className={styles.legendTitle}>Légende</p>
        <div className={styles.legendItem}>
          <img 
            src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png"
            alt="Marqueur laverie"
            style={{ width: '15px', height: '24px', marginRight: '8px' }}
          />
          <span>Laverie enregistrée avec coordonnées GPS</span>
        </div>
      </div>
    </>
  );
}
