import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { connectDB } from "@/lib/mongodb";
import { getContactUserId } from "@/lib/contact-auth";
import Payment from "@/models/Payment";
import { PAYTM, generatePaytmSignature } from "@/lib/paytm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREMIUM_PRICE = 250;

export async function POST(_request: NextRequest) {
  try {
    const userId = await getContactUserId();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please login to continue." },
        { status: 401 }
      );
    }

    await connectDB();

    const orderId = `EM${Date.now()}${randomUUID()
      .replace(/-/g, "")
      .slice(0, 8)}`;

    const payment = await Payment.create({
      userId,
      orderId,
      amount: PREMIUM_PRICE,
      currency: "INR",
      plan: "monthly",
      status: "pending",
      fulfilled: false,
    });

    const body = {
      requestType: "Payment",
      mid: PAYTM.mid,
      websiteName: PAYTM.website,
      orderId,
    //   callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/payment/callback`,
      txnAmount: {
        value: PREMIUM_PRICE.toFixed(2),
        currency: "INR",
      },
      userInfo: {
        custId: userId,
      },
    };

    const signature = await generatePaytmSignature(body);
    console.log("PAYTM REQUEST DEBUG:", {
        domain: PAYTM.domain,
        mid: `${PAYTM.mid.slice(0, 4)}...${PAYTM.mid.slice(-4)}`,
        website: PAYTM.website,
        environment: PAYTM.environment,
        orderId,
        amount: body.txnAmount.value,
        // callbackUrl: body.callbackUrl,
        signatureGenerated: !!signature,
        signatureLength: signature.length,
      });
    const response = await fetch(
      `${PAYTM.domain}/theia/api/v1/initiateTransaction?mid=${encodeURIComponent(
        PAYTM.mid
      )}&orderId=${encodeURIComponent(orderId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          body,
          head: { signature },
        }),
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok || !result?.body?.txnToken) {
      await Payment.updateOne(
        { _id: payment._id, status: "pending" },
        { $set: { status: "failed" } }
      );

      console.error("PAYTM_INITIATE_ERROR:", result);

      return NextResponse.json(
        {
          success: false,
          message:
            result?.body?.resultInfo?.resultMsg ||
            "Unable to initiate Paytm payment.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      orderId,
      txnToken: result.body.txnToken,
      amount: PREMIUM_PRICE.toFixed(2),
      mid: PAYTM.mid,
      environment: PAYTM.environment,
      paymentDomain: PAYTM.domain,
    });
  } catch (error) {
    console.error("PAYMENT_CREATE_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to create payment." },
      { status: 500 }
    );
  }
}