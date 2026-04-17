/**
 * Le board ne collecte que nom + adresse libre ; le CRM exige code postal + ville séparés.
 * On extrait un CP français si possible, sinon des valeurs par défaut à compléter dans le CRM.
 */
export function mapBoardAddressToLaverieFields(address: string | null | undefined): {
  adresse: string;
  code_postal: string;
  ville: string;
} {
  const raw = (address ?? '').trim();
  if (!raw) {
    return { adresse: '—', code_postal: '00000', ville: 'À compléter' };
  }

  const cpMatch = raw.match(/\b(\d{5})\b/);
  if (cpMatch) {
    const cp = cpMatch[1];
    const idx = raw.indexOf(cp);
    const before = raw.slice(0, idx).replace(/[,\s]+$/g, '').trim();
    const after = raw.slice(idx + 5).replace(/^[,\s]+/g, '').trim();
    return {
      adresse: before || raw,
      code_postal: cp,
      ville: after || 'À compléter',
    };
  }

  return {
    adresse: raw,
    code_postal: '00000',
    ville: 'À compléter',
  };
}
