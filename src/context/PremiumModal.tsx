
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";

type PremiumModalContextType = {
  openPremiumModal: () => void;
  closePremiumModal: () => void;
  isPremiumModalOpen: boolean;
};

const PremiumModalContext =
  createContext<PremiumModalContextType | undefined>(undefined);

export function PremiumModalProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);

  const openPremiumModal = useCallback(() => {
    setIsPremiumModalOpen(true);
  }, []);

  const closePremiumModal = useCallback(() => {
    setIsPremiumModalOpen(false);
  }, []);

  useEffect(() => {
    if (!isPremiumModalOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePremiumModal();
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isPremiumModalOpen, closePremiumModal]);

  return (
    <PremiumModalContext.Provider
      value={{
        openPremiumModal,
        closePremiumModal,
        isPremiumModalOpen,
      }}
    >
      {children}
      <PremiumModal />
    </PremiumModalContext.Provider>
  );
}

export function usePremiumModal() {
  const context = useContext(PremiumModalContext);

  if (!context) {
    throw new Error(
      "usePremiumModal must be used inside PremiumModalProvider"
    );
  }

  return context;
}

function PremiumModal() {
  const { isPremiumModalOpen, closePremiumModal } =
    usePremiumModal();

  if (!isPremiumModalOpen) return null;

  return (
    <div
      className="premiumModalOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closePremiumModal();
        }
      }}
    >
      <div
        className="premiumModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="premiumModalTitle"
      >
        <button
          type="button"
          className="premiumModalClose"
          onClick={closePremiumModal}
          aria-label="Close premium modal"
        >
          ×
        </button>

        <div className="premiumModalIcon">👑</div>

        <span className="premiumModalBadge">
          EXCLUSIVE MEMBERSHIP
        </span>

        <h2 id="premiumModalTitle">
          Become a Premium Member
        </h2>

        <p className="premiumModalDescription">
          Unlock more possibilities and connect with your perfect
          life partner with EverMilan Premium.
        </p>

        <div className="premiumModalPrice">
          <span className="premiumCurrency">₹</span>
          <strong>100</strong>
          <span className="premiumDuration">/ 30 days</span>
        </div>

        <div className="premiumModalFeatures">
          <div>
            <span className="premiumCheck">✓</span>
            Unlimited contact access
          </div>
          <div>
            <span className="premiumCheck">✓</span>
            Connect with more profiles
          </div>
          <div>
            <span className="premiumCheck">✓</span>
            Premium membership for 30 days
          </div>
          <div>
            <span className="premiumCheck">✓</span>
            Better matchmaking experience
          </div>
        </div>

        <button
          type="button"
          className="premiumModalButton"
          onClick={() => {
            closePremiumModal();
            // Connect your payment checkout here.
          }}
        >
          Get Premium Membership
          <span>→</span>
        </button>

        <p className="premiumModalNote">
          Secure payment • 30-day membership
        </p>
      </div>
    </div>
  );
}