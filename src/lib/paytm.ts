
import PaytmChecksum from "paytmchecksum";

const mid = process.env.PAYTM_MID;
const merchantKey = process.env.PAYTM_MERCHANT_KEY;
const website = process.env.PAYTM_WEBSITE;
const environment = process.env.PAYTM_ENV || "staging";

if (!mid || !merchantKey || !website) {
  throw new Error("Paytm environment variables are missing.");
}

if (!["staging", "production"].includes(environment)) {
  throw new Error("Invalid PAYTM_ENV configuration.");
}

export const PAYTM = {
  mid,
  website,
  merchantKey,
  environment,
  domain:
    environment === "production"
      ? "https://secure.paytmpayments.com"
      : "https://securestage.paytmpayments.com",
};

export async function generatePaytmSignature(body: object) {
  return PaytmChecksum.generateSignature(
    JSON.stringify(body),
    PAYTM.merchantKey
  );
}

export async function verifyPaytmSignature(
    body: object,
    signature: string
  ) {
    return PaytmChecksum.verifySignature(
      JSON.stringify(body),
      PAYTM.merchantKey,
      signature
    );
  }

// console.log("PAYTM MID loaded:", !!process.env.PAYTM_MID);
// console.log("PAYTM WEBSITE:", process.env.PAYTM_WEBSITE);
// console.log("PAYTM ENV:", process.env.PAYTM_ENV);