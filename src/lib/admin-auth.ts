import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "evermilan_admin_session";

function getAdminSecret() {
  const secret = process.env.ADMIN_AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "ADMIN_AUTH_SECRET must be at least 32 characters."
    );
  }

  return new TextEncoder().encode(secret);
}

export async function createAdminToken(email: string) {
  return new SignJWT({
    email,
    role: "admin",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getAdminSecret());
}

export async function verifyAdminToken(token: string) {
  try {
    const { payload } = await jwtVerify(
      token,
      getAdminSecret(),
      { algorithms: ["HS256"] }
    );

    const configuredEmail =
      process.env.ADMIN_EMAIL?.trim().toLowerCase();

    if (
      payload.role !== "admin" ||
      typeof payload.email !== "string" ||
      !configuredEmail ||
      payload.email !== configuredEmail
    ) {
      return null;
    }

    return { email: payload.email };
  } catch {
    return null;
  }
}

export async function getAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (!token) return null;

  return verifyAdminToken(token);
}