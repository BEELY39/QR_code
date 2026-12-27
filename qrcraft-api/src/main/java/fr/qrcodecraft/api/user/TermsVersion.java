package fr.qrcodecraft.api.user;

/**
 * Version courante des Conditions Générales d'Utilisation (CGU / Licence à paliers QRCraft).
 * Toute création de compte exige l'acceptation explicite (Clickwrap) de cette version exacte.
 */
public final class TermsVersion {

	public static final String CURRENT = "2026-12-27";

	private TermsVersion() {
	}

	public static boolean isCurrent(String version) {
		return version != null && CURRENT.equals(version.trim());
	}

}
