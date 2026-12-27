import { SITE_URL } from './site.constant';

/** Version courante des Conditions d'utilisation — doit correspondre à `TermsVersion.CURRENT` côté API. */
export const TERMS_VERSION = '2026-12-28' as const;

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
  readonly campaignFlatFeeHt: string;
  readonly sponsorFlatFeeHt: string;
  readonly dynamicScanGuidanceMonthly: string;
  readonly tiers: readonly UsageTierCard[];
  readonly sections: readonly TermsSection[];
}

export const TERMS_OF_USE_CONTENT: TermsOfUseContent = {
  version: TERMS_VERSION,
  lastUpdate: '28 décembre 2026',
  editorName: 'DN Service — Daniel MOURANA',
  siret: '930 007 836 00016',
  contactEmail: 'dn.services.web@gmail.com',
  attributionUrl: SITE_URL,
  attributionSnippet: `QR code créé avec QRCraft — ${SITE_URL}`,
  campaignFlatFeeHt: '500 € HT',
  sponsorFlatFeeHt: '500 € HT',
  dynamicScanGuidanceMonthly: '25 000 scans / mois',
  tiers: [
    {
      kind: 'free-standard',
      badge: 'Gratuit libre',
      title: 'Usage courant & commerces locaux',
      threshold: 'Budget de campagne < 50 000 € HT',
      summary:
        'Particuliers, associations, bars, restaurants, artisans et toute campagne dont le budget média/marketing reste inférieur à 50 000 € HT — quel que soit le chiffre d’affaires de votre entreprise.',
      requirement: '100 % gratuit, sans contrepartie ni mention obligatoire.',
      icon: 'verified',
    },
    {
      kind: 'pro-over-50k',
      badge: 'Campagne > 50 000 € HT',
      title: 'Campagnes publicitaires & marketing',
      threshold: 'Budget global de la campagne > 50 000 € HT',
      summary:
        'Dès que le budget média, publicitaire ou de diffusion de l’opération incluant un QR code QRCraft dépasse 50 000 € HT.',
      requirement: 'Au choix : attribution visible gratuite (qrcode-craft.fr) OU forfait fixe 500 € HT par campagne.',
      icon: 'campaign',
    },
    {
      kind: 'creator-attribution',
      badge: 'Créateurs & Médias',
      title: 'YouTubeurs, streamers & blogueurs',
      threshold: 'Opération / sponsoring < 100 000 € HT',
      summary:
        'Utilisation gratuite pour vos vidéos, descriptions, sites web et contenus éditoriaux tant que la rémunération de l’opération reste sous 100 000 € HT.',
      requirement: 'Ajouter simplement un lien visible vers https://qrcode-craft.fr là où le QR code est publié.',
      icon: 'smart_display',
    },
    {
      kind: 'creator-over-100k',
      badge: 'Sponsoring > 100 000 € HT',
      title: 'YouTubeurs & opérations majeures',
      threshold: 'Rémunération sponsoring > 100 000 € HT par opération',
      summary:
        'Dès que le cachet et les avantages en nature perçus pour l’opération sponsorisée incluant le QR code dépassent 100 000 € HT.',
      requirement: 'Forfait fixe 500 € HT par opération sponsorisée + lien visible vers https://qrcode-craft.fr.',
      icon: 'handshake',
    },
  ],
  sections: [
    { id: 'resume', icon: 'dashboard', title: 'Les 4 paliers en résumé' },
    { id: 'objet', icon: 'description', title: 'Objet & acceptation (Clickwrap)' },
    { id: 'seuils', icon: 'euro', title: 'Budgets 50 000 €, sponsoring 100 000 € & forfait 500 € HT' },
    { id: 'statique-dynamique', icon: 'qr_code_2', title: 'QR statique vs QR dynamique (25 000 scans/mois)' },
    { id: 'attribution', icon: 'link', title: 'Clause d’attribution créateurs' },
    { id: 'licence-facturation', icon: 'receipt_long', title: 'Régularisation, forfait & facturation B2B' },
    { id: 'propriete', icon: 'copyright', title: 'Propriété intellectuelle (CPI)' },
    { id: 'donnees-portabilite', icon: 'database', title: 'RGPD & Data Act (portabilité)' },
    { id: 'droit', icon: 'gavel', title: 'Évolution, préavis & droit applicable' },
  ],
};
