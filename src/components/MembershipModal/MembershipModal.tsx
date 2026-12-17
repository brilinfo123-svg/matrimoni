"use client";

import Image from "next/image";
import { FiCheck, FiShield, FiX } from "react-icons/fi";

import styles from "./membershipModal.module.scss";

type MembershipModalProps = {
  isOpen: boolean;
  gender: string;
  loading?: boolean;
  onClose: () => void;
  onBuy: () => void;
};

export default function MembershipModal({
  isOpen,
  gender,
  loading = false,
  onClose,
  onBuy,
}: MembershipModalProps) {
  if (!isOpen) return null;

  const normalizedGender = gender?.toLowerCase().trim();

  const isMale = ["male", "man"].includes(normalizedGender);
  const isFemale = ["female", "woman"].includes(normalizedGender);

  const oppositeGenderImage = isMale
    ? "/public/images/girlsGroup.jpg"
    : isFemale
      ? "/public/images/Boys_Group.jpg"
      : null;

  const handleClose = () => {
    if (!loading) onClose();
  };

  return (
    <div className={styles.membershipModalContainer}>
      <div
        className={styles.membershipOverlay}
        onClick={handleClose}
      >
        <div
          className={styles.membershipModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="membershipTitle"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className={styles.membershipClose}
            onClick={handleClose}
            disabled={loading}
            aria-label="Close membership"
          >
            <FiX />
          </button>

          {/* OPPOSITE GENDER IMAGES */}
          {oppositeGenderImage && (
            <div className={styles.membershipGenderImages}>
              <Image
                src={oppositeGenderImage}
                alt={isMale ? "Indian women profiles" : "Indian men profiles"}
                width={230}
                height={230}
                priority
              />
            </div>
          )}

          {/* MEMBERSHIP HEADER */}
          <div className={styles.membershipHeader}>
            <h2 className={styles.MainTitle} id="membershipTitle">
              Become <span>Premium</span> Member
            </h2>
          </div>

          {/* PREMIUM PLAN */}
          <div className={styles.membershipPremiumCard}>
            <div className={styles.membershipPrice}>
              <strong>₹250</strong>
              <span>Per Month</span>
            </div>

            <div className={styles.membershipDivider} />

            <ul className={styles.membershipBenefits}>
              <li>
                <FiCheck />
                <span>Unlimited contact unlocks</span>
              </li>

              <li>
                <FiCheck />
                <span>View mobile numbers of available profiles</span>
              </li>

              <li>
                <FiCheck />
                <span>30 days of Premium access</span>
              </li>

              <li>
                <FiCheck />
                <span>Secure and privacy-controlled access</span>
              </li>
            </ul>

            <button
              type="button"
              className={styles.membershipBuyButton}
              onClick={onBuy}
              disabled
            >
              {loading ? "Processing..." : "Buy Premium is Coming Soon"}
            </button>

            <p className={styles.membershipPaymentNote}>
              Secure payment powered by Paytm.
            </p>
          </div>

          {/* FOOTER */}
          <div className={styles.membershipFooter}>
            <FiShield />
            <span>Your privacy matters to us.</span>
          </div>
        </div>
      </div>
    </div>
  );
}