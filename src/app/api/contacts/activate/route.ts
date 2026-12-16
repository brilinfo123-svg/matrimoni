
import { NextRequest, NextResponse } from "next/server";
import { getContactUserId } from "@/lib/contact-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREMIUM_PRICE = 250;
const PREMIUM_DURATION_DAYS = 30;

export async function POST(request: NextRequest) {
  try {
    const userId = await getContactUserId();

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please login to continue.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (body.plan !== "monthly") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid membership plan.",
        },
        { status: 400 }
      );
    }

    // Payment gateway verification is not integrated yet.
    // Never activate a paid membership based only on a client request.
    return NextResponse.json(
      {
        success: false,
        paymentRequired: true,
        amount: PREMIUM_PRICE,
        durationDays: PREMIUM_DURATION_DAYS,
        message:
          "Payment setup is pending. Your Premium membership has not been activated.",
      },
      { status: 409 }
    );
  } catch (error) {
    console.error("CONTACT_ACTIVATE_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to process your Premium request.",
      },
      { status: 500 }
    );
  }
}