
import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowLeft,
  FiShield,
  FiRefreshCw,
  FiClock,
  FiAlertCircle,
  FiCheck,
  FiCreditCard,
  FiLock,
} from "react-icons/fi";

import styles from "./refund.module.scss";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | EverMilan",
  description:
    "Read EverMilan's Monthly Premium membership refund, cancellation and payment policy.",
};

const refundPoints = [
  "Premium benefits begin after successful payment verification and activation.",
  "Once membership has been activated and used, payments are generally non-refundable, except for duplicate charges, verified service failures or where required by applicable law.",
  "If you have paid but Premium has not been activated due to a technical issue, contact our support team.",
  "Every Premium purchase is valid for 30 days and does not automatically renew.",
];

const paymentPoints = [
  "Duplicate successful payments will be reviewed for a refund of the extra payment.",
  "If a payment fails but money is deducted, the amount may be automatically reversed by your bank or payment provider.",
  "If the amount is not reversed, contact us with your payment details so we can investigate.",
];

export default function RefundPolicyPage() {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link href="/" className={styles.backLink}>
          <FiArrowLeft />
          Back to Home
        </Link>

        <section className={styles.hero}>

          <h1>Refund & Cancellation Policy</h1>

          <p>
            Your trust matters to us. Please read our policy to understand
            how payments, cancellations and refund requests are handled
            when using EverMilan.
          </p>
        </section>

        <section className={styles.introCard}>
          <FiAlertCircle className={styles.introIcon} />

          <div>
            <h2>Our commitment</h2>
            <p>
              EverMilan aims to provide a transparent and reliable
              experience. If you experience a payment problem or believe
              you have been charged incorrectly, please contact us so
              we can review your request.
            </p>
          </div>
        </section>

        <div className={styles.content}>
          {/* 01 - Premium membership */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>01</span>

            <div className={styles.sectionBody}>
              <h2>Digital Services & Premium Membership</h2>

              <p>
                EverMilan offers a Monthly Premium digital membership
                that allows registered members to access additional
                matrimonial profile contact details.
              </p>

              <div className={styles.membershipCard}>
                <div className={styles.membershipPrice}>
                  <span className={styles.priceLabel}>MONTHLY PREMIUM</span>

                  <div className={styles.price}>
                    <span>₹</span>250
                  </div>

                  <span className={styles.priceDuration}>
                    / 30 days
                  </span>

                  <div className={styles.oneTimeBadge}>
                    <FiCheck />
                    One-time payment
                  </div>
                </div>

                <div className={styles.membershipDetails}>
                  <span className={styles.premiumLabel}>
                    <FiShield />
                    EVERMILAN PREMIUM
                  </span>

                  <h3>Connect without limits</h3>

                  <p>
                    Enjoy unlimited contact unlocks and explore
                    matrimonial profiles with Premium access.
                  </p>

                  <ul className={styles.featureList}>
                    <li>
                      <FiCheck />
                      Unlimited contact unlocks
                    </li>
                    <li>
                      <FiCheck />
                      Access to contact details
                    </li>
                    <li>
                      <FiCheck />
                      30 days of Premium benefits
                    </li>
                    <li>
                      <FiCheck />
                      Secure online payment
                    </li>
                  </ul>

                  <div className={styles.membershipNote}>
                    <FiLock />
                    <span>
                      Benefits are activated after successful payment
                      verification.
                    </span>
                  </div>
                </div>
              </div>

              <p className={styles.afterPlanText}>
                This is a digital service. Premium benefits are made
                available to your account after successful payment
                verification.
              </p>
            </div>
          </section>

          {/* 02 - Premium refunds */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>02</span>

            <div className={styles.sectionBody}>
              <h2>Monthly Premium Refunds</h2>

              <p>
                Monthly Premium provides unlimited contact unlocks
                for 30 days from the date of activation.
              </p>

              <ul>
                {refundPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* 03 - Failed payments */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>03</span>

            <div className={styles.sectionBody}>
              <h2>Duplicate & Failed Payments</h2>

              <p>
                If your account is charged more than once for the same
                purchase, or money is deducted but the order is not
                completed, please contact us.
              </p>

              <ul>
                {paymentPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* 04 - Refund request */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>04</span>

            <div className={styles.sectionBody}>
              <h2>How to Request a Refund</h2>

              <p>
                To request a refund or report a payment issue, contact
                our support team through our Contact Us page.
              </p>

              <div className={styles.requestCard}>
                <div className={styles.requestIcon}>
                  <FiCreditCard />
                </div>

                <div className={styles.requestContent}>
                  <h3>Need help with a payment?</h3>
                  <p>
                    Share your registered email address and payment
                    transaction details so our team can review your
                    request.
                  </p>

                  <Link href="/contact" className={styles.contactButton}>
                    Contact Support
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* 05 - Processing */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>05</span>

            <div className={styles.sectionBody}>
              <h2>Refund Review & Processing Time</h2>

              <p>
                We will review refund requests and may ask for additional
                information to verify the transaction.
              </p>

              <div className={styles.infoRow}>
                <FiClock />

                <p>
                  Once a refund is approved, it will be initiated through
                  the original payment method wherever possible. The time
                  taken for the amount to appear in your account depends
                  on your bank and payment provider.
                </p>
              </div>

              <p>
                Submitting a refund request does not automatically mean
                that the request has been approved.
              </p>
            </div>
          </section>

          {/* 06 - Cancellation */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>06</span>

            <div className={styles.sectionBody}>
              <h2>Cancellation Policy</h2>

              <p>
                Monthly Premium is a one-time digital purchase valid
                for 30 days. There is no automatic renewal under the
                current plan.
              </p>

              <p>
                You may stop using the service at any time. However,
                choosing not to use an already purchased service does
                not automatically qualify a payment for a refund.
                Refund eligibility is governed by the terms above
                and applicable law.
              </p>
            </div>
          </section>

          {/* 07 - Updates */}
          <section className={styles.policySection}>
            <span className={styles.sectionNumber}>07</span>

            <div className={styles.sectionBody}>
              <h2>Policy Updates</h2>

              <p>
                EverMilan may update this Refund & Cancellation Policy
                when our services, payment processes or legal
                requirements change. The latest version will be
                published on this page with its updated date.
              </p>
            </div>
          </section>
        </div>

        <section className={styles.footerCard}>
          <div className={styles.footerIcon}>
            <FiRefreshCw />
          </div>

          <h2>Need help with a payment?</h2>

          <p>
            If you have questions about a transaction, refund or
            membership, our support team is here to help.
          </p>

          <Link href="/contact" className={styles.footerButton}>
            Get in Touch
          </Link>
        </section>
      </div>
    </main>
  );
}
