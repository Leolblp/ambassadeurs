import { after, NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ROBOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slack|discord|telegram|curl|wget/i;

/**
 * Liens courts des préventes étudiants : lacom.club/p/<école>
 * Compte le clic dans dash_clics puis redirige vers la billetterie Yurplan de l'école, en gardant les UTM.
 */
const CIBLES: Record<string, { url: string; campagne: string }> = {
  em: { url: "https://yp.events/d2d84719-7fb8-42ab-9e13-b5dd1743fd38/La-Commerciale-Jeudi-3-Decembre-AZAR-CLUB-ETUDIANTS-EM-LYON", campagne: "laco-0312-emlyon" },
  vatel: { url: "https://yp.events/025c2b43-df13-4bd3-9388-9ef0939178b1/La-Commerciale-Jeudi-3-Decembre-AZAR-CLUB-ETUDIANTS-VATEL", campagne: "laco-0312-vatel" },
  iae: { url: "https://yp.events/0a47cff7-1399-4c9c-97f6-14d4bb1d9298/La-Commerciale-Jeudi-3-Decembre-AZAR-CLUB-ETUDIANTS-IAE-LYON", campagne: "laco-0312-iae" },
  essca: { url: "https://yp.events/83205145-d7e2-4ad8-b311-7fd10a7fd236/La-Commerciale-Jeudi-3-Decembre-AZAR-CLUB-ETUDIANTS-ESSCA", campagne: "laco-0312-essca" },
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ ecole: string }> }) {
  const c = CIBLES[(await params).ecole.toLowerCase()];
  if (!c) return NextResponse.redirect(new URL("/billet", req.url), 307);
  const q = req.nextUrl.searchParams;
  const source = q.get("utm_source") ?? "sms", medium = q.get("utm_medium") ?? "sms", campagne = q.get("utm_campaign") ?? c.campagne;
  if (!ROBOT.test(req.headers.get("user-agent") ?? "")) {
    after(async () => {
      try {
        await createAdminClient().from("dash_clics").insert({ source: source.slice(0, 40), medium: medium.slice(0, 40), campagne: campagne.slice(0, 60) });
      } catch { /* le comptage ne bloque jamais la redirection */ }
    });
  }
  const u = new URL(c.url);
  q.forEach((v, k) => u.searchParams.set(k, v));
  u.searchParams.set("utm_source", source); u.searchParams.set("utm_medium", medium); u.searchParams.set("utm_campaign", campagne);
  return NextResponse.redirect(u, 307);
}
