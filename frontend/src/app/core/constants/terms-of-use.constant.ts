import { SITE_URL } from './site.constant';

/** Version courante des Conditions d'utilisation — doit correspondre à `TermsVersion.CURRENT` côté API. */
export const TERMS_VERSION = '2026-12-27' as const;

export type UsageTierKind =
  | 'free-standard'
  | 'pro-over-50k'
  | 'creator-attribution'
  | 'creator-over-100k';

export interface UsageTierCard {
  readonly kind: UsageTierKind;
  readonly badge: string;
  readonly title: string;
  readonly threshold: string;
  readonly summary: string;
  readonly requirement: string;
  readonly icon: string;
}

export interface TermsSection {
  readonly id: string;
  readonly icon: string;
  readonly title: string;
}

export interface TermsOfUseContent {
  readonly version: string;
  readonly lastUpdate: string;
  readonly editorName: string;
  readonly siret: string;
  readonly contactEmail: string;
  readonly attributionUrl: string;
  readonly attributionSnippet: string;
  readonly tiers: readonly UsageTierCard[];
  readonly sections: readonly TermsSection[];
}

export const TERMS_OF_USE_CONTENT: TermsOfUseContent = {
  version: TERMS_VERSION,
  lastUpdate: '27 décembre 2026',
  editorName: 'DN Service — Daniel MOURANA',
  siret: '930 007 836 00016',
  contactEmail: 'dn.services.web@gmail.com',
  attributionUrl: SITE_URL,
  attributionSnippet: `QR code créé avec QRCraft — ${SITE_URL}`,
  tiers: [
    {
      kind: 'free-standard',
      badge: 'Gratuit libre',
      title: 'Particuliers, assos & petits pros',
      threshold: 'Moins de 50 000 € HT de CA annuel',
      summary: 'Utilisation personnelle ou commerciale libre, sans contrepartie ni mention obligatoire.',
      requirement: 'Accès gratuit sans frais ni engagement.',
      icon: 'verified',
    },
    {
      kind: 'pro-over-50k',
      badge: 'Commerçants & Entreprises',
      title: 'Activités dépassant 50 000 € HT / an',
      threshold: 'Plus de 50 000 € HT de CA annuel',
      summary: 'Utilisation commerciale encadrée dès que le chiffre d’affaires global HT dépasse 50 000 €.',
      requirement: 'Au choix : attribution visible vers qrcode-craft.fr OU licence commerciale / rétribution forfaitaire.',
      icon: 'storefront',
    },
    {
      kind: 'creator-attribution',
      badge: 'Créateurs & Médias',
      title: 'YouTubeurs, streamers & blogueurs',
      threshold: 'Moins de 100 000 € HT / an (revenus & sponsoring)',
      summary: 'Utilisation gratuite pour vos vidéos, pages web, réseaux sociaux et supports éditoriaux.',
      requirement: 'Ajouter simplement un lien visible vers https://qrcode-craft.fr là où le QR code est publié.',
      icon: 'campaign',
    },
    {
      kind: 'creator-over-100k',
      badge: 'Partenariat & Sponsoring',
      title: 'YouTubeurs & créateurs > 100 000 €',
      threshold: 'Plus de 100 000 € HT / an (revenus & sponsoring)',
      summary: 'Pour les créateurs et chaînes majeures monétisant leur audience au-delà de 100 000 € HT / an.',
      requirement: 'Sponsoring et/ou rétribution à convenir avec l’éditeur + lien vers https://qrcode-craft.fr.',
      icon: 'handshake',
    },
  ],
  sections: [
    { id: 'resume', icon: 'dashboard', title: 'Les 4 paliers en résumé' },
    { id: 'objet', icon: 'description', title: 'Objet & acceptation (Clickwrap)' },
    { id: 'seuils', icon: 'euro', title: 'Seuils 50 000 € & 100 000 € HT' },
    { id: 'attribution', icon: 'link', title: 'Clause d’attribution créateurs' },
    { id: 'licence-facturation', icon: 'receipt_long', title: 'Licence, régularisation & B2B' },
    { id: 'propriete', icon: 'copyright', title: 'Propriété intellectuelle (CPI)' },
    { id: 'donnees-portabilite', icon: 'database', title: 'RGPD & Data Act (portabilité)' },
    { id: 'droit', icon: 'gavel', title: 'Évolution, préavis & droit applicable' },
  ],
};
