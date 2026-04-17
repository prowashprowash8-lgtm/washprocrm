'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { Package, Clock, CheckCircle } from 'lucide-react'
import { COLORS } from '@/lib/constants'
import styles from './commandes.module.css'

interface Commande {
  id: string
  laverie_id: string
  laverie_name: string
  statut: 'commandé' | 'en attente' | 'reçu'
  date_commande: string
  date_livraison_prevue: string | null
  notes: string | null
  articles: Array<{ nom: string; quantite: number; recu?: number }>
}

interface Laverie {
  id: string
  nom: string
}

export default function CommandesPage() {
  const router = useRouter()
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [laveries, setLaveries] = useState<Laverie[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [filterStatut, setFilterStatut] = useState<'all' | 'attente' | 'reçu'>('all')

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    // Vérifier automatiquement le statut en fonction du pourcentage reçu
    const checkAutoStatusUpdate = async () => {
      // Commandes à passer à "reçu" (100%)
      const commandesToMarkReceived = commandes.filter(
        c => c.statut !== 'reçu' && calculateProgress(c.articles) === 100
      )

      // Commandes à passer à "en attente" (entre 1 et 99%)
      const commandesToMarkInProgress = commandes.filter(
        c => c.statut !== 'en attente' && calculateProgress(c.articles) > 0 && calculateProgress(c.articles) < 100
      )

      // Commandes à passer à "commandé" (0%)
      const commandesToMarkOrdered = commandes.filter(
        c => c.statut !== 'commandé' && calculateProgress(c.articles) === 0
      )

      for (const commande of commandesToMarkReceived) {
        await updateCommandeStatus(commande.id, 'reçu')
      }

      for (const commande of commandesToMarkInProgress) {
        await updateCommandeStatus(commande.id, 'en attente')
      }

      for (const commande of commandesToMarkOrdered) {
        await updateCommandeStatus(commande.id, 'commandé')
      }
    }

    if (commandes.length > 0) {
      checkAutoStatusUpdate()
    }
  }, [commandes])

  const fetchData = async () => {
    try {
      const [laveriesRes, commandesRes] = await Promise.all([
        supabase.from('laveries').select('id, nom'),
        supabase.from('commandes').select('*').order('date_commande', { ascending: false })
      ])

      if (laveriesRes.error) {
        console.error('[commandes] laveries', laveriesRes.error)
        throw new Error(
          `Laveries : ${laveriesRes.error.message}${laveriesRes.error.code ? ` (${laveriesRes.error.code})` : ''}`
        )
      }
      if (commandesRes.error) {
        console.error('[commandes] commandes', commandesRes.error)
        throw new Error(
          `Commandes : ${commandesRes.error.message}${commandesRes.error.code ? ` (${commandesRes.error.code})` : ''}`
        )
      }

      const laveriesMap = new Map(laveriesRes.data?.map((l: any) => [l.id, l.nom]) || [])
      const commandesWithNames = (commandesRes.data || []).map((c: any) => {
        const raw = c.articles
        const articles = Array.isArray(raw) ? raw : []
        return {
          ...c,
          articles,
          laverie_name: laveriesMap.get(c.laverie_id) || 'Inconnu'
        }
      })

      setLaveries(laveriesRes.data || [])
      setCommandes(commandesWithNames)
    } catch (error) {
      console.error('[commandes] fetchData', error)
      const detail = error instanceof Error ? error.message : String(error)
      alert(
        `Erreur lors du chargement des commandes.\n\n${detail}\n\n` +
          `Si la table manque : exécuter supabase-crm-schema.sql. ` +
          `Si vous êtes connecté : exécuter supabase-crm-commandes-rls.sql. ` +
          `En dev avec NEXT_PUBLIC_CRM_SKIP_AUTH : exécuter supabase-crm-commandes-rls-anon-dev.sql.`
      )
    } finally {
      setLoading(false)
    }
  }

  const updateCommandeStatus = async (id: string, newStatus: 'commandé' | 'en attente' | 'reçu') => {
    setUpdatingId(id)
    try {
      const { error } = await supabase
        .from('commandes')
        .update({ statut: newStatus })
        .eq('id', id)

      if (error) throw error
      await fetchData()
    } catch (error) {
      alert('Erreur lors de la mise à jour')
    } finally {
      setUpdatingId(null)
    }
  }

  const updateArticleRecu = async (commandeId: string, articleIndex: number, quantiteRecue: number) => {
    setUpdatingId(commandeId)
    try {
      const commande = commandes.find(c => c.id === commandeId)
      if (!commande) return

      const updatedArticles = [...commande.articles]
      updatedArticles[articleIndex] = {
        ...updatedArticles[articleIndex],
        recu: quantiteRecue
      }

      const { error } = await supabase
        .from('commandes')
        .update({ articles: updatedArticles })
        .eq('id', commandeId)

      if (error) throw error
      await fetchData()
    } catch (error) {
      alert('Erreur lors de la mise à jour')
    } finally {
      setUpdatingId(null)
    }
  }

  const getStatusColor = (statut: string) => {
    switch (statut) {
      case 'commandé': return COLORS.status.pending
      case 'en attente': return '#f59e0b'
      case 'reçu': return COLORS.status.completed
      default: return '#9ca3af'
    }
  }

  const getStatusLabel = (statut: string) => {
    switch (statut) {
      case 'commandé': return 'Commandé'
      case 'en attente': return 'En attente'
      case 'reçu': return 'Reçu'
      default: return statut
    }
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const calculateProgress = (articles: any[]) => {
    if (!articles.length) return 0
    const totalQty = articles.reduce((sum, a) => sum + a.quantite, 0)
    const receivedQty = articles.reduce((sum, a) => sum + (a.recu || 0), 0)
    return Math.round((receivedQty / totalQty) * 100)
  }

  const commandesFiltrees = filterStatut === 'all'
    ? commandes
    : filterStatut === 'attente'
    ? commandes.filter(c => c.statut === 'commandé' || c.statut === 'en attente')
    : commandes.filter(c => c.statut === filterStatut)

  const totalCommandes = commandes.length
  const enAttente = commandes.filter(c => c.statut === 'commandé' || c.statut === 'en attente').length
  const reçues = commandes.filter(c => c.statut === 'reçu').length

  if (loading) {
    return (
      <div className={styles.commandesContainer}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Chargement...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.commandesContainer}>
      <div className={styles.commandesContent}>

        <div className={styles.header}>
          <h1>Gestion des commandes</h1>
          <button
            onClick={() => router.push('/commande/commander')}
            className={styles.btnNewCommande}
          >
            Nouvelle commande
          </button>
        </div>

        <div className={styles.statsGrid}>
          <div
            className={`${styles.statCard} ${filterStatut === 'all' ? styles.statCardActive : ''}`}
            onClick={() => setFilterStatut('all')}
            style={{ cursor: 'pointer' }}
          >
            <div className={styles.statIcon} aria-hidden>
              <Package size={28} strokeWidth={1.75} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{totalCommandes}</div>
              <div className={styles.statLabel}>Commandes au total</div>
            </div>
          </div>

          <div
            className={`${styles.statCard} ${filterStatut === 'attente' ? styles.statCardActive : ''}`}
            onClick={() => setFilterStatut('attente')}
            style={{ cursor: 'pointer' }}
          >
            <div className={styles.statIcon} aria-hidden>
              <Clock size={28} strokeWidth={1.75} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{enAttente}</div>
              <div className={styles.statLabel}>En attente</div>
            </div>
          </div>

          <div
            className={`${styles.statCard} ${filterStatut === 'reçu' ? styles.statCardActive : ''}`}
            onClick={() => setFilterStatut('reçu')}
            style={{ cursor: 'pointer' }}
          >
            <div className={styles.statIcon} aria-hidden>
              <CheckCircle size={28} strokeWidth={1.75} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{reçues}</div>
              <div className={styles.statLabel}>Reçues</div>
            </div>
          </div>
        </div>

        {commandesFiltrees.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyIcon}></p>
            <p className={styles.emptyText}>
              {filterStatut === 'all' 
                ? 'Aucune commande' 
                : filterStatut === 'attente'
                ? 'Aucune commande en attente'
                : 'Aucune commande reçue'}
            </p>
            <button
              onClick={() => router.push('/commande/commander')}
              className={styles.btnEmptyAction}
            >
              Créer une commande
            </button>
          </div>
        ) : (
          <div className={styles.commandesList}>
            {commandesFiltrees.map((commande) => (
              <div key={commande.id} className={styles.commandeCard}>
                <div
                  className={styles.commandeCardHeader}
                  onClick={() => setExpandedId(expandedId === commande.id ? null : commande.id)}
                >
                  <div className={styles.commandeInfoTop}>
                    <div>
                      <h3 className={styles.commandeLaverie}>{commande.laverie_name}</h3>
                      <p className={styles.commandeDate}>
                        {formatDate(commande.date_commande)}
                      </p>
                    </div>
                    <div
                      className={styles.commandeStatus}
                      style={{ background: getStatusColor(commande.statut) }}
                    >
                      {getStatusLabel(commande.statut)}
                    </div>
                  </div>

                  <div className={styles.progressContainer}>
                    <div className={styles.progressBar}>
                      <div
                        className={styles.progressFill}
                        style={{
                          width: `${calculateProgress(commande.articles)}%`,
                          background: calculateProgress(commande.articles) === 100 ? '#34d399' : '#3b82f6'
                        }}
                      ></div>
                    </div>
                    <span className={styles.progressText}>
                      {calculateProgress(commande.articles)}% reçu
                    </span>
                  </div>
                </div>

                {expandedId === commande.id && (
                  <div className={styles.commandeCardContent}>

                    <div className={styles.articlesSection}>
                      <h4>Articles commandés</h4>
                      <div className={styles.articlesList}>
                        {commande.articles.map((article, idx) => (
                          <div key={idx} className={styles.articleItem}>
                            <div className={styles.articleInfo}>
                              <span className={styles.articleName}>{article.nom}</span>
                              <span className={styles.articleQty}>
                                Commandé: {article.quantite}
                              </span>
                            </div>
                            <div className={styles.articleRecu}>
                              <input
                                type="number"
                                min="0"
                                max={article.quantite}
                                value={article.recu || 0}
                                onChange={(e) =>
                                  updateArticleRecu(
                                    commande.id,
                                    idx,
                                    parseInt(e.target.value) || 0
                                  )
                                }
                                className={styles.inputQty}
                                disabled={updatingId === commande.id}
                              />
                              <span className={styles.labelRecu}>reçu</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className={styles.infoGrid}>
                      {commande.date_livraison_prevue && (
                        <div className={styles.infoBox}>
                          <span className={styles.infoLabel}>Livraison prévue :</span>
                          <span className={styles.infoValue}>
                            {formatDate(commande.date_livraison_prevue)}
                          </span>
                        </div>
                      )}
                      
                      {commande.notes && (
                        <div className={styles.infoBox}>
                          <span className={styles.infoLabel}>Notes :</span>
                          <span className={styles.infoValue}>{commande.notes}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}