
"use client";

import { useEffect, useMemo, useState } from "react";
import MembershipModal from "@/components/MembershipModal/MembershipModal";

import {
  FiCheck,
  FiChevronDown,
  FiFilter,
  FiSearch,
  FiShield,
  FiSliders,
  FiX,
} from "react-icons/fi";

import styles from "./search.module.scss";

import ProfileCard, {
  type Profile,
} from "@/components/ProfileCard/index";

// Additional database fields used by filters
type SearchProfile = Profile & {
  state?: string;
  city?: string;
  religion?: string;
  cast?: string;
};

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles.filterField}>
      <label>{label}</label>

      <div className={styles.selectWrapper}>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <FiChevronDown aria-hidden="true" />
      </div>
    </div>
  );
}

function getAgeRange(value: string) {
  if (value === "Any age") {
    return null;
  }

  const match = value.match(/^(\d+)\s*-\s*(\d+)$/);

  if (!match) {
    return null;
  }

  return {
    min: Number(match[1]),
    max: Number(match[2]),
  };
}

function formatPremiumRemaining(milliseconds: number) {
  if (milliseconds <= 0) {
    return "Premium expired";
  }

  const totalSeconds = Math.floor(milliseconds / 1000);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${days} Days ${hours} Hours ${minutes} Minutes ${seconds} Seconds`;
}

function uniqueSorted(values: (string | undefined | null)[]) {
  return Array.from(
    new Set(
      values
        .filter((value): value is string => Boolean(value?.trim()))
        .map((value) => value.trim()),
    ),
  ).sort((a, b) => a.localeCompare(b));
}

function isAny(value: string) {
  const normalized = value.trim().toLowerCase();

  return (
    !normalized ||
    normalized === "any" ||
    normalized === "all" ||
    normalized.startsWith("any ")
  );
}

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

let profilesCache: SearchProfile[] | null = null;
let profilesRequest: Promise<SearchProfile[]> | null = null;

async function getCachedProfiles(
  forceRefresh = false,
): Promise<SearchProfile[]> {
  if (!forceRefresh && profilesCache !== null) {
    return profilesCache;
  }

  if (!forceRefresh && profilesRequest) {
    return profilesRequest;
  }

  const request = (async () => {
    const response = await fetch("/api/users", {
      method: "GET",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Failed to load profiles",
      );
    }

    const users: SearchProfile[] = Array.isArray(data.users)
      ? data.users
      : [];

    profilesCache = users;

    return users;
  })();

  profilesRequest = request;

  try {
    return await request;
  } finally {
    if (profilesRequest === request) {
      profilesRequest = null;
    }
  }
}

export default function SearchPage() {
  // --------------------------------------------------
  // PROFILES
  // --------------------------------------------------
  const [currentUserGender, setCurrentUserGender] = useState("");
  const [profiles, setProfiles] = useState<SearchProfile[]>(
    () => profilesCache ?? [],
  );

  const [loading, setLoading] = useState(
    () => profilesCache === null,
  );

  const [error, setError] = useState("");

  // --------------------------------------------------
  // FILTERS
  // --------------------------------------------------

  const [search, setSearch] = useState("");

  const [state, setState] = useState("Any state");
  const [location, setLocation] = useState("Any location");

  const [religion, setReligion] = useState("Any religion");
  const [cast, setCast] = useState("Any cast");

  const [age, setAge] = useState("Any age");
  const [education, setEducation] = useState("Any education");
  const [profession, setProfession] = useState("Any profession");
  const [maritalStatus, setMaritalStatus] = useState("Any status");

  const [sort, setSort] = useState("Newest");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [shortlisted, setShortlisted] = useState<string[]>([]);

  // --------------------------------------------------
  // DYNAMIC CONTACT SYSTEM
  // --------------------------------------------------

  const [contactBalance, setContactBalance] =
    useState<ContactBalance | null>(null);

  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const [unlockedContacts, setUnlockedContacts] = useState<string[]>([]);

  const [showContactPlans, setShowContactPlans] = useState(false);
  const [membershipVisible, setMembershipVisible] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const [contactLoading, setContactLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(false);

  const premiumActive = contactBalance?.premiumActive ?? false;

  const premiumRemaining = contactBalance?.premiumUntil
    ? new Date(contactBalance.premiumUntil).getTime() - currentTime
    : 0;

  const premiumCountdown = formatPremiumRemaining(premiumRemaining);

  const contactsRemaining = premiumActive
    ? "Unlimited"
    : contactBalance
      ? contactBalance.freeRemaining + contactBalance.contactCredits
      : "...";

  // --------------------------------------------------
  // LOAD CONTACT BALANCE + UNLOCKED PROFILES
  // --------------------------------------------------

  useEffect(() => {
    let active = true;
  
    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });
  
        const data = await response.json();
  
        if (active && response.ok && data.success) {
          setCurrentUserGender(
            data.user?.gender?.toLowerCase() || ""
          );
        }
      } catch (error) {
        console.error("CURRENT_USER_ERROR:", error);
      }
    }
  
    void loadCurrentUser();
  
    return () => {
      active = false;
    };
  }, []);
  const loadContactData = async () => {
    try {
      setContactLoading(true);

      const [balanceResponse, unlockedResponse] =
        await Promise.all([
          fetch("/api/contacts/balance", {
            method: "GET",
            cache: "no-store",
          }),

          fetch("/api/contacts/unlocked", {
            method: "GET",
            cache: "no-store",
          }),
        ]);

      const balanceData = await balanceResponse.json();
      const unlockedData = await unlockedResponse.json();

      if (!balanceResponse.ok || !balanceData.success) {
        throw new Error(
          balanceData.message || "Unable to load contact balance",
        );
      }

      if (!unlockedResponse.ok || !unlockedData.success) {
        throw new Error(
          unlockedData.message || "Unable to load unlocked contacts",
        );
      }

      setContactBalance(balanceData.balance);

      const unlockedIds = Array.isArray(unlockedData.profiles)
        ? unlockedData.profiles
            .map((profile: Profile) => profile.id)
            .filter((id: string) => Boolean(id))
        : [];

      setUnlockedContacts(unlockedIds);
    } catch (error) {
      console.error("CONTACT_DATA_ERROR:", error);
    } finally {
      setContactLoading(false);
    }
  };

  useEffect(() => {
    void loadContactData();
  }, []);

  // --------------------------------------------------
  // LOAD PROFILES
  // --------------------------------------------------

  useEffect(() => {
    let active = true;

    async function loadProfiles() {
      try {
        setError("");

        if (profilesCache !== null) {
          setProfiles(profilesCache);
          setLoading(false);
          return;
        }

        setLoading(true);

        const users = await getCachedProfiles();

        if (active) {
          setProfiles(users);
        }
      } catch (error) {
        console.error("FETCH_PROFILES_ERROR:", error);

        if (active) {
          setError(
            "Unable to load profiles. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfiles();

    return () => {
      active = false;
    };
  }, []);

  const handleRetry = async () => {
    try {
      setLoading(true);
      setError("");

      const users = await getCachedProfiles(true);

      setProfiles(users);
    } catch (error) {
      console.error("RETRY_PROFILES_ERROR:", error);

      setError("Unable to load profiles. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // UNLOCK CONTACT
  // --------------------------------------------------

  const handleUnlockContact = async (
    profile: Profile,
  ): Promise<string | null> => {
    try {
      // Already unlocked: return mobile immediately
      if (unlockedContacts.includes(profile.id)) {
        const mobile = (profile as any).mobile;
  
        if (mobile) {
          return String(mobile);
        }
  
        // Fallback only if mobile is not present in profile data
        const response = await fetch("/api/contacts/unlocked", {
          cache: "no-store",
        });
  
        const data = await response.json();
  
        const unlockedProfile = Array.isArray(data.profiles)
          ? data.profiles.find(
              (item: Profile) => item.id === profile.id
            )
          : null;
  
        if (unlockedProfile?.mobile) {
          return String(unlockedProfile.mobile);
        }
  
        alert("Contact number is not available.");
        return null;
      }
  
      // New contact unlock
      const response = await fetch("/api/contacts/unlock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profileId: profile.id,
        }),
      });
  
      const data = await response.json();
  
      if (response.status === 402) {
        await loadContactData();
        setMembershipVisible(true);
        return null;
      }
  
      if (!response.ok || !data.success) {
        if (response.status === 401) {
          alert("Please login to unlock contact details.");
        } else {
          alert(data.message || "Unable to unlock contact details.");
        }
        return null;
      }
  
      const mobile = data.profile?.mobile;
  
      if (!mobile) {
        alert("Contact number is not available.");
        return null;
      }
  
      setUnlockedContacts((current) =>
        current.includes(profile.id)
          ? current
          : [...current, profile.id]
      );
  
      await loadContactData();
  
      return String(mobile);
  
    } catch (error) {
      console.error("UNLOCK_CONTACT_ERROR:", error);
      alert("Something went wrong while unlocking this contact.");
      return null;
    }
  };

  // --------------------------------------------------
  // DEMO PLAN ACTIVATION
  // --------------------------------------------------

  const activatePlan = async (
    plan: "contact_pack" | "monthly",
  ) => {
    try {
      setPlanLoading(true);

      const response = await fetch("/api/contacts/activate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(
          data.message || "Unable to activate this plan.",
        );
        return;
      }

      await loadContactData();

      setShowContactPlans(false);

      alert(
        plan === "contact_pack"
          ? "20 contact credits added successfully!"
          : "Monthly Premium activated successfully!",
      );
    } catch (error) {
      console.error("ACTIVATE_PLAN_ERROR:", error);

      alert("Something went wrong while activating your plan.");
    } finally {
      setPlanLoading(false);
    }
  };

  const buyContactPackDemo = () => {
    void activatePlan("contact_pack");
  };

  const buyPremiumDemo = () => {
    void activatePlan("monthly");
  };

  // --------------------------------------------------
  // FILTER OPTIONS FROM DATABASE
  // --------------------------------------------------

  // STATE OPTIONS
  const stateOptions = useMemo(() => {
    return [
      "Any state",
      ...uniqueSorted(profiles.map((profile) => profile.state)),
    ];
  }, [profiles]);

  // CITY OPTIONS - DEPENDENT ON SELECTED STATE
  const locationOptions = useMemo(() => {
    const matchingProfiles = isAny(state)
      ? profiles
      : profiles.filter(
          (profile) =>
            profile.state?.trim().toLowerCase() ===
            state.trim().toLowerCase(),
        );

    return [
      "Any location",
      ...uniqueSorted(
        matchingProfiles.map((profile) => profile.city),
      ),
    ];
  }, [profiles, state]);

  // RELIGION OPTIONS
  const religionOptions = useMemo(() => {
    return [
      "Any religion",
      ...uniqueSorted(profiles.map((profile) => profile.religion)),
    ];
  }, [profiles]);

  // CAST OPTIONS - DEPENDENT ON SELECTED RELIGION
  const castOptions = useMemo(() => {
    const matchingProfiles = isAny(religion)
      ? profiles
      : profiles.filter(
          (profile) =>
            profile.religion?.trim().toLowerCase() ===
            religion.trim().toLowerCase(),
        );

    return [
      "Any cast",
      ...uniqueSorted(
        matchingProfiles.map((profile) => profile.cast),
      ),
    ];
  }, [profiles, religion]);

  // EDUCATION OPTIONS
  const educationOptions = useMemo(() => {
    return [
      "Any education",
      ...uniqueSorted(profiles.map((profile) => profile.education)),
    ];
  }, [profiles]);

  // PROFESSION OPTIONS
  const professionOptions = useMemo(() => {
    return [
      "Any profession",
      ...uniqueSorted(profiles.map((profile) => profile.profession)),
    ];
  }, [profiles]);

  // MARITAL STATUS OPTIONS
  const maritalStatusOptions = useMemo(() => {
    return [
      "Any status",
      ...uniqueSorted(profiles.map((profile) => profile.maritalStatus)),
    ];
  }, [profiles]);

  // AGE OPTIONS
  const ageOptions = useMemo(() => {
    const ages = profiles
      .map((profile) => profile.age)
      .filter(
        (profileAge): profileAge is number =>
          typeof profileAge === "number",
      );

    if (ages.length === 0) {
      return ["Any age"];
    }

    const minAge = Math.min(...ages);
    const maxAge = Math.max(...ages);

    const options = ["Any age"];

    const start = Math.floor(minAge / 5) * 5;
    const end = Math.ceil(maxAge / 5) * 5;

    for (
      let current = start;
      current < end;
      current += 5
    ) {
      options.push(`${current} - ${current + 4}`);
    }

    return options;
  }, [profiles]);

  // --------------------------------------------------
  // FILTER PROFILES
  // --------------------------------------------------

  const filteredProfiles = useMemo(() => {
    let result = [...profiles];

    // SEARCH
    if (search.trim()) {
      const query = search.toLowerCase().trim();

      result = result.filter((profile) => {
        const searchableText = [
          profile.name,
          profile.profession,
          profile.location,
          profile.city,
          profile.state,
          profile.education,
          profile.religion,
          profile.cast,
          profile.motherTongue,
          profile.company,
          profile.college,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(query);
      });
    }

    // STATE
    if (!isAny(state)) {
      result = result.filter(
        (profile) =>
          profile.state?.trim().toLowerCase() ===
          state.trim().toLowerCase(),
      );
    }

    // CITY
    if (!isAny(location)) {
      result = result.filter(
        (profile) =>
          profile.city?.trim().toLowerCase() ===
          location.trim().toLowerCase(),
      );
    }

    // RELIGION
    if (!isAny(religion)) {
      result = result.filter(
        (profile) =>
          profile.religion?.trim().toLowerCase() ===
          religion.trim().toLowerCase(),
      );
    }

    // CAST
    if (!isAny(cast)) {
      result = result.filter(
        (profile) =>
          profile.cast?.trim().toLowerCase() ===
          cast.trim().toLowerCase(),
      );
    }

    // AGE
    const selectedAgeRange = getAgeRange(age);

    if (selectedAgeRange) {
      result = result.filter((profile) => {
        if (profile.age === null || profile.age === undefined) {
          return false;
        }

        return (
          profile.age >= selectedAgeRange.min &&
          profile.age <= selectedAgeRange.max
        );
      });
    }

    // EDUCATION
    if (!isAny(education)) {
      result = result.filter(
        (profile) => profile.education === education,
      );
    }

    // PROFESSION
    if (!isAny(profession)) {
      result = result.filter(
        (profile) => profile.profession === profession,
      );
    }

    // MARITAL STATUS
    if (!isAny(maritalStatus)) {
      result = result.filter(
        (profile) => profile.maritalStatus === maritalStatus,
      );
    }

    // VERIFIED PROFILES
    if (verifiedOnly) {
      result = result.filter(
        (profile) => profile.verified,
      );
    }

    // SORTING
    if (sort === "Newest") {
      result.sort((a, b) => {
        const dateA = a.createdAt
          ? new Date(a.createdAt).getTime()
          : 0;

        const dateB = b.createdAt
          ? new Date(b.createdAt).getTime()
          : 0;

        return dateB - dateA;
      });
    }

    return result;
  }, [
    profiles,
    search,
    state,
    location,
    religion,
    cast,
    age,
    education,
    profession,
    maritalStatus,
    verifiedOnly,
    sort,
  ]);

  // --------------------------------------------------
  // SHORTLIST
  // --------------------------------------------------

  const toggleShortlist = (id: string) => {
    setShortlisted((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  // --------------------------------------------------
  // RESET FILTERS
  // --------------------------------------------------

  const resetFilters = () => {
    setSearch("");

    setState("Any state");
    setLocation("Any location");

    setReligion("Any religion");
    setCast("Any cast");

    setAge("Any age");
    setEducation("Any education");
    setProfession("Any profession");
    setMaritalStatus("Any status");

    setSort("Newest");
    setVerifiedOnly(false);
  };

  const handlePremiumPayment = async () => {
    try {
      setPaymentLoading(true);
  
      // Temporary: existing demo activation
      await activatePlan("monthly");
  
      setMembershipVisible(false);
    } catch (error) {
      console.error("PREMIUM_PAYMENT_ERROR:", error);
      alert("Unable to process membership.");
    } finally {
      setPaymentLoading(false);
    }
  };
  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className={styles.page}>
      <div className={styles.backgroundGlow} />
      <div className={styles.backgroundGlowTwo} />

      <div className="container">
        <header className={styles.pageHeader}>
          {/* <div>
            <h1>Find meaningful connections</h1>

            <p>
              Explore profiles based on your preferences,
              compatibility, and shared interests.
            </p>

            <div className={styles.contactBalance}>
              <div>
                <span>
                  {contactLoading
                    ? "Loading contact balance..."
                    : "Contact balance"}
                </span>

                <strong>
                  {premiumActive
                    ? "Unlimited contacts for"
                    : `${contactsRemaining} contacts remaining`}
                </strong>

                {premiumActive && contactBalance?.premiumUntil && (
                  <small className={styles.premiumCountdown}>
                    {premiumCountdown === "Premium expired"
                      ? "Premium expired"
                      : premiumCountdown}
                  </small>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowContactPlans(true)}
              >
                Get more contacts
              </button>
            </div>
          </div> */}
        </header>

        {/* SEARCH */}
        <section className={styles.searchPanel}>
          <div className={styles.searchBox}>
            <FiSearch
              className={styles.searchIcon}
              aria-hidden="true"
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search by name, profession or location..."
              aria-label="Search profiles"
            />

            {search && (
              <button
                type="button"
                className={styles.clearSearch}
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <FiX aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            className={styles.mobileFilterButton}
            onClick={() => setShowFilters(true)}
          >
            <FiSliders aria-hidden="true" />
            <span>Filters</span>
          </button>
        </section>

        <div className={styles.contentLayout}>
          {/* FILTER SIDEBAR */}
          <aside
            className={`${styles.filtersSidebar} ${
              showFilters ? styles.filtersOpen : ""
            }`}
          >
            <div className={styles.filterMobileHeader}>
              <div>
                <span>Refine results</span>
                <strong>Filters</strong>
              </div>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
                aria-label="Close filters"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            <div className={styles.filterHeading}>
              <div>
                <FiFilter aria-hidden="true" />
                <h2>Refine your search</h2>
              </div>

              <button
                type="button"
                onClick={resetFilters}
              >
                Reset
              </button>
            </div>

            <div className={styles.filters}>
              {/* STATE */}
              <FilterSelect
                label="State"
                value={state}
                options={stateOptions}
                onChange={(value) => {
                  setState(value);
                  setLocation("Any location");
                }}
              />

              {/* CITY */}
              <FilterSelect
                label="City"
                value={location}
                options={locationOptions}
                onChange={setLocation}
              />

              {/* RELIGION */}
              <FilterSelect
                label="Religion"
                value={religion}
                options={religionOptions}
                onChange={(value) => {
                  setReligion(value);
                  setCast("Any cast");
                }}
              />

              {/* CAST */}
              <FilterSelect
                label="Cast"
                value={cast}
                options={castOptions}
                onChange={setCast}
              />

              <FilterSelect
                label="Age range"
                value={age}
                options={ageOptions}
                onChange={setAge}
              />

              <FilterSelect
                label="Education"
                value={education}
                options={educationOptions}
                onChange={setEducation}
              />

              <FilterSelect
                label="Profession"
                value={profession}
                options={professionOptions}
                onChange={setProfession}
              />

              <FilterSelect
                label="Marital status"
                value={maritalStatus}
                options={maritalStatusOptions}
                onChange={setMaritalStatus}
              />

              <label className={styles.checkOption}>
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(event) =>
                    setVerifiedOnly(event.target.checked)
                  }
                />

                <span className={styles.customCheck}>
                  <FiCheck aria-hidden="true" />
                </span>

                <span>
                  <strong>Verified profiles only</strong>

                  <small>
                    Show profiles with verification
                  </small>
                </span>
              </label>
            </div>

            <div className={styles.filterBottom}>
              <div>
                <FiShield aria-hidden="true" />

                <span>
                  You control what information you share.
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
              >
                Show results
              </button>
            </div>
          </aside>

          {showFilters && (
            <button
              type="button"
              className={styles.filterOverlay}
              onClick={() => setShowFilters(false)}
              aria-label="Close filter panel"
            />
          )}

          {/* PROFILE RESULTS */}
          <main className={styles.results}>
            <div className={styles.resultsHeader}>
              <div>
                <strong>
                  {loading
                    ? "Loading..."
                    : filteredProfiles.length}
                </strong>

                {!loading && (
                  <span>
                    {" "}
                    profiles matching your preferences
                  </span>
                )}
              </div>

              <div className={styles.sortWrapper}>
                <span>Sort by</span>

                <div>
                  <select
                    value={sort}
                    onChange={(event) =>
                      setSort(event.target.value)
                    }
                    aria-label="Sort profiles"
                  >
                    <option>Newest</option>
                    <option>Best match</option>
                  </select>

                  <FiChevronDown aria-hidden="true" />
                </div>
              </div>
            </div>

            {loading ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <FiSearch aria-hidden="true" />
                </div>

                <h2>Loading profiles...</h2>

                <p>
                  Please wait while we find profiles for you.
                </p>
              </div>
            ) : error ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <FiX aria-hidden="true" />
                </div>

                <h2>Something went wrong</h2>

                <p>{error}</p>

                <button
                  type="button"
                  onClick={handleRetry}
                >
                  Try again
                </button>
              </div>
            ) : filteredProfiles.length > 0 ? (
              <>
                <div className={styles.profileGrid}>
                  {filteredProfiles.map((profile) => (
                    <ProfileCard
                      key={profile.id}
                      profile={profile}
                      shortlisted={shortlisted.includes(profile.id)}
                      onShortlist={() =>
                        toggleShortlist(profile.id)
                      }
                      contactUnlocked={unlockedContacts.includes(
                        profile.id,
                      )}
                      onUnlockContact={handleUnlockContact}
                    />
                  ))}
                </div>

                <div className={styles.loadMore}>
                  {/* <button type="button" disabled>
                    All profiles loaded
                  </button> */}

                  <span>
                    
                    All profiles loaded {filteredProfiles.length}
                  </span>
                </div>
              </>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <FiSearch aria-hidden="true" />
                </div>

                <h2>No profiles found</h2>

                <p>
                  Try changing your filters or search for
                  something different.
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                >
                  Clear all filters
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
      {/* EVERMILAN MEMBERSHIP MODAL */}
      <MembershipModal
        isOpen={membershipVisible}
        gender={currentUserGender}
        loading={paymentLoading}
        onClose={() => setMembershipVisible(false)}
        onBuy={handlePremiumPayment}
      />
    </div>
  );
}