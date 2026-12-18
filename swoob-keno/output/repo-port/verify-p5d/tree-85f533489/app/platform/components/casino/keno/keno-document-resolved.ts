import { KENO_DOCUMENT, KENO_FAIR_COPY } from "./keno-document";
import { KENO_HOST_BRIDGE_SOURCE } from "./keno-host-bridge-source";

const BRIDGE_TAG = "<script data-keno-host-bridge></script>";
const HTML_TAG = '<html lang="en" class="gfx">';
const FAIR_LEAD_TOKEN = "__KENO_FAIR_LEAD__";
const FAIR_FOOT_TOKEN = "__KENO_FAIR_FOOT__";
/** The Fair Check words go into HTML text as they are, so they may hold no markup character. */
const PLAIN_TEXT = /^[^<>&"']+$/u;

/**
 * The keno frame document for one currency. The pinned document (keno-document.ts) keeps a
 * placeholder where the host bridge goes; the bridge is always inlined, so the trust boundary
 * is never fetched from the static folder. Every stylesheet and script the document loads
 * carries a sha384 integrity pin, and an import map pins every module it imports.
 *
 * `data-keno-currency` tells the frozen look which unit to name: "USDC" for money play, so the
 * game never calls real money practice credits, "practice" otherwise. The Fair Check lead and
 * footnote are written for the currency here, so the sheet is right from first paint, not only
 * after look N swaps its copy in.
 */
export function resolveKenoDocument(
	document: string,
	currency: "USDC" | "practice",
): string {
	if (document.split(BRIDGE_TAG).length !== 2)
		throw new Error("Keno document lost its host bridge placeholder");
	if (document.split(HTML_TAG).length !== 2)
		throw new Error("Keno document lost its root element");
	if (document.split(FAIR_LEAD_TOKEN).length !== 2)
		throw new Error("Keno document lost its Fair Check lead placeholder");
	if (document.split(FAIR_FOOT_TOKEN).length !== 2)
		throw new Error("Keno document lost its Fair Check footnote placeholder");
	if (KENO_HOST_BRIDGE_SOURCE.toLowerCase().includes("</script"))
		throw new Error("Keno host bridge cannot be inlined");
	const fair = KENO_FAIR_COPY[currency];
	if (!PLAIN_TEXT.test(fair.lead) || !PLAIN_TEXT.test(fair.foot))
		throw new Error("Keno Fair Check copy cannot be inlined");
	// Function replacers: the inlined text is data, never a replacement pattern.
	return document
		.replace(BRIDGE_TAG, () => `<script>${KENO_HOST_BRIDGE_SOURCE}</script>`)
		.replace(
			HTML_TAG,
			() => `<html lang="en" class="gfx" data-keno-currency="${currency}">`,
		)
		.replace(FAIR_LEAD_TOKEN, () => fair.lead)
		.replace(FAIR_FOOT_TOKEN, () => fair.foot);
}

export const KENO_DOCUMENT_USDC = resolveKenoDocument(KENO_DOCUMENT, "USDC");
export const KENO_DOCUMENT_PRACTICE = resolveKenoDocument(
	KENO_DOCUMENT,
	"practice",
);

export function kenoDocumentFor(currency: "USDC" | "practice"): string {
	return currency === "USDC" ? KENO_DOCUMENT_USDC : KENO_DOCUMENT_PRACTICE;
}
