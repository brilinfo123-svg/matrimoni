
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiCheck,
  FiArrowLeft,
  FiUnlock,
  FiStar,
  FiShield,
  FiClock,
  FiHeart,
  FiUsers,
} from "react-icons/fi";
import styles from "./contact-plans.module.scss";

type ContactBalance = {
  freeTotal: number;
  freeUsed: number;
  freeRemaining: number;
  contactCredits: number;
  premiumActive: boolean;
  premiumUntil: string | null;
  totalAvailable: number | "unlimited";
  unlockedCount: number;
};

const PREMIUM_PRICE = 250;
const PAYMENT_READY = false;

export default function ContactPlansPage() {
  const [balance, setBalance] = useState<ContactBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState("");

  async function loadBalance() {
    try {
      const response = await fetch("/api/contacts/balance", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load contact balance.");
      }

      setBalance(data.balance);
    } catch (err) {
      console.error("CONTACT_BALANCE_ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your contact balance."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBalance();
  }, []);

  async function handleActivate() {
    if (!PAYMENT_READY || activating) return;

    setActivating(true);
    setError("");

    try {
      const response = await fetch("/api/contacts/activate", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ plan: "monthly" }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to activate Premium.");
      }

      await loadBalance();
    } catch (err) {
      console.error("PREMIUM_ACTIVATION_ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setActivating(false);
    }
  }

  const premiumActive = Boolean(balance?.premiumActive);

  const availableContacts =
    balance?.totalAvailable === "unlimited" || premiumActive
      ? "Unlimited"
      : String(
          Number(balance?.freeRemaining ?? 0) +
            Number(balance?.contactCredits ?? 0)
        );

  const premiumExpiry = balance?.premiumUntil
    ? new Date(balance.premiumUntil).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link href="/profile" className={styles.backLink}>
          <FiArrowLeft />
          <span>Back to Profile</span>
        </Link>

        <header className={styles.header}>
          <span className={styles.eyebrow}>EVERMILAN MEMBERSHIP</span>
          <h1>Make meaningful connections</h1>
          <p>
            Unlock contact details and take the next step towards finding
            your perfect match.
          </p>
        </header>

        {balance && (
          <section className={styles.balanceCard}>
            <div className={styles.balanceContent}>
              <span className={styles.balanceLabel}>
                YOUR CONTACT BALANCE
              </span>

              <h2>
                {loading ? "Loading..." : availableContacts}
                <span>
                  {premiumActive ? " contact access" : " contacts available"}
                </span>
              </h2>

              <p>
                {premiumActive
                  ? "Your Premium membership gives you unlimited contact access."
                  : `${balance.freeRemaining} free unlocks and ${balance.contactCredits} contact credits remaining.`}
              </p>
            </div>

            <div className={styles.balanceIcon}>
              <FiUnlock />
            </div>
          </section>
        )}

        {premiumActive && (
          <section className={styles.activeNotice}>
            <span className={styles.activeIcon}>
              <FiCheck />
            </span>

            <div>
              <strong>Premium membership is active</strong>
              <p>
                {premiumExpiry
                  ? `Your unlimited contact access is available until ${premiumExpiry}.`
                  : "You currently have unlimited contact access."}
              </p>
            </div>
          </section>
        )}

        {error && (
          <div className={styles.errorMessage} role="alert">
            {error}
          </div>
        )}

        <section className={styles.membershipSection}>
          <div className={styles.sectionHeading}>
            <span className={styles.eyebrow}>SIMPLE. TRANSPARENT. PREMIUM.</span>
            <h2>One plan. More possibilities.</h2>
            <p>
              Everything you need to connect with compatible profiles.
            </p>
          </div>

          <article className={styles.premiumCard}>
            <div className={styles.cardTop}>
              <div className={styles.premiumIcon}>
                <FiStar />
              </div>

              <span className={styles.recommendedBadge}>
                <FiHeart />
                PREMIUM MEMBERSHIP
              </span>
            </div>

            <div className={styles.planIntro}>
              <h3>EverMilan Premium</h3>
              <p>
                Connect with potential matches without worrying about contact
                unlock limits.
              </p>
            </div>

            <div className={styles.priceArea}>
              <div className={styles.price}>
                <span className={styles.currency}>₹</span>
                {PREMIUM_PRICE}
              </div>
              <span className={styles.pricePeriod}>/ 30 days</span>
            </div>

            <div className={styles.planDivider} />

            <div className={styles.featuresHeading}>
              Premium benefits
            </div>

            <div className={styles.featureList}>
              <div className={styles.feature}>
                <span className={styles.checkIcon}><FiCheck /></span>
                <span>
                  <strong>Unlimited contact unlocks</strong>
                  <small>View contact details of profiles during your membership.</small>
                </span>
              </div>

              <div className={styles.feature}>
                <span className={styles.checkIcon}><FiCheck /></span>
                <span>
                  <strong>30 days of Premium access</strong>
                  <small>Enjoy unlimited contact access for the full period.</small>
                </span>
              </div>

              <div className={styles.feature}>
                <span className={styles.checkIcon}><FiCheck /></span>
                <span>
                  <strong>Your existing credits stay safe</strong>
                  <small>Unused contact credits remain available after Premium expires.</small>
                </span>
              </div>

              <div className={styles.feature}>
                <span className={styles.checkIcon}><FiCheck /></span>
                <span>
                  <strong>Previously unlocked profiles stay accessible</strong>
                  <small>No repeated charges for profiles you have already unlocked.</small>
                </span>
              </div>
            </div>

            <button
              type="button"
              className={styles.purchaseButton}
              disabled={!PAYMENT_READY || loading || activating || premiumActive}
              onClick={handleActivate}
            >
              {premiumActive
                ? "Premium Membership Active"
                : activating
                  ? "Please wait..."
                  : PAYMENT_READY
                    ? "Continue to Payment — ₹250"
                    : "Payment Setup Coming Soon"}
            </button>

            {!premiumActive && (
              <p className={styles.paymentNote}>
                <FiShield />
                Secure payment activation will be available after payment
                gateway integration.
              </p>
            )}
          </article>
        </section>

        <section className={styles.freePlan}>
          <div className={styles.freeIcon}>
            <FiShield />
          </div>

          <div className={styles.freeContent}>
            <h3>Free membership is still available</h3>
            <p>
              Every new member gets 2 free contact unlocks. No payment is
              required to use your free unlocks.
            </p>
          </div>

          <span className={styles.freeTag}>FREE</span>
        </section>

        <section className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <FiClock />
            <div>
              <strong>30-day validity</strong>
              <p>Premium access lasts 30 days.</p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <FiUsers />
            <div>
              <strong>No repeated unlock charges</strong>
              <p>Already unlocked profiles remain accessible.</p>
            </div>
          </div>
        </section>

        <p className={styles.footerNote}>
          Your free unlocks and contact credits are separate from Premium.
          Premium provides unlimited contact access while it is active.
        </p>
      </div>
    </main>
  );
}
