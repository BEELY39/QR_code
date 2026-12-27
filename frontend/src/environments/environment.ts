/**
 * Configuration de production (build par défaut).
 * `googleClientId` est public par nature (servi à toute page qui affiche le bouton Google) ;
 * le secret client Google n'est jamais utilisé par le site.
 */
export const environment = {
  production: true,
  apiBaseUrl: 'https://api.qrcode-craft.fr',
  googleClientId: '553704269367-ol6hq1tjfkihd9o8b0ehestbajk3q9pm.apps.googleusercontent.com',
};
