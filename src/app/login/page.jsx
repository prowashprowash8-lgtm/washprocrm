'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import styles from './login.module.css';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // 1. Connexion Supabase (crée le cookie)
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError('Identifiants incorrects');
        setLoading(false);
        return;
      }

      // 2. Récupération du rôle
      const { data: userRole, error: roleError } = await supabase
        .from('users')
        .select('role, first_name')
        .eq('id', data.user.id)
        .single();

      if (roleError || !userRole?.role) {
        setError('Utilisateur sans rôle défini');
        setLoading(false);
        return;
      }

      // 3. Stockage local (optionnel, pour l'affichage UI)
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('userId', data.user.id);
      localStorage.setItem('userName', userRole.first_name || 'Utilisateur');
      localStorage.setItem('userRole', userRole.role);

      // 4. LE PLUS IMPORTANT : Refresh + Redirection
      router.refresh(); 
      router.push('/');
      
    } catch (err) {
      setError('Erreur serveur');
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.box}>
        <h1 className={styles.heading}>Connexion</h1>
        <p className={styles.subtitle}>Accédez au CRM Wash Pro</p>
        <form onSubmit={handleLogin}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className={`${styles.input} ${styles.inputEmail}`}
            required
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className={`${styles.input} ${styles.inputPassword}`}
            required
          />
          {error && <div className={styles.error}>{error}</div>}
          <button type="submit" disabled={loading} className={styles.button}>
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}