
"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  FiBell,
  FiHeart,
  FiLogOut,
  FiMessageCircle,
  FiSearch,
  FiUser,
  FiUsers,
} from "react-icons/fi";

import { useFavorites } from "@/components/FavoritesProvider/FavoritesProvider";
import { useMessageNotifications } from "@/components/MessageNotificationProvider/MessageNotificationProvider";

import styles from "./index.module.scss";

const navigation = [
  { label: "Setting", href: "/settings", icon: FiBell },
  { label: "Discover", href: "/search", icon: FiSearch },
  { label: "Matches", href: "/matches", icon: FiUsers },
  { label: "Favorites", href: "/favorites", icon: FiHeart },
  { label: "Messages", href: "/messages", icon: FiMessageCircle },
];

type CurrentUser = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  photos?: string | string[];
};

type MeResponse = {
  success?: boolean;
  user?: CurrentUser;
};

export default function Header() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [imageError, setImageError] = useState(false);

  const { unreadCount } = useMessageNotifications();
  const { favoriteIds } = useFavorites();

  const favoriteCount = favoriteIds.length;
  const formattedFavoriteCount =
    favoriteCount > 99 ? "99+" : favoriteCount;

  const formattedUnreadCount =
    unreadCount > 99 ? "99+" : unreadCount;

  const isLoggedIn = !isLoadingUser && Boolean(user);

  const loadCurrentUser = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!response.ok) {
        setUser(null);
        return;
      }

      const data: MeResponse = await response.json();
      setUser(data.success && data.user ? data.user : null);
    } catch (error) {
      console.error("HEADER_AUTH_ERROR:", error);
      setUser(null);
    } finally {
      setIsLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    void loadCurrentUser();

    const handleAuthChange = () => {
      setIsLoadingUser(true);
      void loadCurrentUser();
    };

    window.addEventListener("auth-change", handleAuthChange);

    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
    };
  }, [loadCurrentUser]);

  const firstName = user?.firstName?.trim() || "";
  const lastName = user?.lastName?.trim() || "";

  const userName =
    `${firstName} ${lastName}`.trim() || "My Account";

  const userInitials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "U";

  const profilePhoto = Array.isArray(user?.photos)
    ? user.photos[0] || ""
    : user?.photos || "";

  useEffect(() => {
    setImageError(false);
  }, [profilePhoto]);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout request failed");
      }

      setUser(null);
      window.dispatchEvent(new Event("auth-change"));
      window.location.assign("/");
    } catch (error) {
      console.error("LOGOUT_ERROR:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const renderAvatar = (mobile = false) => {
    const avatarClass = mobile
      ? styles.mobileAccountAvatar
      : styles.userAvatar;

    const imageClass = mobile
      ? styles.mobileAccountAvatarImage
      : styles.userAvatarImage;

    const initialsClass = mobile
      ? styles.mobileUserInitials
      : styles.userInitials;

    if (profilePhoto && !imageError) {
      return (
        <span className={avatarClass}>
          <img
            src={profilePhoto}
            alt=""
            className={imageClass}
            onError={() => setImageError(true)}
          />
        </span>
      );
    }

    return (
      <span className={avatarClass}>
        <span className={initialsClass}>{userInitials}</span>
      </span>
    );
  };

  const renderNavigationItems = () =>
    navigation.map((item) => {
      const Icon = item.icon;

      const isMessages = item.href === "/messages";
      const isFavorites = item.href === "/favorites";

      const showBadge =
        (isMessages && unreadCount > 0) ||
        (isFavorites && favoriteCount > 0);

      const badgeCount = isMessages
        ? formattedUnreadCount
        : formattedFavoriteCount;

      return (
        <Link
          key={item.href}
          href={item.href}
          className={styles.navLink}
        >
          <span className={styles.messageNavIcon}>
            <Icon aria-hidden="true" />

            {showBadge && (
              <span
                className={styles.messageBadge}
                aria-label={
                  isMessages
                    ? `${unreadCount} unread messages`
                    : `${favoriteCount} favorite profiles`
                }
              >
                {badgeCount}
              </span>
            )}
          </span>

          <span>{item.label}</span>
        </Link>
      );
    });

  const renderBottomNavigation = () =>
    navigation.map((item) => {
      const Icon = item.icon;

      const isMessages = item.href === "/messages";
      const isFavorites = item.href === "/favorites";

      const showBadge =
        (isMessages && unreadCount > 0) ||
        (isFavorites && favoriteCount > 0);

      const badgeCount = isMessages
        ? formattedUnreadCount
        : formattedFavoriteCount;

      return (
        <Link
          key={item.href}
          href={item.href}
          className={styles.bottomNavLink}
        >
          <span className={styles.bottomNavIcon}>
            <Icon aria-hidden="true" />

            {showBadge && (
              <span
                className={styles.bottomNavBadge}
                aria-label={
                  isMessages
                    ? `${unreadCount} unread messages`
                    : `${favoriteCount} favorite profiles`
                }
              >
                {badgeCount}
              </span>
            )}
          </span>

          <span className={styles.bottomNavLabel}>
            {item.label}
          </span>
        </Link>
      );
    });

  return (
    <>
      <header className={styles.header}>
        <div className={styles.container}>
          {/* Logo */}
          <Link
            href="/"
            className={styles.logo}
            aria-label="EverMilan home"
          >
            <Image
              src="/public/images/logo/EverMilan.png"
              alt="EverMilan"
              width={200}
              height={100}
              priority
            />
          </Link>

          {/* Desktop navigation */}
          <nav
            className={styles.desktopNav}
            aria-label="Main navigation"
          >
            {renderNavigationItems()}
          </nav>

          {/* Desktop actions */}
          <div className={styles.desktopActions}>
            {isLoadingUser ? (
              <div className={styles.authLoading} aria-hidden="true" />
            ) : isLoggedIn ? (
              <>
                <Link
                  href="/profile"
                  className={styles.userButton}
                  aria-label={`Open ${userName}'s profile`}
                >
                  {renderAvatar()}
                  <span className={styles.userName}>{userName}</span>
                </Link>

                <button
                  type="button"
                  className={styles.logoutButton}
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  <FiLogOut aria-hidden="true" />
                  <span>
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </span>
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className={styles.loginButton}>
                  <FiUser aria-hidden="true" />
                  <span>Login</span>
                </Link>

                <Link
                  href="/register"
                  className={styles.registerButton}
                >
                  Create Profile
                </Link>
              </>
            )}
          </div>

          {/* Mobile profile */}
          <div className={styles.mobileProfile}>
            {isLoadingUser ? (
              <div className={styles.authLoading} aria-hidden="true" />
            ) : isLoggedIn ? (
              <Link
                href="/profile"
                className={styles.mobileProfileLink}
                aria-label={`Open ${userName}'s profile`}
              >
                {renderAvatar(true)}

                <span className={styles.mobileProfileName}>
                  {userName}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className={styles.mobileLogin}
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation */}
      {isLoggedIn && (
        <nav
          className={styles.mobileBottomNav}
          aria-label="Mobile navigation"
        >
          {renderBottomNavigation()}
        </nav>
      )}
    </>
  );
}
