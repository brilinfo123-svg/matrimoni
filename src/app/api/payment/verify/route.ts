import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getContactUserId } from "@/lib/contact-auth";
import Payment from "@/models/Payment";
import User from "@/models/User";
import {
  PAYTM,
  generatePaytmSignature,
  verifyPaytmSignature,
} from "@/lib/paytm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREMIUM_PRICE = 250;
const PREMIUM_DAYS = 30;

export async function POST(request: NextRequest) {
  try {
    const userId = await getContactUserId();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please login to continue." },
        { status: 401 }
      );
    }

    const { orderId } = await request.json();

    if (
      typeof orderId !== "string" ||
      !/^[A-Za-z0-9@._-]{1,50}$/.test(orderId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid order ID." },
        { status: 400 }
      );
    }

    await connectDB();

    const payment = await Payment.findOne({ orderId, userId });

    if (!payment) {
      return NextResponse.json(
        { success: false, message: "Payment order not found." },
        { status: 404 }
      );
    }

    // Already fulfilled: never extend Premium a second time.
    if (payment.status === "success" && payment.fulfilled) {
      return NextResponse.json({
        success: true,
        message: "Premium membership is already active.",
        premiumUntil: payment.premiumUntilGranted,
      });
    }

    const statusBody = {
      mid: PAYTM.mid,
      orderId,
    };

    const signature = await generatePaytmSignature(statusBody);

    const response = await fetch(
      `${PAYTM.domain}/v3/order/status`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          body: statusBody,
          head: { signature },
        }),
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok || !result?.body || !result?.head?.signature) {
      console.error("PAYTM_STATUS_ERROR:", result);

      return NextResponse.json(
        { success: false, message: "Unable to verify payment with Paytm." },
        { status: 502 }
      );
    }

    const validSignature = await verifyPaytmSignature(
      result.body,
      result.head.signature
    );

    if (!validSignature) {
      console.error("PAYTM_INVALID_STATUS_SIGNATURE:", orderId);

      return NextResponse.json(
        { success: false, message: "Invalid payment verification response." },
        { status: 400 }
      );
    }

    const status = result.body.resultInfo?.resultStatus;

    if (status !== "TXN_SUCCESS") {
      if (status === "TXN_FAILURE") {
        await Payment.updateOne(
          { _id: payment._id, status: "pending" },
          { $set: { status: "failed" } }
        );
      }

      return NextResponse.json({
        success: false,
        pending: status === "PENDING",
        message:
          status === "PENDING"
            ? "Payment is still processing. Please check again shortly."
            : "Payment was not successful.",
      });
    }

    const verifiedAmount = Number(result.body.txnAmount);

    if (
      result.body.orderId !== orderId ||
      result.body.mid !== PAYTM.mid ||
      !Number.isFinite(verifiedAmount) ||
      verifiedAmount !== PREMIUM_PRICE ||
      payment.amount !== PREMIUM_PRICE ||
      payment.currency !== "INR"
    ) {
      console.error("PAYTM_PAYMENT_MISMATCH:", result.body);

      return NextResponse.json(
        { success: false, message: "Payment details do not match." },
        { status: 400 }
      );
    }

    const session = await mongoose.startSession();

    let grantedUntil: Date | null = null;

    try {
      await session.withTransaction(async () => {
        const currentPayment = await Payment.findOne({
          _id: payment._id,
          userId,
        }).session(session);

        if (!currentPayment) {
          throw new Error("Payment record not found.");
        }

        if (currentPayment.status === "success" && currentPayment.fulfilled) {
          grantedUntil = currentPayment.premiumUntilGranted || null;
          return;
        }

        const user = await User.findById(userId).session(session);

        if (!user) {
          throw new Error("User not found.");
        }

        const now = new Date();
        const currentPremiumUntil = user.premiumUntil
          ? new Date(user.premiumUntil)
          : null;

        const startDate =
          currentPremiumUntil && currentPremiumUntil > now
            ? currentPremiumUntil
            : now;

        grantedUntil = new Date(
          startDate.getTime() + PREMIUM_DAYS * 24 * 60 * 60 * 1000
        );

        user.premiumUntil = grantedUntil;
        await user.save({ session });

        currentPayment.status = "success";
        currentPayment.txnId = result.body.txnId;
        currentPayment.premiumUntilGranted = grantedUntil;
        currentPayment.fulfilled = true;

        await currentPayment.save({ session });
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      success: true,
      message: "Premium membership activated successfully!",
      premiumUntil: grantedUntil,
    });
  } catch (error) {
    console.error("PAYMENT_VERIFY_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify and activate Premium membership.",
      },
      { status: 500 }
    );
  }
}