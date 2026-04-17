'use client';
import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './page.module.css';

interface FormData {
  nom: string;
  adresse: string;
  codePostal: string;
  ville: string;
  telephone: string;
  email: string;
  latitude: string;
  longitude: string;
}

export default function AjouterLaverie() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    nom: '',
    adresse: '',
    codePostal: '',
    ville: '',
    telephone: '',
    email: '',
    latitude: '',
    longitude: ''
  });

  const [photoPrincipale, setPhotoPrincipale] = useState<File | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [previewPrincipale, setPreviewPrincipale] = useState('');
  const [previewPhotos, setPreviewPhotos] = useState<string[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleGeocode = async () => {
    if (!formData.adresse || !formData.codePostal || !formData.ville) {
      return;
    }

    setGeoLoading(true);
    setGeoError(false);
    try {
      const query = `${formData.adresse}, ${formData.codePostal} ${formData.ville}, France`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;

      const response = await fetch(url);
      const data = await response.json();

      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        setFormData({
          ...formData,
          latitude: lat,
          longitude: lon
        });
        setGeoError(false);
      } else {
        setGeoError(true);
      }
    } catch (error) {
      setGeoError(true);
    } finally {
      setGeoLoading(false);
    }
  };

  const handlePhotoPrincipale = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoPrincipale(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewPrincipale(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setPhotos(files);

    const previews: string[] = [];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        previews.push(reader.result as string);
        if (previews.length === files.length) {
          setPreviewPhotos(previews);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const uploadPhoto = async (file: File, laverieId: number, isPrincipal: boolean = false) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${laverieId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('laveries-photos')
      .upload(fileName, file);

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from('laveries-photos')
      .getPublicUrl(fileName);

    return data.publicUrl;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.nom || !formData.adresse || !formData.codePostal || !formData.ville) {
        alert('Veuillez remplir tous les champs obligatoires');
        setLoading(false);
        return;
      }

      const { data: laverieData, error: laverieError } = await supabase
        .from('laveries')
        .insert([
          {
            nom: formData.nom,
            adresse: formData.adresse,
            code_postal: formData.codePostal,
            ville: formData.ville,
            telephone: formData.telephone || null,
            email: formData.email || null,
            latitude: formData.latitude ? parseFloat(formData.latitude) : null,
            longitude: formData.longitude ? parseFloat(formData.longitude) : null
          }
        ])
        .select()
        .single();

      if (laverieError) {
        throw laverieError;
      }

      const laverieId = laverieData.id;

      if (photoPrincipale) {
        const urlPhotoPrincipale = await uploadPhoto(photoPrincipale, laverieId, true);

        const { error: updateError } = await supabase
          .from('laveries')
          .update({ photo_principale: urlPhotoPrincipale })
          .eq('id', laverieId);
      }

      if (photos.length > 0) {
        for (const photo of photos) {
          const url = await uploadPhoto(photo, laverieId);

          await supabase
            .from('photos_laverie')
            .insert({
              laverie_id: laverieId,
              url: url,
              est_principale: false
            });
        }
      }

      router.push(`/laverie/${laverieId}`);

    } catch (error: any) {
      alert(`Erreur : ${error.message || 'Une erreur est survenue'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.header}>
          <button
            className={styles.btnBack}
            onClick={() => router.push('/laverie')}
          >
            Retour
          </button>
          <h1 className={styles.title}>Ajouter une nouvelle laverie</h1>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              <span className={styles.cardIcon}>
                <Plus size={22} strokeWidth={2} />
              </span>
              Nouvelle laverie
            </h2>
          </div>

          <div className={styles.cardContent}>
            <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Informations générales</h2>

              <div className={styles.inputGroup}>
                <label className={styles.label}>
                  Nom de la laverie <span className={styles.required}>*</span>
                </label>
                <input
                  type="text"
                  name="nom"
                  value={formData.nom}
                  onChange={handleChange}
                  className={styles.input}
                  placeholder="Laverie Centrale"
                  required
                  disabled={loading}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>
                  Adresse complète <span className={styles.required}>*</span>
                </label>
                <input
                  type="text"
                  name="adresse"
                  value={formData.adresse}
                  onChange={handleChange}
                  className={styles.input}
                  placeholder="15 Rue de la République"
                  required
                  disabled={loading}
                />
              </div>

              <div className={styles.row}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>
                    Code postal <span className={styles.required}>*</span>
                  </label>
                  <input
                    type="text"
                    name="codePostal"
                    value={formData.codePostal}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="75001"
                    required
                    disabled={loading}
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.label}>
                    Ville <span className={styles.required}>*</span>
                  </label>
                  <input
                    type="text"
                    name="ville"
                    value={formData.ville}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="Paris"
                    required
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Contact</h2>

              <div className={styles.row}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Téléphone</label>
                  <input
                    type="tel"
                    name="telephone"
                    value={formData.telephone}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="0123456789"
                    disabled={loading}
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.label}>Email</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="contact@laverie.fr"
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Localisation</h2>

              <div className={styles.geoButton}>
                <button
                  type="button"
                  onClick={handleGeocode}
                  className={styles.btnGeocode}
                  disabled={loading || geoLoading}
                >
                  {geoLoading ? 'Recherche en cours...' : 'Trouver automatiquement les coordonnées'}
                </button>
              </div>

              {geoError && (
                <div className={styles.geoError}>
                  Introuvable, veuillez saisir les coordonnées manuellement !
                </div>
              )}

              <div className={styles.row}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Latitude</label>
                  <input
                    type="text"
                    name="latitude"
                    value={formData.latitude}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="48.8566"
                    disabled={loading}
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.label}>Longitude</label>
                  <input
                    type="text"
                    name="longitude"
                    value={formData.longitude}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="2.3522"
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Photos</h2>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Photo principale</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoPrincipale}
                  className={styles.input}
                  disabled={loading}
                />
                {previewPrincipale && (
                  <div className={styles.preview}>
                    <Image 
                      src={previewPrincipale} 
                      alt="Preview" 
                      width={200} 
                      height={150}
                      style={{ objectFit: 'cover', borderRadius: '8px' }}
                    />
                  </div>
                )}
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Photos secondaires (plusieurs possibles)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotos}
                  className={styles.input}
                  disabled={loading}
                />
                {previewPhotos.length > 0 && (
                  <div className={styles.previewGrid}>
                    {previewPhotos.map((preview, index) => (
                      <Image 
                        key={index} 
                        src={preview} 
                        alt={`Preview ${index}`} 
                        width={150} 
                        height={100}
                        style={{ objectFit: 'cover', borderRadius: '8px' }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.actions}>
              <Link href="/laverie" className={styles.btnCancel}>
                Annuler
              </Link>
              <button type="submit" className={styles.btnSubmit} disabled={loading}>
                {loading ? 'Ajout en cours...' : 'Ajouter la laverie'}
              </button>
            </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}