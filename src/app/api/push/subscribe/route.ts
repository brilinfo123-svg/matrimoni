
import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import PushSubscription from "@/models/PushSubscription";
import { connectDB } from "@/lib/mongodb";
import {
  AUTH_COOKIE_NAME,
  verifyAuthToken,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    // 1. Try custom JWT authentication first
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

    let userId: string | null = null;

    if (token) {
      const payload = await verifyAuthToken(token);
      userId = payload?.userId ?? null;
    }

    // 2. Fallback to NextAuth session
    if (!userId) {
      const session = await auth();
      userId = session?.user?.id
        ? String(session.user.id)
        : null;
    }

    // 3. Reject unauthenticated requests
    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please login again.",
        },
        { status: 401 },
      );
    }

    // 4. Validate subscription
    const subscription = await request.json();

    if (
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid push subscription",
        },
        { status: 400 },
      );
    }

    // 5. Save subscription
    await connectDB();

    await PushSubscription.findOneAndUpdate(
      {
        endpoint: subscription.endpoint,
      },
      {
        userId,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    return NextResponse.json({
      success: true,
      message: "Push subscription saved",
    });
  } catch (error) {
    console.error("PUSH_SUBSCRIBE_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to save push subscription",
      },
      { status: 500 },
    );
  }
}
