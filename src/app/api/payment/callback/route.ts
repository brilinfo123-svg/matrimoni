import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Payment from "@/models/Payment";
import User from "@/models/User";
import {
  PAYTM,
  verifyPaytmSignature,
  generatePaytmSignature,
} from "@/lib/paytm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREMIUM_DAYS = 30;

async function processPayment(request: NextRequest) {
  try {
    const formData = await request.formData();

    const params: Record<string, string> = {};

    formData.forEach((value, key) => {
      params[key] = String(value);
    });

    const checksum = params.CHECKSUMHASH;
    const orderId = params.ORDERID;

    if (!checksum || !orderId) {
      return NextResponse.redirect(
        new URL("/search?payment=invalid", request.url)
      );
    }

    // Verify Paytm callback checksum.
    const callbackParams = { ...params };
    delete callbackParams.CHECKSUMHASH;

    const callbackValid = await verifyPaytmSignature(
      callbackParams,
      checksum
    );

    if (!callbackValid) {
      console.error("PAYTM_CALLBACK_INVALID_CHECKSUM", orderId);

      return NextResponse.redirect(
        new URL("/search?payment=verification_failed", request.url)
      );
    }

    await connectDB();

    const payment = await Payment.findOne({ orderId });

    if (!payment) {
      return NextResponse.redirect(
        new URL("/search?payment=not_found", request.url)
      );
    }

    // Idempotency: do not grant Premium twice.
    if (payment.fulfilled && payment.status === "success") {
      return NextResponse.redirect(
        new URL("/search?payment=success", request.url)
      );
    }

    // Verify final status directly with Paytm.
    const statusBody = {
      mid: PAYTM.mid,
      orderId,
    };

    const statusSignature =
      await generatePaytmSignature(statusBody);

    const statusResponse = await fetch(
      `${PAYTM.domain}/v3/order/status`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          body: statusBody,
          head: {
            signature: statusSignature,
          },
        }),
        cache: "no-store",
      }
    );

    const statusResult = await statusResponse.json();

    if (!statusResponse.ok) {
      console.error("PAYTM_STATUS_API_ERROR:", statusResult);

      return NextResponse.redirect(
        new URL("/search?payment=pending", request.url)
      );
    }

    const result = statusResult?.body;

    const successful =
      result?.resultInfo?.resultStatus === "TXN_SUCCESS";

    const amountMatches =
      Number(result?.txnAmount) === payment.amount;

    const orderMatches = result?.orderId === payment.orderId;

    const midMatches = result?.mid === PAYTM.mid;

    if (!successful || !amountMatches || !orderMatches || !midMatches) {
      if (result?.resultInfo?.resultStatus === "TXN_FAILURE") {
        await Payment.updateOne(
          { _id: payment._id, fulfilled: false },
          { $set: { status: "failed" } }
        );

        return NextResponse.redirect(
          new URL("/search?payment=failed", request.url)
        );
      }

      return NextResponse.redirect(
        new URL("/search?payment=pending", request.url)
      );
    }

    // Claim payment once, preventing duplicate Premium grants.
    const claimedPayment = await Payment.findOneAndUpdate(
      {
        _id: payment._id,
        status: "pending",
        fulfilled: false,
      },
      {
        $set: {
          status: "success",
          fulfilled: true,
          txnId: result.txnId,
        },
      },
      { returnDocument: "after" }
    );

    if (!claimedPayment) {
      return NextResponse.redirect(
        new URL("/search?payment=success", request.url)
      );
    }

    const user = await User.findById(payment.userId);

    if (!user) {
      // Keep the payment record for manual reconciliation.
      console.error("PAYMENT_USER_NOT_FOUND:", payment.userId);

      return NextResponse.redirect(
        new URL("/search?payment=verification_failed", request.url)
      );
    }

    const now = new Date();

    const currentPremiumEnd =
      user.premiumUntil && user.premiumUntil > now
        ? user.premiumUntil
        : now;

    const premiumUntil = new Date(currentPremiumEnd);
    premiumUntil.setDate(premiumUntil.getDate() + PREMIUM_DAYS);

    user.premiumUntil = premiumUntil;
    await user.save();

    await Payment.updateOne(
      { _id: payment._id },
      { $set: { premiumUntilGranted: premiumUntil } }
    );

    return NextResponse.redirect(
      new URL("/search?payment=success", request.url)
    );
  } catch (error) {
    console.error("PAYTM_CALLBACK_ERROR:", error);

    return NextResponse.redirect(
      new URL("/search?payment=pending", request.url)
    );
  }
}

export async function POST(request: NextRequest) {
  return processPayment(request);
}