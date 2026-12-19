export const environment = {
	production: true,
	// Absolute on Android: the requests leave through CapacitorHttp (native code), as the desktop's
	// shell forwards '/api'. The refresh cookie stays HttpOnly, in Android's cookie manager.
	apiBaseUrl: 'https://api.premoved.com/api',
	// This build's own source: the Android app is published from PremovedDrill-mobile.
	sourceCodeUrl: 'https://github.com/Premoved/PremovedDrill-mobile',
	contactEmail: 'contact@premoved.com',
	supportUrl: 'https://buymeacoffee.com/premoved',
	// The account and the terms are premoved.com's, shared by every Premoved product.
	umbrella: {
		siteUrl: 'https://premoved.com',
		accountUrl: 'https://premoved.com/account',
		termsUrl: 'https://premoved.com/terms',
		privacyUrl: 'https://premoved.com/privacy',
	} as null | { siteUrl: string; accountUrl: string; termsUrl: string; privacyUrl: string },
};
