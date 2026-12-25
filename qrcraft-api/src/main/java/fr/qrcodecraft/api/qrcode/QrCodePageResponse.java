package fr.qrcodecraft.api.qrcode;

import java.util.List;

/** Page paginée de QR codes retournée par {@code GET /api/qr-codes}. */
public record QrCodePageResponse(List<QrCodeResponse> items, int page, int size, long totalItems, int totalPages) {

}
