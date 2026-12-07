import { NextRequest, NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getStripeClient, isStripeConfigured } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, tierId, quantity, customerEmail, customerName, eventTitle, unitPriceCents } = body;

    const qty = Math.max(1, Number(quantity) || 1);
    const mockQrPass = `EVT-${String(tierId || "GEN").toUpperCase().slice(0, 3)}-${Math.floor(10000 + Math.random() * 90000)}`;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    let unitAmount = Number(unitPriceCents) > 0 ? Math.round(Number(unitPriceCents)) : 29900;
    let totalPriceCents = unitAmount * qty;
    let resolvedEventTitle = eventTitle || "EventVibe Summit Pass";

    let sessionId = `cs_test_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    let checkoutUrl = `/tickets?success=true&pass=${mockQrPass}`;
    let mode: "stripe" | "simulation" = "simulation";
    let dbTierFound = false;

    if (isDatabaseConfigured() && eventId && tierId) {
      try {
        const tier = await prisma.ticketTier.findFirst({
          where: { id: tierId, eventId },
          include: { event: true },
        });
        if (tier) {
          dbTierFound = true;
          unitAmount = tier.priceInCents;
          totalPriceCents = unitAmount * qty;
          resolvedEventTitle = `${tier.event.title} — ${tier.name}`;
        }
      } catch (dbErr) {
        console.warn("[Checkout API] Tier lookup skipped:", (dbErr as Error).message);
      }
    }

    if (isStripeConfigured()) {
      const stripe = getStripeClient();
      if (stripe) {
        try {
          const session = await stripe.checkout.sessions.create({
            mode: "payment",
            line_items: [
              {
                price_data: {
                  currency: "usd",
                  product_data: { name: resolvedEventTitle },
                  unit_amount: unitAmount,
                },
                quantity: qty,
              },
            ],
            customer_email: customerEmail || undefined,
            success_url: `${siteUrl}/tickets?success=true&pass=${mockQrPass}`,
            cancel_url: `${siteUrl}/events?canceled=true`,
            metadata: {
              eventId: String(eventId || ""),
              tierId: String(tierId || ""),
              qrPassCode: mockQrPass,
            },
          });
          sessionId = session.id;
          if (session.url) checkoutUrl = session.url;
          mode = "stripe";
        } catch (stripeErr) {
          console.warn("[Checkout API] Stripe session fallback:", (stripeErr as Error).message);
        }
      }
    }

    if (isDatabaseConfigured() && dbTierFound && eventId && tierId) {
      try {
        await prisma.$transaction([
          prisma.booking.create({
            data: {
              eventId,
              tierId,
              customerEmail: customerEmail || "guest@eventvibe.io",
              customerName: customerName || "Guest Attendee",
              quantity: qty,
              totalPriceCents,
              stripeSessionId: sessionId,
              status: mode === "stripe" ? "PENDING" : "CONFIRMED",
              qrPassCode: mockQrPass,
            },
          }),
          prisma.ticketTier.update({
            where: { id: tierId },
            data: { soldCount: { increment: qty } },
          }),
        ]);
      } catch (dbErr) {
        console.warn("[Checkout API] Database booking error, using simulated receipt:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      status: "success",
      mode,
      sessionId,
      checkoutUrl,
      qrPassCode: mockQrPass,
      booking: {
        eventId,
        tierId,
        quantity: qty,
        customerEmail,
        customerName,
        paymentStatus: mode === "stripe" ? "pending" : "paid",
        totalPriceCents,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to initiate Stripe Checkout session" }, { status: 400 });
  }
}

