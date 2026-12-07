import Stripe from "stripe";

const globalForStripe = globalThis as unknown as {
  stripeClient: Stripe | undefined;
};

export const isStripeConfigured = (): boolean => {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || key.includes("your_") || key.includes("placeholder")) {
    return false;
  }
  return key.startsWith("sk_");
};

export function getStripeClient(): Stripe | null {
  if (!isStripeConfigured()) return null;
  if (!globalForStripe.stripeClient) {
    globalForStripe.stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY as string);
  }
  return globalForStripe.stripeClient;
}
