'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import styles from './comptes.module.css';

type Role = 'patron' | 'salarie';
type CrmUser = {
  id: string;
  email: string | null;
  first_name: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
};

export default function ComptesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<CrmUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: '',
    password: '',
    first_name: '',
    role: 'salarie' as Role,
  });

  useEffect(() => {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const role = localStorage.getItem('userRole');
    if (!isCrmAuthSkipped() && !isLoggedIn) {
      router.push('/login');
      return;
    }
    if (!isCrmAuthSkipped() && role !== 'patron') {
      router.push('/');
      return;
    }
    void loadRows();
  }, [router]);

  const loadRows = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch('/api/crm-users', { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(String(json.error ?? 'Erreur de chargement'));
        return;
      }
      setRows((json.rows ?? []) as CrmUser[]);
    } finally {
      setLoading(false);
    }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/crm-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(String(json.error ?? 'Création impossible'));
        return;
      }
      setForm({ email: '', password: '', first_name: '', role: 'salarie' });
      setNotice('Compte créé.');
      await loadRows();
    } finally {
      setSaving(false);
    }
  };

  const updateRow = async (id: string, patch: Partial<Pick<CrmUser, 'role' | 'is_active' | 'first_name'>>) => {
    const res = await fetch('/api/crm-users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id, ...patch }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setNotice(String(json.error ?? 'Mise à jour impossible'));
      return;
    }
    await loadRows();
  };

  return (
    <div className={styles.container}>
      <div className={styles.wrapper}>
        <h1 className={styles.title}>Comptes CRM</h1>
        <p className={styles.subtitle}>Crée et gère les comptes salariés/patrons du CRM.</p>
        {notice && <div className={styles.notice}>{notice}</div>}

        <form className={styles.form} onSubmit={createUser}>
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            required
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            required
            minLength={6}
          />
          <input
            type="text"
            placeholder="Prénom"
            value={form.first_name}
            onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
          />
          <select
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as Role }))}
          >
            <option value="salarie">Salarié</option>
            <option value="patron">Patron</option>
          </select>
          <button type="submit" disabled={saving}>
            {saving ? 'Création...' : 'Créer le compte'}
          </button>
        </form>

        <div className={styles.tableWrap}>
          {loading ? (
            <p>Chargement...</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Prénom</th>
                  <th>Rôle</th>
                  <th>Actif</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>{u.email}</td>
                    <td>
                      <input
                        className={styles.inlineInput}
                        value={u.first_name ?? ''}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) => (r.id === u.id ? { ...r, first_name: e.target.value } : r))
                          )
                        }
                        onBlur={(e) => void updateRow(u.id, { first_name: e.target.value })}
                      />
                    </td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => void updateRow(u.id, { role: e.target.value as Role })}
                      >
                        <option value="salarie">Salarié</option>
                        <option value="patron">Patron</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={u.is_active}
                        onChange={(e) => void updateRow(u.id, { is_active: e.target.checked })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

