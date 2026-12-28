import {
  formatEmailPayload,
  formatEventPayload,
  formatLocationPayload,
  formatPhonePayload,
  formatSmsPayload,
  formatVCardPayload,
} from './static-qr-formatters';

describe('static-qr-formatters (Catégorie 2 - Tests Unitaires)', () => {
  describe('formatVCardPayload (vCard 3.0)', () => {
    it('génère une fiche vCard 3.0 complète avec plusieurs téléphones typés', () => {
      const payload = formatVCardPayload({
        firstName: 'Marie',
        lastName: 'Curie',
        phones: [
          { type: 'CELL', number: '+33 6 12 34 56 78' },
          { type: 'WORK', number: '+33 1 42 68 55 00' },
        ],
        company: 'Institut Curie',
        jobTitle: 'Directrice',
        address: '26 Rue d’Ulm, 75005 Paris',
        email: 'marie@curie.fr',
        website: 'https://curie.fr',
      });

      expect(payload).toContain('BEGIN:VCARD\nVERSION:3.0\n');
      expect(payload).toContain('N:Curie;Marie;;;');
      expect(payload).toContain('FN:Marie Curie');
      expect(payload).toContain('TEL;TYPE=CELL:+33612345678');
      expect(payload).toContain('TEL;TYPE=WORK:+33142685500');
      expect(payload).toContain('ORG:Institut Curie');
      expect(payload).toContain('TITLE:Directrice');
      expect(payload).toContain('ADR;TYPE=WORK:;;26 Rue d’Ulm\\, 75005 Paris;;;;');
      expect(payload).toContain('EMAIL:marie@curie.fr');
      expect(payload).toContain('URL:https://curie.fr');
      expect(payload).toMatch(/\nEND:VCARD$/);
    });

    it('échappe les caractères réservés RFC 2426 et purge les injections CRLF', () => {
      const payload = formatVCardPayload({
        firstName: 'Jean;Luc\nINJECT:bad',
        lastName: 'Dupont,Jr\\',
        phones: [{ type: 'CELL', number: '' }],
        company: '',
        jobTitle: '',
        address: '',
        email: '',
        website: 'mon-site.fr',
      });

      expect(payload).not.toContain('\nINJECT:bad');
      expect(payload).toContain('N:Dupont\\,Jr\\\\;Jean\\;Luc INJECT:bad;;;');
      expect(payload).not.toContain('TEL;');
      expect(payload).toContain('URL:https://mon-site.fr');
    });
  });

  describe('formatEmailPayload (mailto:)', () => {
    it('formate une URI mailto complète avec sujet et corps encodés', () => {
      const payload = formatEmailPayload({
        email: 'contact@bistro.fr',
        subject: 'Réservation samedi soir',
        message: 'Bonjour,\nTable pour 4 personnes ?',
      });

      expect(payload).toBe(
        'mailto:contact@bistro.fr?subject=R%C3%A9servation%20samedi%20soir&body=Bonjour%2C%0ATable%20pour%204%20personnes%20%3F'
      );
    });

    it('omet la query string si le sujet et le message sont vides', () => {
      expect(formatEmailPayload({ email: '  hello@qrcode-craft.fr  ', subject: '', message: '' })).toBe(
        'mailto:hello@qrcode-craft.fr'
      );
    });
  });

  describe('formatSmsPayload (SMSTO:)', () => {
    it('encode un SMS standard compatible iOS et Android', () => {
      expect(formatSmsPayload({ phone: '+33 6 12 34 56 78', message: 'Bonjour, je réserve !' })).toBe(
        'SMSTO:+33612345678:Bonjour, je réserve !'
      );
    });

    it('fonctionne sans message', () => {
      expect(formatSmsPayload({ phone: '06-12-34-56-78', message: '' })).toBe('SMSTO:0612345678:');
    });
  });

  describe('formatPhonePayload (tel:)', () => {
    it('nettoie les espaces et tirets tout en gardant le + international', () => {
      expect(formatPhonePayload({ phone: '+33 (0)6 12-34.56 78', label: 'Accueil' })).toBe('tel:+330612345678');
    });
  });

  describe('formatLocationPayload (geo:)', () => {
    it('encode geo:lat,lng en acceptant les virgules décimales et en bornant les valeurs', () => {
      expect(formatLocationPayload({ latitude: '48,856614', longitude: '2.352222' })).toBe(
        'geo:48.856614,2.352222'
      );
      expect(formatLocationPayload({ latitude: '120', longitude: '-250' })).toBe('geo:90,-180');
    });

    it('retombe sur les coordonnées par défaut de Paris si la saisie est invalide', () => {
      expect(formatLocationPayload({ latitude: 'abc', longitude: '' })).toBe('geo:48.856614,2.352222');
    });
  });

  describe('formatEventPayload (iCalendar VEVENT)', () => {
    it('génère un bloc VEVENT valide avec dates YYYYMMDD et échappement iCal', () => {
      const payload = formatEventPayload({
        title: 'Soirée Lancement; QRCraft',
        location: 'Lyon, Part-Dieu',
        startDate: '2027-03-15',
        endDate: '2027-03-16',
      });

      expect(payload).toContain('BEGIN:VEVENT\n');
      expect(payload).toContain('SUMMARY:Soirée Lancement\\; QRCraft');
      expect(payload).toContain('LOCATION:Lyon\\, Part-Dieu');
      expect(payload).toContain('DTSTART;VALUE=DATE:20270315');
      expect(payload).toContain('DTEND;VALUE=DATE:20270316');
      expect(payload).toMatch(/\nEND:VEVENT$/);
    });

    it('calcule une date de fin égale au début si la date de fin est absente ou antérieure', () => {
      const payload = formatEventPayload({
        title: 'Atelier QR',
        location: '',
        startDate: '2027-05-10',
        endDate: '2027-05-01',
      });

      expect(payload).toContain('DTSTART;VALUE=DATE:20270510');
      expect(payload).toContain('DTEND;VALUE=DATE:20270510');
      expect(payload).not.toContain('LOCATION:');
    });
  });
});
