'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import styles from './prospection.module.css';
import { Plus, MapPin, Phone, Mail, Edit2, Trash2, X, FileText, Building2 } from 'lucide-react';
import AjouterProspect from './AjouterProspect';
import 'leaflet/dist/leaflet.css';


// ✅ Import dynamique gardé identique
const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
);
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
);
const Marker = dynamic(
  () => import('react-leaflet').then((mod) => mod.Marker),
  { ssr: false }
);
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
);

interface Prospect {
  id: number;
  titre: string;
  adresse: string;
  telephone?: string;
  email?: string;
  latitude?: number;
  longitude?: number;
  etat: 'a-prospecter' | 'en-cours-attente' | 'a-recontacter' | 'thierry';
  notes?: string;
  infos_generales?: string;
}

// 🎨 Ta fonction pour les icônes (inchangée)
const createColoredIcon = (L: any, color: string) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: 25px;
      height: 25px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [25, 25],
    iconAnchor: [12, 24]
  });
};

const ETAT_CONFIG = {
  'a-prospecter': { label: 'À prospecter', color: '#10b981' },
  'en-cours-attente': { label: 'En cours / Attente', color: '#f59e0b' },
  'a-recontacter': { label: 'À recontacter', color: '#ef4444' },
  'thierry': { label: 'Thierry', color: '#8b5cf6' }
};

export default function ProspectionPage() {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [editingNotes, setEditingNotes] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [tempNotes, setTempNotes] = useState('');
  const [tempTitre, setTempTitre] = useState('');
  const [tempAdresse, setTempAdresse] = useState('');
  const [tempTelephone, setTempTelephone] = useState('');
  const [tempEmail, setTempEmail] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [icons, setIcons] = useState<any>({});

  useEffect(() => {
    setMounted(true);
    
    if (typeof window !== 'undefined') {
      (async () => {
        const leaflet = await import('leaflet');
        const L: any = leaflet.default ?? leaflet;

        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        });

        setIcons({
          'a-prospecter': createColoredIcon(L, '#10b981'),
          'en-cours-attente': createColoredIcon(L, '#f59e0b'),
          'a-recontacter': createColoredIcon(L, '#ef4444'),
          'thierry': createColoredIcon(L, '#8b5cf6'),
        });
      })();
    }
    
    fetchProspects();
  }, []);

  const fetchProspects = async () => {
    try {
      const { data, error } = await supabase
        .from('prospects')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;
      setProspects(data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des prospects:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEtat = async (id: number, nouvelEtat: Prospect['etat']) => {
    try {
      // ✅ On met d'abord à jour dans Supabase
      const { error } = await supabase
        .from('prospects')
        .update({ etat: nouvelEtat })
        .eq('id', id);

      if (error) throw error;

      // ✅ Ensuite on met à jour l'interface
      setProspects(prev =>
        prev.map(p => (p.id === id ? { ...p, etat: nouvelEtat } : p))
      );

      if (selectedProspect?.id === id) {
        setSelectedProspect({ ...selectedProspect, etat: nouvelEtat });
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour:', error);
      alert("Erreur base de données : vérifie que tu as bien lancé le SQL pour Thierry");
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedProspect) return;
    try {
      const { error } = await supabase
        .from('prospects')
        .update({ notes: tempNotes })
        .eq('id', selectedProspect.id);
      if (error) throw error;
      setProspects(prev =>
        prev.map(p => (p.id === selectedProspect.id ? { ...p, notes: tempNotes } : p))
      );
      setSelectedProspect({ ...selectedProspect, notes: tempNotes });
      setEditingNotes(false);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde des notes:', error);
    }
  };

  const handleSaveInfo = async () => {
    if (!selectedProspect) return;
    try {
      const { error } = await supabase
        .from('prospects')
        .update({ 
          titre: tempTitre,
          adresse: tempAdresse,
          telephone: tempTelephone || null,
          email: tempEmail || null
        })
        .eq('id', selectedProspect.id);
      if (error) throw error;
      
      const updatedProspect = {
        ...selectedProspect,
        titre: tempTitre,
        adresse: tempAdresse,
        telephone: tempTelephone || undefined,
        email: tempEmail || undefined
      };
      
      setProspects(prev =>
        prev.map(p => (p.id === selectedProspect.id ? updatedProspect : p))
      );
      setSelectedProspect(updatedProspect);
      setEditingInfo(false);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde des informations:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Voulez-vous vraiment supprimer ce prospect ?')) return;
    try {
      const { error } = await supabase
        .from('prospects')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setProspects(prev => prev.filter(p => p.id !== id));
      setSelectedProspect(null);
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
    }
  };

  const totalProspects = prospects.length;
  const uniqueVilles = new Set(
    prospects.map(p => p.adresse.split(',').pop()?.trim()).filter(Boolean)
  ).size;

  const filteredProspects = prospects.filter(p =>
    p.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.adresse.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // ✅ CORRECTION ICI : On ne rend rien tant que le client n'est pas prêt
  if (!mounted) return null;

  return (
    <div className={styles.container}>
      <div className={styles.wrapper}>
        <div className={styles.topBar}>
          <div className={styles.statCard}>
            <div className={styles.statContent}>
              <span className={styles.statValue}>{totalProspects}</span>
              <span className={styles.statLabel}>Prospects</span>
            </div>
          </div>
          
          <div className={styles.statCard}>
            <div className={styles.statContent}>
              <span className={styles.statValue}>{uniqueVilles}</span>
              <span className={styles.statLabel}>Villes</span>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.searchContainer}>
              <input
                type="text"
                placeholder="Rechercher..."
                className={styles.searchInput}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className={styles.clearButton}
                  onClick={() => setSearchTerm('')}
                  aria-label="Effacer la recherche"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          <div className={styles.statCard}>
            <button onClick={() => setShowModal(true)} className={styles.addButtonInCard}>
              <Plus size={24} />
              Ajouter
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.loading}>Chargement de la carte...</div>
        ) : (
          <MapContainer
            center={[46.603354, 1.888334]}
            zoom={6}
            className={styles.mapContainer}
            key="map-prospects"
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap'
            />
            
            {icons && Object.keys(icons).length > 0 && filteredProspects.map(prospect => {
              if (!prospect.latitude || !prospect.longitude) return null;
              const icon = icons[prospect.etat];
              if (!icon) return null;
              
              return (
                <Marker
                  key={prospect.id}
                  position={[prospect.latitude, prospect.longitude]}
                  icon={icon}
                  eventHandlers={{
                    click: () => setSelectedProspect(prospect)
                  }}
                >
                  <Popup>
                    <div className={styles.popup}>
                      <strong>{prospect.titre}</strong>
                      <div>{prospect.adresse}</div>
                      {prospect.telephone && <div>{prospect.telephone}</div>}
                      <button
                        onClick={() => setSelectedProspect(prospect)}
                        className={styles.detailButton}
                      >
                        Voir détails
                      </button>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        )}
      </div>

      {showModal && (
        <AjouterProspect
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            fetchProspects();
          }}
        />
      )}

      {selectedProspect && (
        <div className={styles.overlay} onClick={() => setSelectedProspect(null)}>
          <div className={styles.detailPanel} onClick={e => e.stopPropagation()}>
            <button onClick={() => setSelectedProspect(null)} className={styles.closeBtn}>
              <X size={20} />
            </button>

            <h2 className={styles.detailTitle}>{selectedProspect.titre}</h2>

            <div className={styles.infoCard}>
              <div className={styles.notesHeader}>
                <span className={styles.detailSectionTitle}>
                  <Building2 size={16} strokeWidth={2} aria-hidden />
                  Informations
                </span>
                {!editingInfo ? (
                  <button onClick={() => {
                    setEditingInfo(true);
                    setTempTitre(selectedProspect.titre);
                    setTempAdresse(selectedProspect.adresse);
                    setTempTelephone(selectedProspect.telephone || '');
                    setTempEmail(selectedProspect.email || '');
                  }} className={styles.editBtn}>
                    <Edit2 size={16} />
                  </button>
                ) : (
                  <button onClick={handleSaveInfo} className={styles.saveBtn}>
                    Enregistrer
                  </button>
                )}
              </div>

              {editingInfo ? (
                <div className={styles.editForm}>
                  <div className={styles.formField}>
                    <label>Titre</label>
                    <input
                      type="text"
                      value={tempTitre}
                      onChange={(e) => setTempTitre(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div className={styles.formField}>
                    <label>Adresse</label>
                    <input
                      type="text"
                      value={tempAdresse}
                      onChange={(e) => setTempAdresse(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div className={styles.formField}>
                    <label>Téléphone</label>
                    <input
                      type="tel"
                      value={tempTelephone}
                      onChange={(e) => setTempTelephone(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div className={styles.formField}>
                    <label>Email</label>
                    <input
                      type="email"
                      value={tempEmail}
                      onChange={(e) => setTempEmail(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.infoRow}>
                    <MapPin size={18} />
                    <span>{selectedProspect.adresse}</span>
                  </div>
                  {selectedProspect.telephone && (
                    <div className={styles.infoRow}>
                      <Phone size={18} />
                      <span>{selectedProspect.telephone}</span>
                    </div>
                  )}
                  {selectedProspect.email && (
                    <div className={styles.infoRow}>
                      <Mail size={18} />
                      <span>{selectedProspect.email}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className={styles.etatCard}>
              <label>Statut :</label>
              <select
                value={selectedProspect.etat}
                onChange={e => handleUpdateEtat(selectedProspect.id, e.target.value as any)}
                className={styles.select}
              >
                {Object.entries(ETAT_CONFIG).map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            <div className={styles.notesCard}>
              <div className={styles.notesHeader}>
                <span className={styles.detailSectionTitle}>
                  <FileText size={16} strokeWidth={2} aria-hidden />
                  Notes
                </span>
                {!editingNotes ? (
                  <button onClick={() => {
                    setEditingNotes(true);
                    setTempNotes(selectedProspect.notes || '');
                  }} className={styles.editBtn}>
                    <Edit2 size={16} />
                  </button>
                ) : (
                  <button onClick={handleSaveNotes} className={styles.saveBtn}>
                    Enregistrer
                  </button>
                )}
              </div>
              {editingNotes ? (
                <textarea
                  value={tempNotes}
                  onChange={e => setTempNotes(e.target.value)}
                  className={styles.textarea}
                  rows={6}
                  autoFocus
                />
              ) : (
                <div className={styles.notesContent}>
                  {selectedProspect.notes || 'Aucune note'}
                </div>
              )}
            </div>

            <button
              onClick={() => handleDelete(selectedProspect.id)}
              className={styles.deleteBtn}
            >
              <Trash2 size={18} />
              Supprimer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}