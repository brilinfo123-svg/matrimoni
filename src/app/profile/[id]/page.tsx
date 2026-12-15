
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFavorites } from "@/components/FavoritesProvider/FavoritesProvider";
import {
  FiArrowLeft,
  FiBriefcase,
  FiCheck,
  FiChevronRight,
  FiFlag,
  FiHeart,
  FiHome,
  FiImage,
  FiLock,
  FiMapPin,
  FiMoreHorizontal,
  FiPhone,
  FiShield,
  FiUser,
  FiMessageCircle,
  FiX,
} from "react-icons/fi";

import styles from "./profile.module.scss";
import ProfileSkeleton from "@/components/ProfileSkeleton/ProfileSkeleton";

type Profile = {
  aboutYourself: string;
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  mobile: string;
  isMobileVisible: boolean;
  age: number | null;
  dateOfBirth: string | null;
  gender: string;
  profileFor: string;
  city: string;
  state: string;
  location: string;
  religion: string;
  cast: string;
  motherTongue: string;
  maritalStatus: string;
  education: string;
  college: string;
  profession: string;
  company: string;
  income: string;
  fatherOccupation: string;
  motherOccupation: string;
  diet: string;
  smoking: string;
  drinking: string;
  partnerAgeMin: string;
  partnerAgeMax: string;
  partnerState: string;
  partnerCity: string;
  partnerReligion: string;
  partnerCast: string;
  partnerEducation: string;
  partnerProfession: string;
  partnerMaritalStatus: string;
  photos: string[];
  initials: string;
  verified: boolean;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  isProfileComplete: boolean;
};

function displayValue(value: string | number | null | undefined) {
  return value === null || value === undefined || value === ""
    ? "Not added"
    : String(value);
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div className={styles.detailItem}>
      <span>{label}</span>
      <strong>{displayValue(value)}</strong>
    </div>
  );
}

function SectionHeader({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <div className={styles.sectionHeader}>
      <div className={styles.sectionTitle}>
        <span className={styles.sectionIcon}>{icon}</span>
        <h2>{title}</h2>
      </div>
    </div>
  );
}
function getAge(user: any): number | null {
  if (typeof user?.age === "number" && user.age > 0) {
    return user.age;
  }

  if (!user?.dateOfBirth) return null;

  const dob = new Date(user.dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();

  const birthdayPending =
    today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() &&
      today.getDate() < dob.getDate());

  if (birthdayPending) age--;

  return age > 0 ? age : null;
}

function normalizeMatchValue(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function isPreferenceSet(value: unknown): boolean {
  const normalized = normalizeMatchValue(value);

  return (
    normalized !== "" &&
    ![
      "all",
      "any",
      "no preference",
      "doesn't matter",
      "does not matter",
      "not specified",
      "not added",
    ].includes(normalized)
  );
}

function textMatches(preference: unknown, actual: unknown): boolean {
  if (!isPreferenceSet(preference)) return false;

  const expected = normalizeMatchValue(preference);
  const actualValue = normalizeMatchValue(actual);

  if (!actualValue || actualValue === "not added") return false;

  return (
    expected === actualValue ||
    expected.includes(actualValue) ||
    actualValue.includes(expected)
  );
}

function calculatePreferenceScore(
  preferences: any,
  candidate: any
): number | null {
  if (!preferences || !candidate) return null;

  let earned = 0;
  let possible = 0;

  const candidateAge = getAge(candidate);

  const minAge = Number(preferences.partnerAgeMin);
  const maxAge = Number(preferences.partnerAgeMax);

  const hasMinAge =
    preferences.partnerAgeMin !== "" &&
    preferences.partnerAgeMin !== null &&
    preferences.partnerAgeMin !== undefined &&
    Number.isFinite(minAge);

  const hasMaxAge =
    preferences.partnerAgeMax !== "" &&
    preferences.partnerAgeMax !== null &&
    preferences.partnerAgeMax !== undefined &&
    Number.isFinite(maxAge);

  if (hasMinAge || hasMaxAge) {
    possible += 30;

    if (candidateAge !== null) {
      const meetsMin = !hasMinAge || candidateAge >= minAge;
      const meetsMax = !hasMaxAge || candidateAge <= maxAge;

      if (meetsMin && meetsMax) earned += 30;
    }
  }

  const checks = [
    { preference: "partnerState", candidate: "state", weight: 15 },
    { preference: "partnerCity", candidate: "city", weight: 10 },
    { preference: "partnerReligion", candidate: "religion", weight: 10 },
    { preference: "partnerCast", candidate: "cast", weight: 5 },
    { preference: "partnerEducation", candidate: "education", weight: 10 },
    { preference: "partnerProfession", candidate: "profession", weight: 10 },
    {
      preference: "partnerMaritalStatus",
      candidate: "maritalStatus",
      weight: 5,
    },
  ];

  checks.forEach(({ preference, candidate: candidateField, weight }) => {
    const expected = preferences[preference];

    if (!isPreferenceSet(expected)) return;

    possible += weight;

    if (textMatches(expected, candidate[candidateField])) {
      earned += weight;
    }
  });

  if (possible === 0) return null;

  return Math.round((earned / possible) * 100);
}

function calculateMutualCompatibility(
  currentUser: any,
  viewedProfile: any
): number | null {
  if (!currentUser || !viewedProfile) return null;

  // Logged-in user's preferences against viewed profile.
  const firstScore = calculatePreferenceScore(
    currentUser,
    viewedProfile
  );

  // Viewed profile's preferences against logged-in user.
  const secondScore = calculatePreferenceScore(
    viewedProfile,
    currentUser
  );

  if (firstScore === null || secondScore === null) {
    return null;
  }

  return Math.round((firstScore + secondScore) / 2);
}
export default function UserProfilePage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [interestSent, setInterestSent] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [contactUnlocked, setContactUnlocked] = useState(false);
  const [contactMobile, setContactMobile] = useState("");
  const [unlockingContact, setUnlockingContact] = useState(false);
  const [contactDialog, setContactDialog] = useState(false);
  const [contactError, setContactError] = useState("");
    const { isFavorite, toggleFavorite } = useFavorites();
  const isShortlisted = id ? isFavorite(id) : false;

  const [safetyLoading, setSafetyLoading] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [reportDialog, setReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [feedbackDialog, setFeedbackDialog] = useState({
    open: false,
    title: "",
    message: "",
    type: "success" as "success" | "error",
  });

  const handleFavoriteToggle = async () => {
    if (!id || favoriteLoading) return;

    try {
      setFavoriteLoading(true);
      await toggleFavorite(id);
    } catch (error) {
      console.error("PROFILE_FAVORITE_ERROR:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Unable to update favorites. Please try again."
      );
    } finally {
      setFavoriteLoading(false);
    }
  };
  const handleReportSubmit = async () => {
    if (!reportReason || safetyLoading) return;
  
    try {
      setSafetyLoading(true);
  
      const response = await fetch(`/api/users/${id}/safety`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "report",
          reason: reportReason,
          details: reportDetails.trim(),
        }),
      });
  
      const data = await response.json();
  
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to submit report.");
      }
  
      setHasReported(true);
      setReportDialog(false);
      setReportReason("");
      setReportDetails("");
  
      setFeedbackDialog({
        open: true,
        title: "Report Submitted",
        message:
          data.message ||
          "Thank you for helping keep EverMilan safe. Our team will review your report.",
        type: "success",
      });
    } catch (error) {
      setFeedbackDialog({
        open: true,
        title: "Unable to Submit Report",
        message:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        type: "error",
      });
    } finally {
      setSafetyLoading(false);
    }
  };
  
  const handleContactClick = async () => {
    if (!id || unlockingContact) return;

    // Already unlocked: directly open dialog.
    if (contactUnlocked && contactMobile) {
      setContactDialog(true);
      return;
    }

    setContactError("");
    setUnlockingContact(true);

    let successfulUnlock = false;
    let unlockStartedAt = 0;

    try {
      const response = await fetch("/api/contacts/unlock", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profileId: id,
        }),
      });

      const data = await response.json();

      if (response.status === 402) {
        window.location.href = "/contact-plans";
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to unlock this contact."
        );
      }

      const mobile = String(
        data.profile?.mobile || data.mobile || ""
      ).replace(/\D/g, "");

      if (!mobile) {
        throw new Error(
          "Mobile number was not returned by the API."
        );
      }

      successfulUnlock = true;
      unlockStartedAt = Date.now();

      setContactMobile(mobile);
      setContactUnlocked(true);
    } catch (error) {
      console.error("CONTACT_UNLOCK_ERROR:", error);

      setContactError(
        error instanceof Error
          ? error.message
          : "Unable to unlock contact."
      );
    } finally {
      if (successfulUnlock) {
        const elapsed = Date.now() - unlockStartedAt;
        const remaining = Math.max(0, 2000 - elapsed);

        await new Promise((resolve) =>
          setTimeout(resolve, remaining)
        );

        setContactDialog(true);
      }

      setUnlockingContact(false);
    }
  };
  useEffect(() => {
    if (!id) return;
  
    let mounted = true;
  
    async function loadSafetyStatus() {
      try {
        const response = await fetch(`/api/users/${id}/safety`, {
          credentials: "include",
          cache: "no-store",
        });
  
        const data = await response.json();
  
        if (!response.ok || !data.success || !mounted) return;
  
        setHasReported(Boolean(data.hasReported));
      } catch (error) {
        console.error("SAFETY_STATUS_ERROR:", error);
      }
    }
  
    void loadSafetyStatus();
  
    return () => {
      mounted = false;
    };
  }, [id]);
useEffect(() => {
  if (!id) return;

  let mounted = true;

  async function checkUnlockedContact() {
    try {
      const response = await fetch("/api/contacts/unlocked", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) return;

      const profiles = Array.isArray(data.profiles)
        ? data.profiles
        : [];

      const unlockedProfile = profiles.find(
        (item: any) =>
          String(item.id || item._id || item.profileId) === id
      );

      const mobile = String(
        unlockedProfile?.mobile || ""
      ).replace(/\D/g, "");

      if (mounted && unlockedProfile && mobile) {
        setContactUnlocked(true);
        setContactMobile(mobile);
      }
    } catch (error) {
      console.error("UNLOCKED_CONTACT_CHECK_ERROR:", error);
    }
  }

  void checkUnlockedContact();

  return () => {
    mounted = false;
  };
}, [id]);
useEffect(() => {
  let mounted = true;

  async function fetchCurrentUser() {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) return;

      const user = data.user || data.profile || data;

      if (mounted && user) {
        setCurrentUser(user);
      }
    } catch (error) {
      console.error("CURRENT_USER_FETCH_ERROR:", error);
    }
  }

  void fetchCurrentUser();

  return () => {
    mounted = false;
  };
}, []);
  useEffect(() => {
    if (!id) return;

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/users/${id}`, {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Profile not found");
        }

        setProfile(data.user);
      } catch (err) {
        console.error("Profile fetch error:", err);
        setError(
          err instanceof Error ? err.message : "Unable to load profile"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [id]);

  useEffect(() => {
    if (lightboxIndex === null || !profile?.photos?.length) return;
  
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxIndex(null);
      }
  
      if (event.key === "ArrowRight") {
        setLightboxIndex((current) =>
          current === null
            ? null
            : (current + 1) % profile.photos.length
        );
      }
  
      if (event.key === "ArrowLeft") {
        setLightboxIndex((current) =>
          current === null
            ? null
            : (current - 1 + profile.photos.length) % profile.photos.length
        );
      }
    };
  
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
  
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex, profile]);
  
  const primaryPhoto = useMemo(
    () => profile?.photos?.[0] || null,
    [profile]
  );
  const compatibilityScore = useMemo(() => {
    if (!currentUser || !profile) return null;
  
    return calculateMutualCompatibility(currentUser, profile);
  }, [currentUser, profile]);
  if (loading) return <ProfileSkeleton />;

  if (error || !profile) {
    return (
      <div className={styles.page}>
        <div className={styles.backgroundGlow} />
        <div className={styles.backgroundGlowTwo} />

        <div className="container">
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>
              <FiUser />
            </div>

            <h1>Profile not found</h1>
            <p>{error || "This profile could not be found."}</p>

            <Link href="/search" className={styles.backButton}>
              <FiArrowLeft />
              <span>Back to discover</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const phone = profile.isMobileVisible ? profile.mobile : "";

  const aboutText = [
    profile.profession && `Works as ${profile.profession}`,
    profile.education && `has studied ${profile.education}`,
    profile.city && `and is based in ${profile.city}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className={styles.page}>
      <div className={styles.backgroundGlow} />
      <div className={styles.backgroundGlowTwo} />

      <div className="container">
        {/* TOP BAR */}
        <div className={styles.topBar}>
          <Link href="/search" className={styles.backButton}>
            <FiArrowLeft aria-hidden="true" />
            <span>Back to discover</span>
          </Link>

          <aside className={styles.sidebar}>
            {/* VERIFICATION */}
            {/* <section className={styles.sideCard}>
              <div className={styles.sideIcon}>
                <FiShield />
              </div>
              <span className={styles.sideEyebrow}>Profile verification</span>
              <h2>Verification status</h2>
              <p>Verification information for this profile.</p>

              <div className={styles.verificationList}>
                <div className={profile.isEmailVerified ? "" : styles.notVerified}>
                  <span><FiCheck /></span>
                  <strong>Email {profile.isEmailVerified ? "verified" : "verified"}</strong>
                </div>

                <div className={profile.isMobileVerified ? "" : styles.notVerified}>
                  <span><FiCheck /></span>
                  <strong>Mobile {profile.isMobileVerified ? "verified" : "verified"}</strong>
                </div>

                <div className={profile.isProfileComplete ? "" : styles.notVerified}>
                  <span><FiShield /></span>
                  <strong>Profile {profile.isProfileComplete ? "complete" : "incomplete"}</strong>
                </div>
              </div>
            </section> */}

            {/* REPORT / BLOCK */}
            <section className={styles.reportCard}>
              <button
                type="button"
                onClick={() => setReportDialog(true)}
                disabled={hasReported || safetyLoading}
              >
                <FiFlag />
                <span>
                  {hasReported ? "Profile reported" : "Report this profile"}
                </span>
                {hasReported && <FiCheck />}
              </button>
            </section>
          </aside>
        </div>

        {/* PROFILE HERO */}
        <section className={styles.profileHero}>
          <div className={styles.photoSection}>
          <div className={styles.profilePhoto}>
            {profile.photos?.length > 0 ? (
              <button
                type="button"
                className={styles.profilePhotoButton}
                onClick={() => setLightboxIndex(0)}
                aria-label="View profile photo in full screen"
              >
                <img
                  src={profile.photos[0]}
                  alt={`${profile.name} profile`}
                  className={styles.profilePhotoImage}
                />
                <span className={styles.photoZoomHint}>
                  <FiImage /> View photo
                </span>
              </button>
            ) : (
              <span>{profile.initials}</span>
            )}

            {profile.isProfileComplete && (
              <div className={styles.onlineBadge}>
                <span />
                Profile complete
              </div>
            )}
          </div>

            <div className={styles.photoCount}>
              <span>{profile.photos.length}</span>
              <span>
                {profile.photos.length === 1
                  ? "profile photo"
                  : "profile photos"}
              </span>
            </div>
          </div>

          <div className={styles.profileInfo}>
            <div className={styles.statusRow}>
              {profile.verified && (
                <span className={styles.verifiedBadge}>
                  <FiCheck />
                  Verified profile
                </span>
              )}
            </div>

            <h1>{profile.name}</h1>

            <p className={styles.subtitle}>
              {profile.age !== null
                ? `${profile.age} years`
                : "Age not added"}

              {profile.profession && (
                <>
                  <span>•</span>
                  {profile.profession}
                </>
              )}
            </p>

            <div className={styles.location}>
              <FiMapPin />
              <span>{profile.location || "Location not added"}</span>
            </div>

            {/* MUTUAL COMPATIBILITY */}
            <div className={styles.compatibilityCard}>
              <div className={styles.matchCircle}>
                <strong>
                  {compatibilityScore !== null
                    ? `${compatibilityScore}%`
                    : "—"}
                </strong>
                <span>match</span>
              </div>

              <div>
                <strong>Mutual compatibility</strong>

                <p>
                  {compatibilityScore !== null
                    ? compatibilityScore >= 80
                      ? "Excellent! Your preferences are highly compatible."
                      : compatibilityScore >= 60
                      ? "Good match! Many of your preferences are compatible."
                      : compatibilityScore >= 40
                      ? "Some preferences match. Explore your similarities."
                      : "Your preferences have limited compatibility."
                    : "Add partner preferences to both profiles to calculate compatibility."}
                </p>
              </div>

              <FiChevronRight className={styles.compatibilityArrow} />
            </div>

            {/* ACTIONS */}
            
            <div className={styles.actions}>
              {/* FREE CHAT */}
              <Link
                href={`/messages?userId=${profile.id}`}
                className={styles.messageButton}
              >
                <FiMessageCircle />
                <span>Message</span>
              </Link>

              {/* CALL */}
              <button
                type="button"
                className={styles.callButton}
                onClick={handleContactClick}
                disabled={unlockingContact}
              >
                {unlockingContact ? (
                  <span>Unlocking...</span>
                ) : (
                  <>
                    <FiPhone />
                    <span>Call</span>
                  </>
                )}
              </button>

              {/* WHATSAPP */}
              <button
                type="button"
                className={styles.whatsappButton}
                onClick={handleContactClick}
                disabled={unlockingContact}
              >
                <FiMessageCircle />
                <span>WhatsApp</span>
              </button>

              {/* FAVORITE */}
              <button
                type="button"
                className={`${styles.shortlistButton} ${
                  isShortlisted ? styles.active : ""
                }`}
                onClick={handleFavoriteToggle}
                disabled={favoriteLoading}
                aria-label={
                  isShortlisted
                    ? "Remove from favorites"
                    : "Add to favorites"
                }
                aria-pressed={isShortlisted}
              >
                <FiHeart
                  fill={isShortlisted ? "currentColor" : "none"}
                />
              </button>
            </div>

            {contactError && (
              <p className={styles.contactError} role="alert">
                {contactError}
              </p>
            )}

          </div>
        </section>

        {/* CONTENT */}
        <div className={styles.contentLayout}>
          <main className={styles.mainContent}>
            {/* ABOUT */}
            <section className={styles.card}>
              <SectionHeader
                icon={<FiHeart />}
                title={`About ${profile.firstName || "this profile"}`}
              />

              <p className={styles.aboutText}>
                {profile.aboutYourself?.trim() || aboutText || "Not added"}
              </p>
            </section>

            {/* BASIC DETAILS */}
            <section className={styles.card}>
              <SectionHeader icon={<FiUser />} title="Basic details" />

              <div className={styles.detailsGrid}>
                <DetailItem
                  label="Age"
                  value={profile.age !== null ? `${profile.age} years` : ""}
                />
                <DetailItem label="Gender" value={profile.gender} />
                <DetailItem label="Marital status" value={profile.maritalStatus} />
                <DetailItem label="Religion" value={profile.religion} />
                <DetailItem label="Cast / community" value={profile.cast} />
                <DetailItem label="Mother tongue" value={profile.motherTongue} />
                <DetailItem label="Profile created for" value={profile.profileFor} />
                <DetailItem label="City" value={profile.city} />
                <DetailItem label="State" value={profile.state} />
              </div>
            </section>

            {/* EDUCATION & CAREER */}
            <section className={styles.card}>
              <SectionHeader icon={<FiBriefcase />} title="Education & career" />

              <div className={styles.subsection}>
                <h3>Education</h3>
                <div className={styles.detailsGrid}>
                  <DetailItem label="Education" value={profile.education} />
                  <DetailItem label="College" value={profile.college} />
                </div>
              </div>

              <div className={styles.divider} />

              <div className={styles.subsection}>
                <h3>Career</h3>
                <div className={styles.detailsGrid}>
                  <DetailItem label="Profession" value={profile.profession} />
                  <DetailItem label="Company" value={profile.company} />
                  <DetailItem label="Income" value={profile.income} />
                </div>
              </div>
            </section>

            {/* LIFESTYLE */}
            <section className={styles.card}>
              <SectionHeader icon={<FiHome />} title="Lifestyle" />
              <div className={styles.detailsGrid}>
                <DetailItem label="Diet" value={profile.diet} />
                <DetailItem label="Smoking" value={profile.smoking} />
                <DetailItem label="Drinking" value={profile.drinking} />
              </div>
            </section>

            {/* PHOTOS */}
            {profile.photos.length > 0 && (
              <section className={styles.card}>
                <SectionHeader icon={<FiImage />} title="Photos" />
                <div className={styles.profilePhotos}>
                  {profile.photos.map((photo, index) => (
                    <button
                      type="button"
                      key={`${photo}-${index}`}
                      className={styles.galleryPhotoButton}
                      onClick={() => setLightboxIndex(index)}
                      aria-label={`View photo ${index + 1} in full screen`}
                    >
                      <img
                        src={photo}
                        alt={`${profile.name} photo ${index + 1}`}
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* PARTNER PREFERENCES */}
            <section className={styles.card}>
              <SectionHeader
                icon={<FiHeart />}
                title="Partner preferences"
              />

              <p className={styles.preferenceIntro}>
                What {profile.firstName || "this member"} is looking for
                in a partner.
              </p>

              <div className={styles.detailsGrid}>
                <DetailItem
                  label="Age"
                  value={
                    profile.partnerAgeMin && profile.partnerAgeMax
                      ? `${profile.partnerAgeMin} – ${profile.partnerAgeMax} years`
                      : ""
                  }
                />
                <DetailItem label="State" value={profile.partnerState} />
                <DetailItem label="City" value={profile.partnerCity} />
                <DetailItem label="Religion" value={profile.partnerReligion} />
                <DetailItem label="Cast / community" value={profile.partnerCast} />
                <DetailItem label="Education" value={profile.partnerEducation} />
                <DetailItem label="Profession" value={profile.partnerProfession} />
                <DetailItem
                  label="Marital status"
                  value={profile.partnerMaritalStatus}
                />
              </div>
            </section>

            {/* SAFETY */}
            <section className={styles.safetyCard}>
              <div className={styles.safetyIcon}>
                <FiShield />
              </div>
              <div>
                <strong>Stay safe while connecting</strong>
                <p>
                  Keep conversations on the platform until you feel
                  comfortable sharing more personal information.
                </p>
              </div>
            </section>
          </main>

          {/* SIDEBAR */}
          <aside className={styles.sidebar}>
            {/* VERIFICATION */}
            {/* <section className={styles.sideCard}>
              <div className={styles.sideIcon}>
                <FiShield />
              </div>
              <span className={styles.sideEyebrow}>Profile verification</span>
              <h2>Verification status</h2>
              <p>Verification information for this profile.</p>

              <div className={styles.verificationList}>
                <div className={profile.isEmailVerified ? "" : styles.notVerified}>
                  <span><FiCheck /></span>
                  <strong>Email {profile.isEmailVerified ? "verified" : "verified"}</strong>
                </div>

                <div className={profile.isMobileVerified ? "" : styles.notVerified}>
                  <span><FiCheck /></span>
                  <strong>Mobile {profile.isMobileVerified ? "verified" : "verified"}</strong>
                </div>

                <div className={profile.isProfileComplete ? "" : styles.notVerified}>
                  <span><FiShield /></span>
                  <strong>Profile {profile.isProfileComplete ? "complete" : "incomplete"}</strong>
                </div>
              </div>
            </section> */}

            {/* PRIVACY */}
            <section className={styles.privacyCard}>
              <div className={styles.privacyIcon}>
                <FiLock />
              </div>
              <div>
                <strong>Respect privacy</strong>
                <p>
                  Only share personal information when you are comfortable
                  doing so.
                </p>
              </div>
            </section>

            {/* REPORT / BLOCK */}
            <section className={styles.reportCard}>
              <button
                type="button"
                onClick={() => setReportDialog(true)}
                disabled={hasReported || safetyLoading}
              >
                <FiFlag />
                <span>
                  {hasReported ? "Profile reported" : "Report this profile"}
                </span>
                {hasReported && <FiCheck />}
              </button>
            </section>
          </aside>
        </div>

        {/* BOTTOM CTA */}
        <div className={styles.bottomCta}>
          <div>
            <span className={styles.bottomIcon}>
              <FiHeart />
            </span>
            <div>
              <strong>
                Interested in {profile.firstName || "this profile"}?
              </strong>
              <p>Send an interest and start a meaningful connection.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInterestSent(true)}
            className={styles.bottomButton}
          >
            <FiHeart />
            {interestSent ? "Interest sent" : "Send interest"}
          </button>
        </div>
      </div>
      {lightboxIndex !== null && profile.photos.length > 0 && (
        <div
          className={styles.lightbox}
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Profile photo gallery"
        >
          {/* CLOSE BUTTON */}
          <button
            type="button"
            className={styles.lightboxClose}
            onClick={() => setLightboxIndex(null)}
            aria-label="Close gallery"
          >
            &times;
          </button>

          {/* IMAGE COUNTER */}
          <div className={styles.lightboxCounter}>
            {lightboxIndex + 1} / {profile.photos.length}
          </div>

          {/* PREVIOUS BUTTON */}
          {profile.photos.length > 1 && (
            <button
              type="button"
              className={`${styles.lightboxNav} ${styles.lightboxPrev}`}
              onClick={(event) => {
                event.stopPropagation();
                setLightboxIndex(
                  (lightboxIndex - 1 + profile.photos.length) %
                    profile.photos.length
                );
              }}
              aria-label="Previous photo"
            >
              &#10094;
            </button>
          )}

          {/* FULL SCREEN IMAGE */}
          <div
            className={styles.lightboxImageWrapper}
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={profile.photos[lightboxIndex]}
              alt={`${profile.name} photo ${lightboxIndex + 1}`}
              className={styles.lightboxImage}
            />
          </div>

          {/* NEXT BUTTON */}
          {profile.photos.length > 1 && (
            <button
              type="button"
              className={`${styles.lightboxNav} ${styles.lightboxNext}`}
              onClick={(event) => {
                event.stopPropagation();
                setLightboxIndex(
                  (lightboxIndex + 1) % profile.photos.length
                );
              }}
              aria-label="Next photo"
            >
              &#10095;
            </button>
          )}
        </div>
      )}

      {/* CONTACT LOADER */}
      {unlockingContact && (
        <div className={styles.contactOverlay}>
          <div className={styles.contactDialog}>
            <div className={styles.contactLoaderSpinner} />
            <h2>Unlocking contact...</h2>
            <p>Please wait while we securely retrieve the contact details.</p>
          </div>
        </div>
      )}

      {/* CONTACT DIALOG */}
      {contactDialog && contactUnlocked && contactMobile && (
        <div
          className={styles.contactOverlay}
          onClick={() => setContactDialog(false)}
        >
          <section
            className={styles.contactDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="contact-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={styles.contactDialogClose}
              onClick={() => setContactDialog(false)}
              aria-label="Close dialog"
            >
              <FiX />
            </button>

            <div className={styles.contactSuccessIcon}>
              <FiCheck />
            </div>

            <span className={styles.contactEyebrow}>
              CONTACT UNLOCKED
            </span>

            <h2 id="contact-dialog-title">
              {profile.name}
            </h2>

            <p>
              You can now call or connect with this member on WhatsApp.
            </p>

            <div className={styles.contactMobileNumber}>
              <FiPhone />
              <strong>{contactMobile}</strong>
            </div>

            <div className={styles.contactDialogActions}>
              <a href={`tel:${contactMobile}`}>
                <FiPhone />
                <span>Call Now</span>
              </a>

              <a
                href={`https://wa.me/${contactMobile}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FiMessageCircle />
                <span>WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              className={styles.contactDoneButton}
              onClick={() => setContactDialog(false)}
            >
              Done
            </button>
          </section>
        </div>
      )}
      {/* SUCCESS / ERROR FEEDBACK DIALOG */}
      {feedbackDialog.open && (
        <div
          className={styles.contactOverlay}
          onClick={() =>
            setFeedbackDialog((current) => ({
              ...current,
              open: false,
            }))
          }
        >
          <section
            className={styles.contactDialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="feedback-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className={
                feedbackDialog.type === "success"
                  ? styles.contactSuccessIcon
                  : styles.reportDialogIcon
              }
            >
              {feedbackDialog.type === "success" ? (
                <FiCheck />
              ) : (
                <FiX />
              )}
            </div>

            <span className={styles.contactEyebrow}>
              {feedbackDialog.type === "success"
                ? "EVERMILAN SAFETY"
                : "PLEASE TRY AGAIN"}
            </span>

            <h2 id="feedback-dialog-title">
              {feedbackDialog.title}
            </h2>

            <p>{feedbackDialog.message}</p>

            <button
              type="button"
              className={styles.contactDoneButton}
              onClick={() =>
                setFeedbackDialog((current) => ({
                  ...current,
                  open: false,
                }))
              }
            >
              Done
            </button>
          </section>
        </div>
      )}
      {/* REPORT DIALOG */}
      {reportDialog && (
        <div
          className={styles.contactOverlay}
          onClick={() => !safetyLoading && setReportDialog(false)}
        >
          <section
            className={styles.contactDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={styles.contactDialogClose}
              onClick={() => setReportDialog(false)}
              disabled={safetyLoading}
              aria-label="Close report dialog"
            >
              <FiX />
            </button>

            <span className={styles.contactEyebrow}>SAFETY REPORT</span>

            <h2 id="report-dialog-title">Report this profile</h2>

            <p>
              Help us keep EverMilan safe. Select a reason for reporting this member.
            </p>

            <label className={styles.reportFieldLabel} htmlFor="reportReason">
              Reason for report
            </label>

            <select
              id="reportReason"
              className={styles.reportSelect}
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              disabled={safetyLoading}
            >
              <option value="">Select a reason</option>
              <option value="Fake profile or identity">Fake profile or identity</option>
              <option value="Inappropriate photos">Inappropriate photos</option>
              <option value="Harassment or abusive behaviour">
                Harassment or abusive behaviour
              </option>
              <option value="Asking for money or financial fraud">
                Asking for money or financial fraud
              </option>
              <option value="Spam or suspicious activity">
                Spam or suspicious activity
              </option>
              <option value="Misleading information">Misleading information</option>
              <option value="Other">Other</option>
            </select>

            <label className={styles.reportFieldLabel} htmlFor="reportDetails">
              Additional details (optional)
            </label>

            <textarea
              id="reportDetails"
              className={styles.reportTextarea}
              placeholder="Tell us a little more about the issue..."
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              maxLength={1000}
              rows={4}
              disabled={safetyLoading}
            />

            <span className={styles.reportCharacterCount}>
              {reportDetails.length}/1000
            </span>

            <div className={styles.reportDialogActions}>
              <button
                type="button"
                className={styles.reportCancelButton}
                onClick={() => setReportDialog(false)}
                disabled={safetyLoading}
              >
                Cancel
              </button>

              <button
                type="button"
                className={styles.reportSubmitButton}
                onClick={handleReportSubmit}
                disabled={!reportReason || safetyLoading}
              >
                <FiFlag />
                {safetyLoading ? "Submitting..." : "Submit report"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}