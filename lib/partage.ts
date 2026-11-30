/** Dossier Drive des visuels : première adresse de dossier trouvée dans la description de la soirée. */
export function dossierDrive(description: string | null | undefined) {
  const url = /https?:\/\/drive\.google\.com\/[^\s)]+/.exec(description ?? "")?.[0] ?? null;
  const id = url?.match(/folders\/([\w-]+)/)?.[1] ?? null;
  return url && id ? { url, id } : null;
}

/**
 * Lien de billetterie perso. Yurplan : le code de l'ambassadeur est appliqué tout seul à l'ouverture.
 * Shotgun (et lacom.club/billet, qui y renvoie) : le code part en UTM (utm_source=xoxo, utm_medium=CODE),
 * seule donnée que l'API Shotgun rend par billet, pour créditer la vente à l'ambassadeur.
 */
export function lienPerso(url: string | null | undefined, code: string | null | undefined) {
  if (!url) return null;
  if (!code) return url;
  try {
    const u = new URL(url);
    if (/(^|\.)(yp\.events|yurplan\.com)$/i.test(u.hostname)) u.searchParams.set("code", code);
    else if (/(^|\.)(shotgun\.live|lacom\.club)$/i.test(u.hostname)) {
      u.searchParams.set("utm_source", "xoxo");
      u.searchParams.set("utm_medium", code);
      u.searchParams.set("utm_campaign", "ambassadeurs");
    }
    return u.toString();
  } catch {
    return url;
  }
}

/** « Thursday 19.11 » : la communication de La Commerciale est en anglais. */
export function jourAnglais(iso: string) {
  const d = new Date(new Date(iso).getTime() - 8 * 3600e3); // une soirée qui commence après minuit reste sur la veille
  const j = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "long" }).format(d);
  const n = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d).replace("/", ".");
  return `${j} ${n}`;
}

/** Texte prêt à coller en story ou en message. */
export function texteStory(soiree: { starts_at: string }, code: string | null, lien: string | null) {
  return `La Commerciale · ${jourAnglais(soiree.starts_at)} AU AZAR CLUB${code ? `\nGet your ticket with my code ${code}` : ""}${lien ? `\n${lien}` : ""}`;
}
