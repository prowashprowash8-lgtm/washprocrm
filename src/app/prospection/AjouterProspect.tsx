'use client';

import { useState } from 'react';
import { X, MapPin, Phone, Mail, Building2, Flag, FileText, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './AjouterProspect.module.css';

interface AjouterProspectProps {
  onClose: () => void;
  onSuccess: () => void;
}

// Trouve cette partie en haut de ton fichier AjouterProspect.tsx
const ETATS = [
  { value: 'a-prospecter', label: 'À prospecter' },
  { value: 'en-cours-attente', label: 'En cours / Attente' },
  { value: 'a-recontacter', label: 'À recontacter' },
  { value: 'thierry', label: 'Thierry' } // <-- On ajoute la valeur technique et le nom affiché
] as const;

export default function AjouterProspect({ onClose, onSuccess }: AjouterProspectProps) {
  const [formData, setFormData] = useState({
    titre: '',
    adresse: '',
    telephone: '',
    email: '',
    etat: 'a-prospecter' as typeof ETATS[number]['value'],
    notes: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [geocoding, setGeocoding] = useState(false);

  // 🌍 FONCTION DE GÉOCODAGE (Conversion Adresse → GPS)
  const geocodeAddress = async (address: string): Promise<{ lat: number; lon: number } | null> => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&countrycodes=fr&limit=1`,
        {
          headers: {
            'User-Agent': 'ProspectionApp/1.0'
          }
        }
      );
      const data = await response.json();

      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lon: parseFloat(data[0].lon)
        };
      }
      return null;
    } catch (err) {
      console.error('Erreur géocodage:', err);
      return null;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setGeocoding(true);

    try {
      // ✅ VALIDATION (Téléphone non obligatoire)
      if (!formData.titre.trim()) {
        throw new Error('Le titre est obligatoire');
      }
      if (!formData.adresse.trim()) {
        throw new Error('L\'adresse est obligatoire');
      }

      // 🌍 GÉOCODAGE DE L'ADRESSE
      const coords = await geocodeAddress(formData.adresse);

      if (!coords) {
        setGeocoding(false);
        throw new Error(
          'Impossible de localiser cette adresse. Vérifiez qu\'elle est correcte (ex. : 10 Rue de Rivoli, 75001 Paris).'
        );
      }

      setGeocoding(false);

      // 💾 INSERTION DANS SUPABASE
      const { data, error: insertError } = await supabase
        .from('prospects')
        .insert([
          {
            titre: formData.titre.trim(),
            adresse: formData.adresse.trim(),
            telephone: formData.telephone.trim() || null,
            email: formData.email.trim() || null,
            latitude: coords.lat,
            longitude: coords.lon,
            etat: formData.etat,
            notes: formData.notes.trim() || null
          }
        ])
        .select();

      if (insertError) throw insertError;

      // ✅ SUCCÈS
      onSuccess();
    } catch (err: any) {
      console.error('Erreur:', err);
      setError(err.message || 'Une erreur est survenue');
      setGeocoding(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        {/* EN-TÊTE */}
        <div className={styles.header}>
          <h2 className={styles.title}>
            <Building2 size={24} />
            Ajouter un prospect
          </h2>
          <button onClick={onClose} className={styles.closeBtn} disabled={loading}>
            <X size={20} />
          </button>
        </div>

        {/* FORMULAIRE */}
        <form onSubmit={handleSubmit} className={styles.form}>
          {/* TITRE */}
          <div className={styles.field}>
            <label className={styles.label}>
              <Building2 size={18} />
              Titre / Nom du prospect *
            </label>
            <input
              type="text"
              name="titre"
              value={formData.titre}
              onChange={handleChange}
              placeholder="Ex: Résidence Les Jardins"
              className={styles.input}
              disabled={loading}
              required
            />
          </div>

          {/* ADRESSE */}
          <div className={styles.field}>
            <label className={styles.label}>
              <MapPin size={18} />
              Adresse complète *
            </label>
            <input
              type="text"
              name="adresse"
              value={formData.adresse}
              onChange={handleChange}
              placeholder="Ex: 10 Rue de Rivoli, 75001 Paris"
              className={styles.input}
              disabled={loading}
              required
            />
            <span className={styles.hint}>
              Indiquez une adresse précise pour la localisation GPS.
            </span>
          </div>

          {/* TÉLÉPHONE (OPTIONNEL) */}
          <div className={styles.field}>
            <label className={styles.label}>
              <Phone size={18} />
              Téléphone (optionnel)
            </label>
            <input
              type="tel"
              name="telephone"
              value={formData.telephone}
              onChange={handleChange}
              placeholder="Ex: 01 23 45 67 89"
              className={styles.input}
              disabled={loading}
            />
          </div>

          {/* EMAIL */}
          <div className={styles.field}>
            <label className={styles.label}>
              <Mail size={18} />
              Email (optionnel)
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Ex: contact@residence.fr"
              className={styles.input}
              disabled={loading}
            />
          </div>

          {/* ÉTAT */}
          <div className={styles.field}>
            <label className={styles.label}>
              <Flag size={18} />
              Statut
            </label>
            <select
              name="etat"
              value={formData.etat}
              onChange={handleChange}
              className={styles.select}
              disabled={loading}
            >
              {ETATS.map(etat => (
                <option key={etat.value} value={etat.value}>
                  {etat.label}
                </option>
              ))}
            </select>
          </div>

          {/* NOTES */}
          <div className={styles.field}>
            <label className={styles.label}>
              <FileText size={18} />
              Notes / Informations optionnelles
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Ajoutez des informations supplémentaires..."
              className={styles.textarea}
              rows={4}
              disabled={loading}
            />
          </div>

          {/* MESSAGE D'ERREUR */}
          {error && (
            <div className={styles.error}>
              {error}
            </div>
          )}

          {/* MESSAGE GÉOCODAGE */}
          {geocoding && (
            <div className={styles.geocoding}>
              <Loader2 size={16} className={styles.geocodingSpinner} aria-hidden />
              Localisation de l&apos;adresse en cours…
            </div>
          )}

          {/* BOUTONS */}
          <div className={styles.actions}>
            <button
              type="button"
              onClick={onClose}
              className={styles.cancelBtn}
              disabled={loading}
            >
              Annuler
            </button>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className={styles.spinner} />
                  {geocoding ? 'Localisation...' : 'Ajout...'}
                </>
              ) : (
                <>
                  <Building2 size={18} />
                  Ajouter le prospect
                </>
              )}
            </button>
          </div>
        </form>

        {/* FOOTER */}
        <div className={styles.footer}>
          Les champs marqués d'un * sont obligatoires
        </div>
      </div>
    </div>
  );
}
