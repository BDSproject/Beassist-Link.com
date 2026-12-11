import Stripe from "stripe";

// ── Branchement test / live ──────────────────────────────────────────────────
// Deux clés distinctes, pour ne jamais mélanger les données de test et les
// données réelles :
//   - STRIPE_SECRET_KEY            : clé de production (sk_live_…)
//   - STRIPE_TEST_SECRET_KEY       : clé de test (sk_test_…)
//
// La clé de test n'est utilisée qu'en environnement de développement
// (next dev) ou de prévisualisation Vercel (VERCEL_ENV=preview). En production
// (Vercel, VERCEL_ENV=production), on utilise toujours la clé live.
function isTestEnvironment(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.VERCEL_ENV === "preview"
  );
}

function resolveStripeKey(): string {
  const testKey = process.env.STRIPE_TEST_SECRET_KEY?.trim();
  if (isTestEnvironment() && testKey) {
    return testKey;
  }
  return process.env.STRIPE_SECRET_KEY?.trim() || "sk_test_placeholder_not_configured";
}

function resolveStripeWebhookSecret(): string {
  const testSecret = process.env.STRIPE_TEST_WEBHOOK_SECRET?.trim();
  if (isTestEnvironment() && testSecret) {
    return testSecret;
  }
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || "";
}

// Lazy initialization : Stripe n'est instancié qu'à l'exécution, jamais au build
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(resolveStripeKey(), {
      apiVersion: "2025-02-24.acacia",
      typescript: true,
    });
  }
  return _stripe;
}

/** Secret utilisé pour valider les webhooks entrants (test ou live). */
export function getStripeWebhookSecret(): string {
  return resolveStripeWebhookSecret();
}

// Export direct pour la compatibilité avec le code existant
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    return (getStripe() as any)[prop];
  },
});

// Helper pour lire les env vars Stripe en supprimant les espaces/sauts de ligne parasites
const e = (key: string) => (process.env[key] ?? "").trim();

// Constantes Stripe Price IDs
export const STRIPE_PRICE_IDS = {
  // EUR (défaut)
  STARTER_MONTHLY: e("STRIPE_STARTER_MONTHLY_PRICE_ID"),
  STARTER_YEARLY: e("STRIPE_STARTER_YEARLY_PRICE_ID"),
  PRO_MONTHLY: e("STRIPE_PRO_MONTHLY_PRICE_ID"),
  PRO_YEARLY: e("STRIPE_PRO_YEARLY_PRICE_ID"),
  // USD
  STARTER_MONTHLY_USD: e("STRIPE_STARTER_MONTHLY_PRICE_ID_USD"),
  STARTER_YEARLY_USD: e("STRIPE_STARTER_YEARLY_PRICE_ID_USD"),
  PRO_MONTHLY_USD: e("STRIPE_PRO_MONTHLY_PRICE_ID_USD"),
  PRO_YEARLY_USD: e("STRIPE_PRO_YEARLY_PRICE_ID_USD"),
};

/** Retourne le bon Price ID selon la devise */
export function getPriceId(
  plan: "STARTER" | "PRO",
  billing: "monthly" | "yearly",
  currency: "eur" | "usd" | "gbp" = "eur"
): string {
  const suffix = billing === "yearly" ? "_YEARLY" : "_MONTHLY";
  const curr = currency.toUpperCase();
  const key = curr === "USD"
    ? `${plan}${suffix}_USD`
    : `${plan}${suffix}`;
  return STRIPE_PRICE_IDS[key as keyof typeof STRIPE_PRICE_IDS] ?? "";
}
