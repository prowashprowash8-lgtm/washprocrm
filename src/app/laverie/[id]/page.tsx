'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ClipboardList, Inbox, Images, ImageOff, Eye, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import styles from './page.module.css';

interface Laverie {
  id: number;
  nom: string;
  adresse: string;
  ville: string;
  code_postal: string;
  infos_supplementaires: string | null;
  telephone: string | null;
  email: string | null;
  latitude: number | null;
  longitude: number | null;
  photo_principale: string | null;
  created_at: string;
}

interface PhotoSecondaire {
  id: string;
  url: string;
  created_at: string | null;
}

interface Historique {
  id: number;
  laverie_id: string;
  technicien_nom: string;
  date_intervention: string;
  motif: string;
  description: string;
  pieces_changees: string | null;
  compte_rendu: string;
  photos: string[] | null;
  created_at: string;
}

export default function LaveriePage() {
  const router = useRouter();
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : params.id?.[0] ?? null;
  const [laverie, setLaverie] = useState<Laverie | null>(null);
  const [laverieLoading, setLaverieLoading] = useState(true);
  const [historique, setHistorique] = useState<Historique[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingHistorique, setLoadingHistorique] = useState(false);
  const [photosSecondaires, setPhotosSecondaires] = useState<PhotoSecondaire[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [showAllHistorique, setShowAllHistorique] = useState(false);
  const [userRole, setUserRole] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [editData, setEditData] = useState<Laverie | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPhotoEditMode, setIsPhotoEditMode] = useState(false);
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const role = localStorage.getItem('userRole');

    if (!isCrmAuthSkipped() && !isLoggedIn) {
      router.push('/login');
    } else {
      setUserRole(role || '');
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (id) {
      loadLaverie();
      loadHistorique();
      loadPhotosSecondaires();
    }
  }, [id]);

  const loadLaverie = async () => {
    if (!id) return;
    setLaverieLoading(true);
    try {
      const { data, error } = await supabase
        .from('laveries')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        alert('Laverie introuvable');
        router.push('/laverie');
        return;
      }
      setLaverie(data);
    } catch (error) {
      router.push('/laverie');
    } finally {
      setLaverieLoading(false);
    }
  };

  const loadHistorique = async () => {
    setLoadingHistorique(true);
    try {
      const { data, error } = await supabase
        .from('historique')
        .select('*')
        .eq('laverie_id', id)
        .order('date_intervention', { ascending: false });
      setHistorique(data || []);
    } catch (error) {
      setHistorique([]);
    } finally {
      setLoadingHistorique(false);
    }
  };

  const loadPhotosSecondaires = async () => {
    try {
      setLoadingPhotos(true);
      const { data, error } = await supabase
        .storage
        .from('laveries-photos')
        .list(id ?? undefined);

      if (error) {
        return;
      }

      const photoUrls = await Promise.all(
        data.map(async (file) => ({
          id: file.name,
          url: supabase.storage.from('laveries-photos').getPublicUrl(`${id}/${file.name}`).data.publicUrl,
          created_at: file.updated_at
        }))
      );

      setPhotosSecondaires(photoUrls);
    } catch (error) {
    } finally {
      setLoadingPhotos(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const uploadPromises = Array.from(files).map(async (file) => {
      const fileExt = file.name.split('.').pop();
      const fileName = `${id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error } = await supabase.storage
        .from('laveries-photos')
        .upload(fileName, file);

      if (error) throw error;
    });

    try {
      await Promise.all(uploadPromises);
      loadPhotosSecondaires();
    } catch (error) {
      alert('Erreur lors de l\'upload');
    } finally {
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async (photoName: string) => {
    if (!confirm('Supprimer cette photo ?')) return;

    try {
      const { error } = await supabase.storage
        .from('laveries-photos')
        .remove([`${id}/${photoName}`]);

      if (error) throw error;

      loadPhotosSecondaires();
    } catch (error) {
      alert('Erreur lors de la suppression');
    }
  };

  const handleEdit = () => {
    if (laverie) {
      setEditData({ ...laverie });
      setIsEditMode(true);
    }
  };

  const handleEditPhotoClick = () => {
    if (laverie) {
      setEditPhotoPreview(laverie.photo_principale || '');
      setEditPhotoFile(null);
      setIsPhotoEditMode(true);
    }
  };

  const handleEditPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSavePhoto = async () => {
    if (!editPhotoFile) {
      alert('Veuillez sélectionner une photo');
      return;
    }

    setIsSaving(true);
    try {
      // Supprimer l'ancienne photo si elle existe
      if (laverie?.photo_principale) {
        const urlParts = laverie.photo_principale.split('/laveries-photos/');
        if (urlParts.length > 1) {
          const oldFilePath = urlParts[1].split('?')[0];
          await supabase.storage.from('laveries-photos').remove([oldFilePath]);
        }
      }

      // Upload la nouvelle photo
      const fileExt = editPhotoFile.name.split('.').pop();
      const fileName = `${id}/principale-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('laveries-photos')
        .upload(fileName, editPhotoFile);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('laveries-photos')
        .getPublicUrl(fileName);

      const photoUrl = data.publicUrl;

      const { error } = await supabase
        .from('laveries')
        .update({
          photo_principale: photoUrl
        })
        .eq('id', id);

      if (error) throw error;

      if (laverie?.id) {
  setLaverie({ ...laverie, photo_principale: photoUrl, id: laverie.id });
}
      setIsPhotoEditMode(false);
      setEditPhotoFile(null);
      setEditPhotoPreview('');
    } catch (error) {
      alert('Erreur lors de la sauvegarde');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelPhotoEdit = () => {
    setIsPhotoEditMode(false);
    setEditPhotoFile(null);
    setEditPhotoPreview('');
  };

  const handleEditChange = (field: keyof Laverie, value: any) => {
    if (editData) {
      setEditData({ ...editData, [field]: value });
    }
  };

  const handleSaveEdit = async () => {
    if (!editData || !editData.nom || !editData.adresse || !editData.code_postal || !editData.ville) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('laveries')
        .update({
          nom: editData.nom,
          adresse: editData.adresse,
          code_postal: editData.code_postal,
          ville: editData.ville,
          infos_supplementaires: editData.infos_supplementaires || null,
          telephone: editData.telephone || null,
          email: editData.email || null,
          latitude: editData.latitude || null,
          longitude: editData.longitude || null
        })
        .eq('id', id);

      if (error) throw error;

      setLaverie(editData);
      setIsEditMode(false);
    } catch (error) {
      alert('Erreur lors de la sauvegarde');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setEditData(null);
  };

  const handleDelete = async () => {
    if (!confirm(`Supprimer définitivement "${laverie?.nom}" ?\n\nCette action est irréversible`)) return;

    try {
      const { data: files } = await supabase.storage
        .from('laveries-photos')
        .list(id ?? undefined);

      if (files && files.length > 0) {
        const filesToDelete = files.map(file => `${id}/${file.name}`);
        await supabase.storage.from('laveries-photos').remove(filesToDelete);
      }

      await supabase
        .from('historique')
        .delete()
        .eq('laverie_id', id);

      const { error } = await supabase
        .from('laveries')
        .delete()
        .eq('id', id);

      if (error) throw error;

      router.push('/laverie');
    } catch (error) {
      alert('Erreur lors de la suppression');
    }
  };

  const openGallery = (index: number) => {
    setCurrentPhotoIndex(index);
    setShowGallery(true);
  };

  const nextPhoto = () => {
    if (currentPhotoIndex < photosSecondaires.length - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    }
  };

  const prevPhoto = () => {
    if (currentPhotoIndex > 0) {
      setCurrentPhotoIndex(currentPhotoIndex - 1);
    }
  };

  const displayedHistorique = showAllHistorique ? historique : historique.slice(0, 3);
  const hasMoreHistorique = historique.length > 3;

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Chargement...</p>
        </div>
      </div>
    );
  }

  if (!id) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <h2>URL invalide</h2>
          <button
            className={styles.btnBack}
            onClick={() => router.push('/laverie')}
            style={{ marginTop: '1rem' }}
          >
            Retour à la liste
          </button>
        </div>
      </div>
    );
  }

  if (laverieLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Chargement de la fiche...</p>
        </div>
      </div>
    );
  }

  if (!laverie) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <h2>Laverie introuvable</h2>
          <button
            className={styles.btnBack}
            onClick={() => router.push('/laverie')}
            style={{ marginTop: '1rem' }}
          >
            Retour à la liste
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.header}>
          <button className={styles.btnBack} onClick={() => router.push('/laverie')}>
            Retour
          </button>

          <div className={styles.headerCenter}>
            <h1 className={styles.laverieTitle}>{laverie.nom}</h1>
            <div className={styles.statusBadges}>
              <span className={styles.statusBadge}>
                {laverie.ville}
              </span>
              <span className={styles.statusBadge}>
                Ajoutée le {new Date(laverie.created_at).toLocaleDateString('fr-FR')}
              </span>
            </div>
          </div>

          {userRole === 'patron' && (
            <div className={styles.headerActions}>
              <button className={styles.btnEdit} onClick={handleEdit}>
                Modifier
              </button>
              <button className={styles.btnDelete} onClick={handleDelete}>
                Supprimer
              </button>
            </div>
          )}
        </div>

        <div className={styles.mainGrid}>
          <div className={styles.leftColumn}>
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>
                  <span className={styles.cardIcon}>
                    <ClipboardList size={22} strokeWidth={2} />
                  </span>
                  Historique des interventions
                </h2>
              </div>

              <div className={styles.cardContent}>
                {loadingHistorique ? (
                  <div className={styles.loadingState}>
                    <div className={styles.spinner}></div>
                    <p>Chargement...</p>
                  </div>
                ) : historique.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      <Inbox size={48} strokeWidth={1.5} />
                    </div>
                    <p className={styles.emptyText}>Aucune intervention clôturée</p>
                    <p className={styles.emptySubtext}>Les interventions terminées apparaîtront ici</p>
                  </div>
                ) : (
                  <>
                    <div className={styles.historiqueList}>
                      {displayedHistorique.map((item) => (
                        <div key={item.id} className={styles.historiqueCard}>
                          <div className={styles.historiqueTop}>
                            <div className={styles.historiqueDate}>
                              {new Date(item.date_intervention).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric'
                              })}
                            </div>
                            <div className={styles.historiqueTech}>
                              {item.technicien_nom}
                            </div>
                          </div>

                          <div className={styles.historiqueMotif}>
                            {item.motif}
                          </div>

                          <div className={styles.historiqueSection}>
                            <strong>Description</strong>
                            <p>{item.description}</p>
                          </div>

                          {item.pieces_changees && (
                            <div className={styles.historiqueSection}>
                              <strong>Commande de pièces</strong>
                              <p>{item.pieces_changees}</p>
                            </div>
                          )}

                          <div className={styles.historiqueSection}>
                            <strong>Compte-rendu</strong>
                            <p>{item.compte_rendu}</p>
                          </div>

                          {item.photos && item.photos.length > 0 && (
                            <div className={styles.historiquePhotos}>
                              <strong>Photos de l'intervention</strong>
                              <div className={styles.historiquePhotosGrid}>
                                {item.photos.map((photo, idx) => (
                                  <img
                                    key={idx}
                                    src={photo}
                                    alt={`Photo intervention ${idx + 1}`}
                                    className={styles.historiquePhoto}
                                    onClick={() => window.open(photo, '_blank')}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {hasMoreHistorique && (
                      <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                        <button
                          onClick={() => setShowAllHistorique(!showAllHistorique)}
                          style={{
                            padding: '10px 20px',
                            background: '#667eea',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: '600',
                            transition: 'background 0.2s'
                          }}
                          onMouseOver={(e) => e.currentTarget.style.background = '#5568d3'}
                          onMouseOut={(e) => e.currentTarget.style.background = '#667eea'}
                        >
                          {showAllHistorique 
                            ? '▲ Réduire' 
                            : `▼ Voir toutes les interventions (${historique.length})`
                          }
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className={styles.rightColumn}>
            {laverie.photo_principale && (
              <div className={styles.card}>
                <div className={styles.photoPrincipale}>
                  <img
                    src={laverie.photo_principale}
                    alt={laverie.nom}
                    onClick={() => userRole === 'patron' ? handleEditPhotoClick() : window.open(laverie.photo_principale!, '_blank')}
                    style={{ cursor: userRole === 'patron' ? 'pointer' : 'default' }}
                  />
                </div>
              </div>
            )}

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>
                  <span className={styles.cardIcon}>ℹ️</span>
                  Informations
                </h2>
              </div>

              <div className={styles.cardContent}>
                <div className={styles.infoGrid}>
                  <div className={styles.infoItem}>
                    <div className={styles.infoLabel}>Adresse</div>
                    <div className={styles.infoValue}>{laverie.adresse}</div>
                  </div>

                  <div className={styles.infoItem}>
                    <div className={styles.infoLabel}>Code postal</div>
                    <div className={styles.infoValue}>{laverie.code_postal}</div>
                  </div>

                  <div className={styles.infoItem}>
                    <div className={styles.infoLabel}>Ville</div>
                    <div className={styles.infoValue}>{laverie.ville}</div>
                  </div>

                  {laverie.infos_supplementaires && (
                    <div className={`${styles.infoItem} ${styles.infoItemFull}`}>
                      <div className={styles.infoLabel}>Infos supplémentaires</div>
                      <div className={`${styles.infoValue} ${styles.infoMultiline}`}>
                        {laverie.infos_supplementaires}
                      </div>
                    </div>
                  )}

                  {laverie.telephone && (
                    <div className={styles.infoItem}>
                      <div className={styles.infoLabel}>Téléphone</div>
                      <div className={styles.infoValue}>
                        <a href={`tel:${laverie.telephone}`} className={styles.contactLink}>
                          {laverie.telephone}
                        </a>
                      </div>
                    </div>
                  )}

                  {laverie.email && (
                    <div className={styles.infoItem}>
                      <div className={styles.infoLabel}>Email</div>
                      <div className={styles.infoValue}>
                        <a href={`mailto:${laverie.email}`} className={styles.contactLink}>
                          {laverie.email}
                        </a>
                      </div>
                    </div>
                  )}

                  {(laverie.latitude && laverie.longitude) && (
                    <div className={styles.infoItem}>
                      <div className={styles.infoLabel}>Coordonnées GPS</div>
                      <div className={styles.infoValue}>
                        <a
                          href={`https://www.google.com/maps?q=${laverie.latitude},${laverie.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.contactLink}
                        >
                          {laverie.latitude}, {laverie.longitude}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isEditMode && editData && (
              <div className={styles.editModal} onClick={handleCancelEdit}>
                <div className={styles.editModalContent} onClick={(e) => e.stopPropagation()}>
                  <h2 className={styles.editModalTitle}>Modifier les informations</h2>
                  
                  <div className={styles.editForm}>
                    <div className={styles.editFormGroup}>
                      <label className={styles.editLabel}>Nom de la laverie</label>
                      <input
                        type="text"
                        value={editData.nom}
                        onChange={(e) => handleEditChange('nom', e.target.value)}
                        className={styles.editInput}
                        disabled={isSaving}
                      />
                    </div>

                    <div className={styles.editFormGroup}>
                      <label className={styles.editLabel}>Adresse</label>
                      <input
                        type="text"
                        value={editData.adresse}
                        onChange={(e) => handleEditChange('adresse', e.target.value)}
                        className={styles.editInput}
                        disabled={isSaving}
                      />
                    </div>

                    <div className={styles.editFormRow}>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Code postal</label>
                        <input
                          type="text"
                          value={editData.code_postal}
                          onChange={(e) => handleEditChange('code_postal', e.target.value)}
                          className={styles.editInput}
                          disabled={isSaving}
                        />
                      </div>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Ville</label>
                        <input
                          type="text"
                          value={editData.ville}
                          onChange={(e) => handleEditChange('ville', e.target.value)}
                          className={styles.editInput}
                          disabled={isSaving}
                        />
                      </div>
                    </div>

                    <div className={styles.editFormRow}>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Téléphone</label>
                        <input
                          type="tel"
                          value={editData.telephone || ''}
                          onChange={(e) => handleEditChange('telephone', e.target.value || null)}
                          className={styles.editInput}
                          disabled={isSaving}
                        />
                      </div>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Email</label>
                        <input
                          type="email"
                          value={editData.email || ''}
                          onChange={(e) => handleEditChange('email', e.target.value || null)}
                          className={styles.editInput}
                          disabled={isSaving}
                        />
                      </div>
                    </div>

                    <div className={styles.editFormRow}>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Latitude</label>
                        <input
                          type="text"
                          value={editData.latitude || ''}
                          onChange={(e) => handleEditChange('latitude', e.target.value ? parseFloat(e.target.value) : null)}
                          className={styles.editInput}
                          placeholder="Ex: 48.8566"
                          disabled={isSaving}
                        />
                      </div>
                      <div className={styles.editFormGroup}>
                        <label className={styles.editLabel}>Longitude</label>
                        <input
                          type="text"
                          value={editData.longitude || ''}
                          onChange={(e) => handleEditChange('longitude', e.target.value ? parseFloat(e.target.value) : null)}
                          className={styles.editInput}
                          placeholder="Ex: 2.3522"
                          disabled={isSaving}
                        />
                      </div>
                    </div>

                    <div className={styles.editFormGroup}>
                      <label className={styles.editLabel}>Infos supplémentaires</label>
                      <textarea
                        value={editData.infos_supplementaires || ''}
                        onChange={(e) =>
                          handleEditChange('infos_supplementaires', e.target.value || null)
                        }
                        className={`${styles.editInput} ${styles.editTextarea}`}
                        placeholder="Ex: digicode, consignes d'accès, infos techniques..."
                        rows={4}
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  <div className={styles.editActions}>
                    <button
                      className={styles.editBtnCancel}
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                    >
                      Annuler
                    </button>
                    <button
                      className={styles.editBtnSave}
                      onClick={handleSaveEdit}
                      disabled={isSaving}
                    >
                      {isSaving ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isPhotoEditMode && (
              <div className={styles.editModal} onClick={handleCancelPhotoEdit}>
                <div className={styles.photoEditModalContent} onClick={(e) => e.stopPropagation()}>
                  <h2 className={styles.editModalTitle}>Modifier la photo principale</h2>
                  
                  {editPhotoPreview && (
                    <div className={styles.photoEditPreview}>
                      <img src={editPhotoPreview} alt="Aperçu photo principale" />
                    </div>
                  )}

                  <div className={styles.editForm}>
                    <div className={styles.editFormGroup}>
                      <label className={styles.editLabel}>
                        {editPhotoFile ? 'Nouvelle photo sélectionnée' : 'Sélectionner une photo'}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleEditPhotoChange}
                        className={styles.editFileInput}
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  <div className={styles.editActions}>
                    <button
                      className={styles.editBtnCancel}
                      onClick={handleCancelPhotoEdit}
                      disabled={isSaving}
                    >
                      Annuler
                    </button>
                    <button
                      className={styles.editBtnSave}
                      onClick={handleSavePhoto}
                      disabled={isSaving || !editPhotoFile}
                    >
                      {isSaving ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>
                  <span className={styles.cardIcon}>
                    <Images size={22} strokeWidth={2} />
                  </span>
                  Album Photos
                </h2>
                {userRole === 'patron' && (
                  <>
                    <button
                      className={styles.btnAddPhoto}
                      onClick={() => document.getElementById('galleryPhotoInput')?.click()}
                    >
                      + Ajouter
                    </button>
                    <input
                      id="galleryPhotoInput"
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={handlePhotoUpload}
                    />
                  </>
                )}
              </div>

              <div className={styles.cardContent}>
                {loadingPhotos ? (
                  <div className={styles.loadingState}>
                    <div className={styles.spinner}></div>
                    <p>Chargement des photos...</p>
                  </div>
                ) : photosSecondaires.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      <ImageOff size={48} strokeWidth={1.5} />
                    </div>
                    <p className={styles.emptyText}>Aucune photo</p>
                    <p className={styles.emptySubtext}>Ajoutez des photos pour documenter cette laverie</p>
                  </div>
                ) : (
                  <div className={styles.galleryGrid}>
                    {photosSecondaires.map((photo, index) => (
                      <div key={photo.id} className={styles.galleryItem}>
                        <img
                          src={photo.url}
                          alt={`Photo ${index + 1}`}
                          className={styles.galleryImage}
                          onClick={() => openGallery(index)}
                        />
                        {userRole === 'patron' && (
                          <div className={styles.galleryOverlay}>
                            <button
                              className={styles.btnPhotoAction}
                              onClick={(e) => {
                                e.stopPropagation();
                                window.open(photo.url, '_blank');
                              }}
                              title="Voir en grand"
                            >
                              <Eye size={18} strokeWidth={2} />
                            </button>
                            <button
                              className={styles.btnPhotoAction}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePhoto(photo.id);
                              }}
                              title="Supprimer"
                            >
                              <Trash2 size={18} strokeWidth={2} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showGallery && photosSecondaires.length > 0 && (
        <div className={styles.galleryModal} onClick={() => setShowGallery(false)}>
          <div className={styles.galleryModalContent} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.galleryCloseBtn}
              onClick={() => setShowGallery(false)}
              aria-label="Fermer"
            >
              <X size={22} strokeWidth={2} />
            </button>

            <div className={styles.galleryModalBody}>
              <button
                className={styles.galleryNavBtn}
                onClick={prevPhoto}
                disabled={currentPhotoIndex === 0}
              >
                ‹
              </button>

              <div className={styles.galleryModalImage}>
                <img
                  src={photosSecondaires[currentPhotoIndex].url}
                  alt={`Photo ${currentPhotoIndex + 1}`}
                />
                <div className={styles.galleryCounter}>
                  {currentPhotoIndex + 1} / {photosSecondaires.length}
                </div>
              </div>

              <button
                className={styles.galleryNavBtn}
                onClick={nextPhoto}
                disabled={currentPhotoIndex === photosSecondaires.length - 1}
              >
                ›
              </button>
            </div>

            <div className={styles.galleryThumbnails}>
              {photosSecondaires.map((photo, index) => (
                <div
                  key={photo.id}
                  className={`${styles.galleryThumbnail} ${index === currentPhotoIndex ? styles.active : ''}`}
                  onClick={() => setCurrentPhotoIndex(index)}
                >
                  <img src={photo.url} alt={`Miniature ${index + 1}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}