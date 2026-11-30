import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { codesMembres, enregistrerVente } from "@/lib/ventes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tâche Vercel Cron (toutes les 15 min) : crédite aux ambassadeurs les billets Shotgun vendus avec leur lien perso.
 * Source : dash_billets (rempli par la synchro Shotgun de staff.lacom.club), où le code vient de utm_medium quand utm_source=xoxo.
 * Un billet = une vente « shotgun » (clé sg:ticket_id), idempotent ; un billet annulé repasse à 0 et retire ses points.
 */
const JOUR = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const jourSoiree = (iso: string) => JOUR.format(new Date(new Date(iso).getTime() - 6 * 3600e3));

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ erreur: "non autorisé" }, { status: 401 });
  }
  const admin = createAdminClient();
  const codes = await codesMembres();
  const depuis = new Date(Date.now() - 45 * 864e5).toISOString();
  const [{ data: billets, error }, { data: soirees }, { data: deja }] = await Promise.all([
    admin.from("dash_billets").select("cle, soiree, soiree_date, montant, emis_le, code, valide")
      .eq("plateforme", "Shotgun").not("code", "is", null).gte("emis_le", depuis).limit(5000),
    admin.from("events").select("id, starts_at").gte("starts_at", depuis),
    admin.from("sales").select("external_order_id").eq("source", "shotgun").limit(10000),
  ]);
  const credites = new Set((deja ?? []).map((s) => s.external_order_id as string));
  if (error) return NextResponse.json({ erreur: error.message }, { status: 500 });
  const parJour = new Map((soirees ?? []).map((e) => [jourSoiree(e.starts_at as string), e.id as string]));

  const bilan = { nouvelle: 0, maj: 0, inchangee: 0, ignores: 0 };
  for (const b of billets ?? []) {
    const code = String(b.code).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const membre = codes.get(code);
    if (!membre || (!b.valide && !credites.has(b.cle as string))) { bilan.ignores++; continue; }
    const r = await enregistrerVente({
      source: "shotgun", commande: b.cle as string, code, membre, billets: b.valide ? 1 : 0,
      montant: Number(b.montant) || null, date: b.emis_le as string | null, evenement: b.soiree as string | null,
      eventId: parJour.get(String(b.soiree_date)) ?? null,
    });
    bilan[r]++;
  }
  return NextResponse.json({ ok: true, ...bilan });
}
