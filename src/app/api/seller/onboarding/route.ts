import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/database/client";
import { stripe } from "@/lib/stripe";
import { appBaseUrl } from "@/lib/app-url";

export const dynamic = "force-dynamic";

// Démarre (ou reprend) l'onboarding Stripe Connect du créateur.
//
// Modèle : compte Connect de type Express. Stripe gère le KYC, les paiements et
// les reversements ; BeassistLink ne fait que créer le compte et y attacher une
// commission sur les ventes. Le créateur ne sort jamais de notre application
// vers un formulaire que nous aurions à héberger.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Non autorisé" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, stripeAccountId: true, stripeChargesEnabled: true },
    });
    if (!user) {
      return NextResponse.json({ message: "Utilisateur introuvable" }, { status: 404 });
    }

    let accountId = user.stripeAccountId;

    if (accountId) {
      // Compte existant : on vérifie son état réel plutôt que de se fier au cache.
      const account = await stripe.accounts.retrieve(accountId);
      if (account.charges_enabled) {
        await db.user.update({
          where: { id: userId },
          data: { stripeChargesEnabled: true },
        });
        return NextResponse.json({ onboarded: true });
      }
    } else {
      // Premier passage : on crée le compte Express.
      const account = await stripe.accounts.create({
        type: "express",
        email: user.email ?? undefined,
        metadata: { userId },
      });
      accountId = account.id;
      await db.user.update({
        where: { id: userId },
        data: { stripeAccountId: accountId },
      });
    }

    const base = appBaseUrl(req);
    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${base}/dashboard/store?onboarding=refresh`,
      return_url: `${base}/dashboard/store?onboarding=done`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: link.url });
  } catch (error) {
    console.error("[seller] onboarding error:", error);
    return NextResponse.json(
      { message: "Impossible de démarrer l'onboarding. Réessaie dans un instant." },
      { status: 500 }
    );
  }
}
