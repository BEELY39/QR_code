package fr.qrcodecraft.api.qrcode;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

/**
 * Union scellée des contenus structurés stockés en JSONB (aucune image QR générée n'est persistée).
 */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "kind")
@JsonSubTypes({
	@JsonSubTypes.Type(value = QrPayloadDto.UrlPayload.class, name = "url"),
	@JsonSubTypes.Type(value = QrPayloadDto.TextPayload.class, name = "text"),
	@JsonSubTypes.Type(value = QrPayloadDto.WifiPayload.class, name = "wifi")
})
public sealed interface QrPayloadDto {

	QrKind kind();

	record UrlPayload(String url) implements QrPayloadDto {

		@Override
		public QrKind kind() {
			return QrKind.URL;
		}

	}

	record TextPayload(String content) implements QrPayloadDto {

		@Override
		public QrKind kind() {
			return QrKind.TEXT;
		}

	}

	record WifiPayload(String ssid, WifiEncryption encryption, String password, boolean hidden) implements QrPayloadDto {

		@Override
		public QrKind kind() {
			return QrKind.WIFI;
		}

	}

}
