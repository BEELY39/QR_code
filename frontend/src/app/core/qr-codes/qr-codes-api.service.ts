import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../auth/api-base-url.token';
import {
  QrCodeApiError,
  QrCodeApiErrorCode,
  SaveQrCodeInput,
  SavedQrCode,
  SavedQrCodePage,
} from './saved-qr-code.model';

/**
 * Client HTTP typé pour les opérations CRUD sur `/api/qr-codes` (contracts/qr-codes-api.md).
 * Catégorie 2 : testable en isolation avec `HttpTestingController`.
 */
@Injectable({
  providedIn: 'root',
})
export class QrCodesApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  async list(page = 0, size = 20): Promise<SavedQrCodePage> {
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    try {
      return await firstValueFrom(
        this.http.get<SavedQrCodePage>(`${this.apiBaseUrl}/api/qr-codes`, {
          params,
          withCredentials: true,
        })
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  async get(id: string): Promise<SavedQrCode> {
    try {
      return await firstValueFrom(
        this.http.get<SavedQrCode>(`${this.apiBaseUrl}/api/qr-codes/${encodeURIComponent(id)}`, {
          withCredentials: true,
        })
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  async create(input: SaveQrCodeInput): Promise<SavedQrCode> {
    try {
      return await firstValueFrom(
        this.http.post<SavedQrCode>(`${this.apiBaseUrl}/api/qr-codes`, input, {
          withCredentials: true,
        })
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  async update(id: string, input: SaveQrCodeInput): Promise<SavedQrCode> {
    try {
      return await firstValueFrom(
        this.http.put<SavedQrCode>(`${this.apiBaseUrl}/api/qr-codes/${encodeURIComponent(id)}`, input, {
          withCredentials: true,
        })
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await firstValueFrom(
        this.http.delete<void>(`${this.apiBaseUrl}/api/qr-codes/${encodeURIComponent(id)}`, {
          withCredentials: true,
        })
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  private toApiError(error: unknown): QrCodeApiError {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return new QrCodeApiError('unauthorized');
      }
      const serverCode = this.extractServerCode(error.error);
      if (serverCode) {
        return new QrCodeApiError(serverCode);
      }
      if (error.status === 404) {
        return new QrCodeApiError('qr_code_not_found');
      }
      if (error.status === 400) {
        return new QrCodeApiError('invalid_request');
      }
    }
    return new QrCodeApiError('network');
  }

  private extractServerCode(body: unknown): QrCodeApiErrorCode | null {
    if (body && typeof body === 'object' && 'error' in body) {
      const code = (body as { readonly error: unknown }).error;
      if (code === 'invalid_request' || code === 'qr_code_not_found' || code === 'unauthorized') {
        return code;
      }
    }
    return null;
  }
}
