import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_BASE_URL } from '../auth/api-base-url.token';
import { QrCodesApiService } from './qr-codes-api.service';
import { QrCodeApiError, SaveQrCodeInput, SavedQrCode, SavedQrCodePage } from './saved-qr-code.model';

const SAMPLE_INPUT: SaveQrCodeInput = {
  label: 'Menu terrasse',
  kind: 'url',
  payload: { kind: 'url', url: 'https://monbistro.fr/menu' },
  design: {
    paletteId: 'violet-pop',
    dotsStyle: 'rounded',
    dotsColor: { kind: 'single', color: '#412ce7' },
    cornersColor: '#412ce7',
    backgroundColor: '#ffffff',
    customLogoBase64: null,
    frame: {
      style: 'simple-bottom',
      text: 'SCAN ME',
      font: 'Roboto',
      frameColor: '#000000',
      textColor: '#ffffff',
    },
  },
};

const SAMPLE_QR: SavedQrCode = {
  ...SAMPLE_INPUT,
  id: '01941234-5678-7abc-8def-0123456789ab',
  shortCode: 'k7M9pX2a',
  shortUrl: 'https://qrcode-craft.fr/r/k7M9pX2a',
  createdAt: '2026-12-19T03:00:00Z',
  updatedAt: '2026-12-19T03:00:00Z',
};

describe('QrCodesApiService', () => {
  let service: QrCodesApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
      ],
    });
    service = TestBed.inject(QrCodesApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('liste les QR codes paginés avec withCredentials', async () => {
    const page: SavedQrCodePage = { items: [SAMPLE_QR], page: 0, size: 20, totalItems: 1, totalPages: 1 };
    const promise = service.list(0, 20);

    const req = httpMock.expectOne('http://api.test/api/qr-codes?page=0&size=20');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush(page);

    expect(await promise).toEqual(page);
  });

  it('crée un QR code via POST /api/qr-codes', async () => {
    const promise = service.create(SAMPLE_INPUT);

    const req = httpMock.expectOne('http://api.test/api/qr-codes');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual(SAMPLE_INPUT);
    req.flush(SAMPLE_QR, { status: 201, statusText: 'Created' });

    expect(await promise).toEqual(SAMPLE_QR);
  });

  it('consulte un QR code par identifiant via GET /api/qr-codes/{id}', async () => {
    const promise = service.get(SAMPLE_QR.id);

    const req = httpMock.expectOne(`http://api.test/api/qr-codes/${SAMPLE_QR.id}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush(SAMPLE_QR);

    expect(await promise).toEqual(SAMPLE_QR);
  });

  it('met à jour un QR code via PUT /api/qr-codes/{id}', async () => {
    const updated: SavedQrCode = { ...SAMPLE_QR, label: 'Menu hiver' };
    const promise = service.update(SAMPLE_QR.id, { ...SAMPLE_INPUT, label: 'Menu hiver' });

    const req = httpMock.expectOne(`http://api.test/api/qr-codes/${SAMPLE_QR.id}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.withCredentials).toBe(true);
    req.flush(updated);

    expect(await promise).toEqual(updated);
  });

  it('supprime un QR code via DELETE /api/qr-codes/{id}', async () => {
    const promise = service.delete(SAMPLE_QR.id);

    const req = httpMock.expectOne(`http://api.test/api/qr-codes/${SAMPLE_QR.id}`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.withCredentials).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('traduit les erreurs 400, 401 et 404 en QrCodeApiError typée', async () => {
    const p400 = service.create(SAMPLE_INPUT);
    httpMock.expectOne('http://api.test/api/qr-codes').flush(
      { error: 'invalid_request' },
      { status: 400, statusText: 'Bad Request' }
    );
    await expect(p400).rejects.toEqual(new QrCodeApiError('invalid_request'));

    const p404 = service.get('missing');
    httpMock.expectOne('http://api.test/api/qr-codes/missing').flush(
      { error: 'qr_code_not_found' },
      { status: 404, statusText: 'Not Found' }
    );
    await expect(p404).rejects.toEqual(new QrCodeApiError('qr_code_not_found'));

    const p401 = service.list();
    httpMock.expectOne('http://api.test/api/qr-codes?page=0&size=20').flush(
      null,
      { status: 401, statusText: 'Unauthorized' }
    );
    await expect(p401).rejects.toEqual(new QrCodeApiError('unauthorized'));
  });
});
