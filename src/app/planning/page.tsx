'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Trash2 } from 'lucide-react';
import { COLORS } from '@/lib/constants';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import styles from './planning.module.css';

interface User {
  id: string;
  first_name: string;
  role: 'patron' | 'salarie';
  email: string;
}

interface Laverie {
  id: string;
  nom: string;
  ville: string;
}

interface Intervention {
  id: number;
  user_id: string;
  laverie_id: string;
  laverie_name: string;
  laverie_ville: string;
  motif: 'gestion' | 'reparation' | 'gestion-reparation';
  description: string;
  date: string;
  statut: 'planifie' | 'en-cours' | 'termine';
  created_at: string;
}

export default function PlanningPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [devNoSession, setDevNoSession] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [laveries, setLaveries] = useState<Laverie[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);

  const [currentWeekDate, setCurrentWeekDate] = useState(new Date());

  const getUserColor = (userId: string) => {
    const index = users.findIndex(u => u.id === userId);
    return COLORS.userColors[index % COLORS.userColors.length];
  };

  // ✅ CORRECTION ICI : On utilise Supabase Auth au lieu du LocalStorage qui bug
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        if (isCrmAuthSkipped()) {
          setDevNoSession(true);
          setIsLoading(false);
          return;
        }
        router.push('/login');
      } else {
        loadCurrentUser(user.id);
      }
    };

    checkAuth();
  }, [router]);

  const loadCurrentUser = async (userId: string) => {
    try {
      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (userData) {
        setCurrentUser(userData);
        await loadData(userData);
      } else {
        router.push('/login');
      }
    } catch (error) {
      router.push('/login');
    }
  };

  const loadData = async (currentUserData: User) => {
    setIsLoading(true);

    try {
      let usersData: User[] = [];

      if (currentUserData.role === 'patron') {
        const { data } = await supabase
          .from('users')
          .select('*')
          .order('first_name', { ascending: true });

        if (data) usersData = data;
      } else {
        usersData = [currentUserData];
      }

      setUsers(usersData);

      if (currentUserData.role === 'patron' && usersData.length > 0) {
        setSelectedUserId('ALL');
      } else {
        setSelectedUserId(currentUserData.id);
      }

      const { data: laveriesData } = await supabase
        .from('laveries')
        .select('*')
        .order('nom', { ascending: true });

      if (laveriesData) setLaveries(laveriesData);

      let interventionsQuery = supabase
        .from('interventions')
        .select('*');

      if (currentUserData.role === 'salarie') {
        interventionsQuery = interventionsQuery.eq('user_id', currentUserData.id);
      }

      const { data: interventionsData } = await interventionsQuery.order('date', { ascending: true });

      if (interventionsData) setInterventions(interventionsData);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateIntervention = () => {
    if (currentUser?.role !== 'patron') {
      alert('Seul le patron peut créer des interventions !');
      return;
    }

    router.push('/intervention');
  };

  const handleDeleteIntervention = async (id: number) => {
    if (currentUser?.role !== 'patron') {
      alert('Seul le patron peut supprimer des interventions !');
      return;
    }

    if (!confirm('Êtes-vous sûr de vouloir supprimer cette intervention ?')) return;

    const { error } = await supabase
      .from('interventions')
      .delete()
      .eq('id', id);

    if (!error && currentUser) {
      await loadData(currentUser);
    }
  };

  const getWeekDays = (baseDate: Date) => {
    const weekStart = new Date(baseDate);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)); // lundi

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const getInterventionsForDate = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];

    if (selectedUserId === 'ALL') {
      return interventions.filter(i => i.date === dateStr);
    }
    return interventions.filter(i => i.user_id === selectedUserId && i.date === dateStr);
  };

  const goToPreviousWeek = () => {
    const d = new Date(currentWeekDate);
    d.setDate(d.getDate() - 7);
    setCurrentWeekDate(d);
  };

  const goToNextWeek = () => {
    const d = new Date(currentWeekDate);
    d.setDate(d.getDate() + 7);
    setCurrentWeekDate(d);
  };

  const goToToday = () => setCurrentWeekDate(new Date());

  const renderCalendar = () => {
    const weekDays = getWeekDays(currentWeekDate);
    const weekLabel = `${weekDays[0].toLocaleDateString('fr-FR')} → ${weekDays[6].toLocaleDateString('fr-FR')}`;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return (
      <div className={styles.calendar}>
        <div className={styles.calendarHeader}>
          <button onClick={goToPreviousWeek} className={styles.calendarNavBtn}>◀</button>
          <h3 className={styles.calendarTitle}>Semaine : {weekLabel}</h3>
          <button onClick={goToNextWeek} className={styles.calendarNavBtn}>▶</button>
        </div>

        <div className={styles.calendarWeekdays}>
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
            <div key={day} className={styles.calendarWeekday}>{day}</div>
          ))}
        </div>

        <div className={styles.calendarGrid}>
          {weekDays.map((date, index) => {
            const interventionsDay = getInterventionsForDate(date);
            const isToday = date.getTime() === today.getTime();
            const isPast = date < today;

            return (
              <div
                key={index}
                className={`${styles.calendarDay} ${isToday ? styles.calendarDayToday : ''} ${isPast ? styles.calendarDayPast : ''}`}
              >
                <div className={styles.calendarDayNumber}>{date.getDate()}</div>

                {interventionsDay.length > 0 && (
                  <div className={styles.calendarDayInterventions}>
                    {interventionsDay.map((inter, idx) => (
                      <div
                        key={idx}
                        className={styles.calendarIntervention}
                        style={{ background: getUserColor(inter.user_id) }}
                        title={`${inter.laverie_name} - ${inter.motif} - ${users.find(u => u.id === inter.user_id)?.first_name || ''}`}
                      >
                        {selectedUserId === 'ALL' && (
                          <span className={styles.interventionTech}>
                            {users.find(u => u.id === inter.user_id)?.first_name?.substring(0, 3) || ''} - 
                          </span>
                        )}
                        {inter.laverie_name.substring(0, 12)}...
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const interventionsFiltrees =
    selectedUserId === 'ALL'
      ? interventions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      : interventions.filter(i => i.user_id === selectedUserId)
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const getMotifColor = (motif: string) => {
    switch (motif) {
      case 'gestion': return '#43e97b';
      case 'reparation': return '#fa709a';
      case 'gestion-reparation': return '#667eea';
      default: return '#95a5a6';
    }
  };

  const formatMotif = (motif: string) => {
    switch (motif) {
      case 'gestion': return 'Gestion';
      case 'reparation': return 'Réparation';
      case 'gestion-reparation': return 'Gestion & Réparation';
      default: return motif;
    }
  };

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

  if (devNoSession) {
    return (
      <div className={styles.container}>
        <div className={styles.content}>
          <p style={{ color: '#64748b', lineHeight: 1.6 }}>
            Mode développement sans session (<code>NEXT_PUBLIC_CRM_SKIP_AUTH</code>). Connecte-toi pour
            afficher le planning avec tes données.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.content}>

        {/* ---- Techniciens ------ */}
        {currentUser?.role === 'patron' && (
          <div className={styles.techniciensSection}>
            <div className={styles.sectionHeader}>
              <h2>Techniciens</h2>
            </div>

            <div className={styles.techList}>
              <div
                className={`${styles.techCard} ${selectedUserId === 'ALL' ? styles.techCardActive : ''}`}
                style={{ borderColor: 'red' }}
                onClick={() => setSelectedUserId('ALL')}
              >
                <div className={styles.techInfo}>
                  <div className={styles.techColor} style={{ background: 'red' }}></div>
                  <span className={styles.techName}>Global</span>
                  <span className={styles.techCount}>
                    {interventions.length} intervention(s)
                  </span>
                </div>
              </div>

              {users.map((user) => (
                <div
                  key={user.id}
                  className={`${styles.techCard} ${selectedUserId === user.id ? styles.techCardActive : ''}`}
                  style={{ borderColor: getUserColor(user.id) }}
                  onClick={() => setSelectedUserId(user.id)}
                >
                  <div className={styles.techInfo}>
                    <div className={styles.techColor} style={{ background: getUserColor(user.id) }}></div>
                    <span className={styles.techName}>
                      {user.first_name}
                    </span>
                    <span className={styles.techCount}>
                      {interventions.filter(i => i.user_id === user.id).length} intervention(s)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---- Planning semaine + liste interventions ------ */}
        {selectedUserId && (
          <div className={styles.interventionsSection}>
            <div className={styles.interventionHeader}>
              <h2>
                {selectedUserId === 'ALL'
                  ? 'Planning de toutes les interventions'
                  : `Planning de ${users.find(u => u.id === selectedUserId)?.first_name}`}
                {currentUser?.role === 'salarie' && ' (Mon planning)'}
              </h2>

              {currentUser?.role === 'patron' && (
                <button className={styles.btnNewIntervention} onClick={handleCreateIntervention}>
                  Nouvelle intervention
                </button>
              )}
            </div>

            {renderCalendar()}

            <h2 className={styles.interventionsHeader}>
              {selectedUserId === 'ALL'
                ? 'Toutes les interventions'
                : currentUser?.role === 'patron'
                  ? 'Interventions'
                  : 'Mes interventions'}
            </h2>

            {interventionsFiltrees.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.emptyText}>Aucune intervention planifiée</p>
                {currentUser?.role === 'patron' && (
                  <button className={styles.btnEmptyAction} onClick={handleCreateIntervention}>
                    Créer une intervention
                  </button>
                )}
              </div>
            ) : (
              <div className={styles.interventionsList}>
                {interventionsFiltrees.map((intervention) => (
                  <div
                    key={intervention.id}
                    className={styles.interventionCard}
                  >
                    <div className={styles.interventionTop}>
                      <div>
                        <h3 className={styles.interventionLaverie}>{intervention.laverie_name}</h3>
                        <p className={styles.interventionVille}>{intervention.laverie_ville}</p>

                        {selectedUserId === 'ALL' && (
                          <p className={styles.interventionTechnicien}>
                            {users.find(u => u.id === intervention.user_id)?.first_name || 'Inconnu'}
                          </p>
                        )}
                      </div>

                      {currentUser?.role === 'patron' && (
                        <button
                          className={styles.btnDeleteIntervention}
                          onClick={() => handleDeleteIntervention(intervention.id)}
                        >
                          <Trash2 size={16} strokeWidth={2} />
                        </button>
                      )}
                    </div>

                    <div className={styles.interventionDetails}>
                      <div className={styles.interventionDate}>
                        {new Date(intervention.date).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </div>

                      <div
                        className={styles.interventionMotif}
                        style={{ background: getMotifColor(intervention.motif) }}
                      >
                        {formatMotif(intervention.motif)}
                      </div>

                      {intervention.description && (
                        <div className={styles.interventionDescription}>
                          {intervention.description}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}