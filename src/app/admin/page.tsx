
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./admin.module.scss";

type AdminUser = {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobile?: string;
  city?: string;
  state?: string;
  photos?: string[];
  isActive?: boolean;
  role?: string;
};

type Report = {
  id: string;
  reason: string;
  details: string;
  status: string;
  createdAt: string | null;
  reporter: AdminUser | null;
  reportedUser: AdminUser | null;
};

type Summary = {
  total: number;
  pending: number;
  resolved: number;
};

type Confirmation = {
  report: Report;
  action: "suspend" | "reactivate" | "status" | "delete";
  status?: string;
};

const emptySummary: Summary = {
  total: 0,
  pending: 0,
  resolved: 0,
};

const filters = ["all", "pending", "resolved"];

export default function AdminDashboard() {
  const router = useRouter();

  const [reports, setReports] = useState<Report[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [loadingAction, setLoadingAction] = useState<
    "suspend" | "reactivate" | "status" | "delete" | null
  >(null);
  const [confirmation, setConfirmation] =
    useState<Confirmation | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/reports?status=${filter}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load reports.");
      }

      // Hide reports whose reported member has been permanently deleted.
        const visibleReports: Report[] = (data.reports || []).filter(
            (report: Report) => report.reportedUser !== null
        );
        
        setReports(visibleReports);
        const resolvedCount = visibleReports.filter(
            (report) => report.status === "resolved"
          ).length;
          
          setSummary({
            total: visibleReports.length,
            pending: visibleReports.length - resolvedCount,
            resolved: resolvedCount,
          });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [filter, router]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function updateReport(
    report: Report,
    action: string,
    status?: string
  ): Promise<boolean> {
    setBusyId(report.id);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/reports/${report.id}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, status }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        router.replace("/admin/login");
        return false;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Action failed.");
      }

      setMessage(data.message || "Updated successfully.");

      await loadReports();

      return true;
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Action failed."
      );

      return false;
    } finally {
      setBusyId("");
    }
  }

  async function deleteProfile(report: Report): Promise<boolean> {
    if (!report.reportedUser) {
      setMessage("Reported profile no longer exists.");
      return false;
    }

    setBusyId(report.id);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/reports/${report.id}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        router.replace("/admin/login");
        return false;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Profile deletion failed.");
      }

      setMessage(data.message || "Profile deleted.");

      await loadReports();

      return true;
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Deletion failed."
      );

      return false;
    } finally {
      setBusyId("");
    }
  }

  async function handleConfirmation() {
    if (!confirmation || loadingAction || busyId) return;

    const current = confirmation;

    setLoadingAction(current.action);

    try {
      let success = false;

      if (current.action === "delete") {
        success = await deleteProfile(current.report);
      } else {
        success = await updateReport(
          current.report,
          current.action,
          current.status
        );
      }

      if (success) {
        setConfirmation(null);
      }
    } finally {
      setLoadingAction(null);
    }
  }

  function openProfile(user: AdminUser | null) {
    if (!user?._id) return;

    window.open(
      `/profile/${user._id}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function userName(user: AdminUser | null) {
    if (!user) return "Profile unavailable";

    return (
      `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
      "Unnamed user"
    );
  }

  function formatDate(value: string | null) {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleString();
  }

  function statusClass(status: string) {
    return styles[`status_${status}`] || "";
  }

  const confirmationDetails = (() => {
    if (!confirmation) return null;

    const name = userName(confirmation.report.reportedUser);

    switch (confirmation.action) {
      case "delete":
        return {
          icon: "!",
          title: "Delete Profile Permanently?",
          description: `Are you sure you want to permanently delete ${name}?`,
          button: "Yes, Delete Profile",
          warning: true,
        };

      case "suspend":
        return {
          icon: "!",
          title: "Suspend This Profile?",
          description: `Are you sure you want to suspend ${name}? This profile will no longer remain active.`,
          button: "Yes, Suspend",
          warning: true,
        };

      case "reactivate":
        return {
          icon: "✓",
          title: "Reactivate This Profile?",
          description: `Are you sure you want to reactivate ${name}?`,
          button: "Yes, Reactivate",
          warning: false,
        };

      case "status":
        return {
          icon: "?",
          title:
            confirmation.status === "resolved"
              ? "Resolve This Report?"
              : "Reopen This Report?",
          description:
            confirmation.status === "resolved"
              ? "Confirm that this report has been reviewed and the required action has been completed."
              : "This report will be moved back to the pending list.",
          button:
            confirmation.status === "resolved"
              ? "Yes, Resolve Report"
              : "Yes, Reopen Report",
          warning: false,
        };
    }
  })();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logo}>E</div>
          <div>
            <h1>EverMilan</h1>
            <p>Administration Panel</p>
          </div>
        </div>

        <div className={styles.headerRight}>
          <button
            className={styles.logoutButton}
            onClick={async () => {
              await fetch("/api/admin/logout", {
                method: "POST",
                credentials: "same-origin",
              });

              router.replace("/admin/login");
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className={styles.content}>
        <div className={styles.pageHeading}>
          <div>
            <span className={styles.eyebrow}>OVERVIEW</span>
            <h2>Report Management</h2>
            <p>
              Review member complaints and take action to keep
              EverMilan safe.
            </p>
          </div>

          <button
            className={styles.refreshButton}
            onClick={loadReports}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {/* Report summary */}
        <section className={styles.stats}>
          {[
            {
              label: "All Reports",
              value: summary.total,
              key: "all",
            },
            {
              label: "Awaiting Review",
              value: summary.pending,
              key: "pending",
            },
            {
              label: "Resolved Reports",
              value: summary.resolved,
              key: "resolved",
            },
          ].map((item) => (
            <button
              key={item.key}
              className={`${styles.statCard} ${
                filter === item.key ? styles.statActive : ""
              }`}
              onClick={() => setFilter(item.key)}
            >
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </button>
          ))}
        </section>

        <section className={styles.reportSection}>
          <div className={styles.sectionHeading}>
            <div>
              <h3>Member Reports</h3>
              <p>
                Check who was reported, who submitted the report,
                and decide what action to take.
              </p>
            </div>

            <div className={styles.filterTabs}>
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={
                    filter === item ? styles.statActive : ""
                  }
                  onClick={() => setFilter(item)}
                >
                  {item === "all"
                    ? "All"
                    : item === "pending"
                      ? "Awaiting Review"
                      : "Resolved"}
                </button>
              ))}
            </div>
          </div>

          {message && (
            <div className={styles.notice} role="status">
              {message}
            </div>
          )}

          {error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className={styles.empty}>
              Loading reports...
            </div>
          ) : reports.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>✓</div>
              <h3>No reports found</h3>
              <p>
                {filter === "pending"
                  ? "There are no reports waiting for review."
                  : filter === "resolved"
                    ? "There are no resolved reports yet."
                    : "There are no member reports yet."}
              </p>
            </div>
          ) : (
            <div className={styles.reportList}>
              {reports.map((report) => {
                const target = report.reportedUser;
                const reporter = report.reporter;
                const busy = busyId === report.id;
                const isResolved = report.status === "resolved";

                return (
                  <article
                    className={styles.reportCard}
                    key={report.id}
                  >
                    <div className={styles.reportTop}>
                      <div>
                        <span className={styles.reportId}>
                          REPORT #
                          {report.id.slice(-7).toUpperCase()}
                        </span>

                        <h3>{report.reason}</h3>

                        <p className={styles.date}>
                          Submitted {formatDate(report.createdAt)}
                        </p>
                      </div>

                      <span
                        className={`${styles.status} ${statusClass(
                          report.status
                        )}`}
                      >
                        {isResolved ? "Resolved" : "Awaiting Review"}
                      </span>
                    </div>

                    <div className={styles.people}>
                      <div className={styles.person}>
                        <div className={styles.avatar}>
                          {target?.photos?.[0] ? (
                            <img src={target.photos[0]} alt="" />
                          ) : (
                            userName(target).charAt(0).toUpperCase()
                          )}
                        </div>

                        <div className={styles.personInfo}>
                          <span>REPORTED MEMBER</span>
                          <strong>{userName(target)}</strong>

                          {/* <small>
                            {[target?.city, target?.state]
                              .filter(Boolean)
                              .join(", ") || "Location unavailable"}
                          </small> */}

                          <small>
                            {target?.email || "Email unavailable"}
                          </small>

                          <small>
                            {target
                              ? target.isActive
                                ? "Account active"
                                : "Account suspended"
                              : "Profile deleted"}
                          </small>
                        </div>
                      </div>

                      <div className={styles.person}>
                        <div className={styles.avatarReporter}>
                          {userName(reporter)
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className={styles.personInfo}>
                          <span>REPORTED BY</span>
                          <strong>{userName(reporter)}</strong>

                          <small>
                            {reporter?.email || "Email unavailable"}
                          </small>

                          <small>
                            {reporter?.mobile || "Mobile unavailable"}
                          </small>
                        </div>
                      </div>
                    </div>

                    {report.details && (
                      <div className={styles.details}>
                        <strong>Reason and additional information</strong>
                        <p>{report.details}</p>
                      </div>
                    )}

                    <div className={styles.actions}>
                      <button
                        className={styles.viewButton}
                        disabled={!target}
                        onClick={() => openProfile(target)}
                      >
                        View member profile
                      </button>

                      {target && (
                        <button
                          className={styles.secondaryButton}
                          disabled={
                            busy || target.role === "admin"
                          }
                          onClick={() =>
                            setConfirmation({
                              report,
                              action: target.isActive
                                ? "suspend"
                                : "reactivate",
                            })
                          }
                        >
                          {target.isActive
                            ? "Suspend account"
                            : "Reactivate account"}
                        </button>
                      )}

                      <button
                        className={styles.confirmModalButton}
                        disabled={busy}
                        onClick={() =>
                          setConfirmation({
                            report,
                            action: "status",
                            status: isResolved
                              ? "pending"
                              : "resolved",
                          })
                        }
                      >
                        {isResolved
                          ? "Reopen report"
                          : "Mark as resolved"}
                      </button>

                      {target && (
                        <button
                          className={styles.deleteButton}
                          disabled={
                            busy || target.role === "admin"
                          }
                          onClick={() =>
                            setConfirmation({
                              report,
                              action: "delete",
                            })
                          }
                        >
                          Delete member profile
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </section>

      {/* Confirmation modal */}
      {confirmation && confirmationDetails && (
        <div
          className={styles.modalOverlay}
          onClick={() => {
            if (!loadingAction) {
              setConfirmation(null);
            }
          }}
        >
          <div
            className={`${styles.confirmModal} ${
              loadingAction ? styles.modalLoading : ""
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmTitle"
            onClick={(event) => event.stopPropagation()}
          >
            {loadingAction ? (
              <div className={styles.actionLoading}>
                <div className={styles.loadingSpinner}>
                  <span />
                </div>

                <h2>
                  {loadingAction === "delete"
                    ? "Deleting Profile"
                    : loadingAction === "suspend"
                      ? "Suspending Account"
                      : loadingAction === "reactivate"
                        ? "Reactivating Account"
                        : "Updating Report"}
                </h2>

                <p>
                  {loadingAction === "delete"
                    ? "Please wait while we permanently delete the profile and clean up associated photos."
                    : loadingAction === "suspend"
                      ? "Please wait while we suspend the account."
                      : loadingAction === "reactivate"
                        ? "Please wait while we restore account access."
                        : "Please wait while we update the report."}
                </p>

                <div className={styles.loadingProgress}>
                  <span />
                </div>

                <small>Please do not close this window.</small>
              </div>
            ) : (
              <>
                <div
                  className={`${styles.modalIcon} ${
                    confirmation.action === "delete"
                      ? styles.dangerIcon
                      : confirmation.action === "suspend"
                        ? styles.warningIcon
                        : styles.successIcon
                  }`}
                >
                  {confirmationDetails.icon}
                </div>

                <h2 id="confirmTitle">
                  {confirmationDetails.title}
                </h2>

                <p>{confirmationDetails.description}</p>

                {confirmation.action === "delete" && (
                  <div className={styles.permanentWarning}>
                    <strong>Important:</strong> This is a permanent
                    action. The profile cannot be restored after
                    deletion.
                  </div>
                )}

                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.cancelModalButton}
                    onClick={() => setConfirmation(null)}
                    disabled={!!loadingAction}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className={
                      confirmationDetails.warning
                        ? styles.dangerModalButton
                        : styles.confirmModalButton
                    }
                    onClick={handleConfirmation}
                    disabled={!!loadingAction}
                  >
                    {confirmationDetails.button}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}