import { NextRequest, NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, tierId, quantity, customerEmail, customerName } = body;

    const qty = Math.max(1, Number(quantity) || 1);
    const mockSessionId = `cs_test_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const mockQrPass = `EVT-${String(tierId || "GEN").toUpperCase().slice(0, 3)}-${Math.floor(10000 + Math.random() * 90000)}`;
    let totalPriceCents = 29900 * qty;

    if (isDatabaseConfigured() && eventId && tierId) {
      try {
        const tier = await prisma.ticketTier.findFirst({
          where: { id: tierId, eventId },
        });
        if (tier) {
          totalPriceCents = tier.priceInCents * qty;
          await prisma.$transaction([
            prisma.booking.create({
              data: {
                eventId,
                tierId,
                customerEmail: customerEmail || "guest@eventvibe.io",
                customerName: customerName || "Guest Attendee",
                quantity: qty,
                totalPriceCents,
                stripeSessionId: mockSessionId,
                status: "CONFIRMED",
                qrPassCode: mockQrPass,
              },
            }),
            prisma.ticketTier.update({
              where: { id: tier.id },
              data: { soldCount: { increment: qty } },
            }),
          ]);
        }
      } catch (dbErr) {
        console.warn("[Checkout API] Database booking error, using simulated receipt:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      status: "success",
      sessionId: mockSessionId,
      checkoutUrl: `/tickets?success=true&pass=${mockQrPass}`,
      qrPassCode: mockQrPass,
      booking: {
        eventId,
        tierId,
        quantity: qty,
        customerEmail,
        customerName,
        paymentStatus: "paid",
        totalPriceCents,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to initiate Stripe Checkout session" }, { status: 400 });
  }
}

