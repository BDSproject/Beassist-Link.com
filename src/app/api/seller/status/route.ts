import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/database/client";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

// État de la vente pour le créateur connecté :
// - none    : aucun compte Connect
// - pending : compte créé, onboarding en cours ou incomplet
// - active  : charges_enabled, le créateur peut vendre
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Non autorisé" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { stripeAccountId: true, stripeChargesEnabled: true },
  });

  if (!user?.stripeAccountId) {
    return NextResponse.json({ status: "none" });
  }

  // Re-synchronise avec Stripe : l'onboarding peut avoir été terminé ailleurs
  // sans que le webhook ne soit encore passé.
  if (!user.stripeChargesEnabled) {
    try {
      const account = await stripe.accounts.retrieve(user.stripeAccountId);
      if (account.charges_enabled) {
        await db.user.update({
          where: { id: session.user.id },
          data: { stripeChargesEnabled: true },
        });
        return NextResponse.json({ status: "active" });
      }
    } catch {
      // Compte introuvable ou erreur transitoire : on renvoie l'état en cache.
    }
    return NextResponse.json({ status: "pending" });
  }

  return NextResponse.json({ status: "active" });
}
