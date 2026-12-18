
import PaytmChecksum from "paytmchecksum";

function getPaytmConfig() {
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

  return {
    mid,
    website,
    merchantKey,
    environment,
    domain:
      environment === "production"
        ? "https://secure.paytmpayments.com"
        : "https://securestage.paytmpayments.com",
  };
}

// Lazy configuration: evaluated only when payment functions execute.
export const PAYTM = {
  get mid() {
    return getPaytmConfig().mid;
  },

  get website() {
    return getPaytmConfig().website;
  },

  get merchantKey() {
    return getPaytmConfig().merchantKey;
  },

  get environment() {
    return getPaytmConfig().environment;
  },

  get domain() {
    return getPaytmConfig().domain;
  },
};

export async function generatePaytmSignature(body: object) {
  const config = getPaytmConfig();

  return PaytmChecksum.generateSignature(
    JSON.stringify(body),
    config.merchantKey
  );
}

export async function verifyPaytmSignature(
  body: object,
  signature: string
) {
  const config = getPaytmConfig();

  return PaytmChecksum.verifySignature(
    JSON.stringify(body),
    config.merchantKey,
    signature
  );
}
