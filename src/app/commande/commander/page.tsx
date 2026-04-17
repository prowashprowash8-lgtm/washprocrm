'use client'

import { useState, useEffect, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Trash2 } from 'lucide-react'
import styles from './commandes.module.css'

interface Laverie {
  id: string
  nom: string
  adresse: string
}

interface Article {
  nom: string
  quantite: number
}

export default function NewCommandePage() {
  const router = useRouter()
  const [laveries, setLaveries] = useState<Laverie[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [formData, setFormData] = useState({
    laverie_id: '',
    statut: 'commandé',
    date_livraison_prevue: '',
    notes: ''
  })

  const [articles, setArticles] = useState<Article[]>([{ nom: '', quantite: 1 }])

  useEffect(() => {
    fetchLaveries()
  }, [])

  const fetchLaveries = async () => {
    try {
      const { data, error } = await supabase
        .from('laveries')
        .select('id, nom, adresse')
        .order('nom')

      if (error) throw error
      setLaveries(data || [])
    } catch (error) {
      alert('Erreur lors du chargement des laveries')
    } finally {
      setLoading(false)
    }
  }

  const addArticle = () => {
    setArticles([...articles, { nom: '', quantite: 1 }])
  }

  const removeArticle = (index: number) => {
    if (articles.length > 1) {
      setArticles(articles.filter((_, i) => i !== index))
    }
  }

  const updateArticle = (index: number, field: 'nom' | 'quantite', value: string | number) => {
    const newArticles = [...articles]
    newArticles[index] = { ...newArticles[index], [field]: value }
    setArticles(newArticles)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!formData.laverie_id) {
      alert('Veuillez sélectionner une laverie')
      return
    }

    const validArticles = articles.filter(a => a.nom.trim() !== '')
    if (validArticles.length === 0) {
      alert('Veuillez ajouter au moins un article')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase
        .from('commandes')
        .insert({
          laverie_id: formData.laverie_id,
          statut: formData.statut,
          date_commande: new Date().toISOString(),
          date_livraison_prevue: formData.date_livraison_prevue || null,
          notes: formData.notes || null,
          articles: validArticles
        })

      if (error) throw error

      alert('Commande créée avec succès !')
      router.push('/commande')

    } catch (error) {
      alert('Erreur lors de la création de la commande')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className={styles.newCommandeContainer}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Chargement...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.newCommandeContainer}>
      <div className={styles.newCommandeContent}>

        <div className={styles.commandePageHeader}>
          <h1 className={styles.commandePageTitle}>Nouvelle commande</h1>
        </div>

        <form onSubmit={handleSubmit} className={styles.commandePageForm}>

          <div className={styles.commandePageCard}>
            <div className={styles.commandePageCardHeader}>
              <h2>Informations de la commande</h2>
            </div>

            <div className={styles.commandePageCardBody}>

              <div className={styles.commandePageInputGroup}>
                <label className={styles.commandePageLabel}>
                  Laverie <span className={styles.commandePageRequired}>*</span>
                </label>
                <select
                  value={formData.laverie_id}
                  onChange={(e) => setFormData({...formData, laverie_id: e.target.value})}
                  className={styles.commandePageSelect}
                  required
                  disabled={saving}
                >
                  <option value="">Sélectionner une laverie...</option>
                  {laveries.map((laverie) => (
                    <option key={laverie.id} value={laverie.id}>
                      {laverie.nom} - {laverie.adresse}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.commandePageInputGroup}>
                <label className={styles.commandePageLabel}>
                  Statut <span className={styles.commandePageRequired}>*</span>
                </label>
                <select
                  value={formData.statut}
                  onChange={(e) => setFormData({...formData, statut: e.target.value})}
                  className={styles.commandePageSelect}
                  required
                  disabled={saving}
                >
                  <option value="commandé">Commandé</option>
                  <option value="reçu">Reçu</option>
                </select>
              </div>

              <div className={styles.commandePageInputGroup}>
                <label className={styles.commandePageLabel}>
                  Date de livraison prévue
                </label>
                <input
                  type="date"
                  value={formData.date_livraison_prevue}
                  onChange={(e) => setFormData({...formData, date_livraison_prevue: e.target.value})}
                  className={styles.commandePageInput}
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          <div className={styles.commandePageCard}>
            <div className={styles.commandePageCardHeader}>
              <h2>Articles à commander</h2>
            </div>

            <div className={styles.commandePageCardBody}>
              {articles.length === 0 ? (
                <div className={styles.emptyArticles}>
                  <p>Aucun article pour le moment</p>
                </div>
              ) : (
                <div className={styles.commandeArticlesContainer}>
                  {articles.map((article, index) => (
                    <div key={index} className={styles.commandeArticleRow}>
                      <div className={styles.commandeArticleNumber}>{index + 1}</div>

                      <div className={styles.commandeArticleInputs}>
                        <input
                          type="text"
                          placeholder="Ex: Moteur, Joint d'étanchéité...."
                          value={article.nom}
                          onChange={(e) => updateArticle(index, 'nom', e.target.value)}
                          className={styles.commandeArticleInput}
                          disabled={saving}
                          required
                        />

                        <input
                          type="number"
                          placeholder="Quantité"
                          value={article.quantite}
                          onChange={(e) => updateArticle(index, 'quantite', parseInt(e.target.value) || 1)}
                          min="1"
                          max="15"
                          className={styles.commandeArticleQty}
                          disabled={saving}
                          required
                        />
                      </div>

                      {articles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeArticle(index)}
                          className={styles.commandeArticleBtnRemove}
                          disabled={saving}
                          title="Supprimer cet article"
                        >
                          <Trash2 size={16} strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={addArticle}
                className={styles.commandePageBtnAdd}
                disabled={saving}
              >
                Ajouter un article
              </button>
            </div>
          </div>

          <div className={styles.commandePageCard}>
            <div className={styles.commandePageCardHeader}>
              <h2>Notes et remarques</h2>
            </div>

            <div className={styles.commandePageCardBody}>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                className={styles.commandePageTextarea}
                rows={4}
                placeholder="Infos complémentaires, urgence, fournisseur préféré, etc..."
                disabled={saving}
              />
            </div>
          </div>

          <div className={styles.commandePageActions}>
            <Link href="/commande" className={styles.commandePageBtnCancel}>
              Annuler
            </Link>
            <button type="submit" className={styles.commandePageBtnSubmit} disabled={saving}>
              {saving ? 'Ajout en cours...' : 'Ajouter la commande'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}