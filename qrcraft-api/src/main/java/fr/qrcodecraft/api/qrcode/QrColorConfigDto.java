package fr.qrcodecraft.api.qrcode;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

/** Union scellée de configuration couleur du studio (unicolore ou dégradé vectoriel). */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "kind")
@JsonSubTypes({
	@JsonSubTypes.Type(value = QrColorConfigDto.SingleColor.class, name = "single"),
	@JsonSubTypes.Type(value = QrColorConfigDto.GradientColor.class, name = "gradient")
})
public sealed interface QrColorConfigDto {

	record SingleColor(String color) implements QrColorConfigDto {
	}

	record ColorStop(double offset, String color) {
	}

	record Gradient(String type, Integer rotation, List<ColorStop> colorStops) {
	}

	record GradientColor(Gradient gradient) implements QrColorConfigDto {
	}

}
