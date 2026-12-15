import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import {
  ADMIN_COOKIE_NAME,
  createAdminToken,
} from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    const adminEmail =
      process.env.ADMIN_EMAIL?.trim().toLowerCase();

    const passwordHash = process.env.ADMIN_PASSWORD_HASH;

    if (!adminEmail || !passwordHash || !process.env.ADMIN_AUTH_SECRET) {
      console.error("Admin environment variables are missing.");

      return NextResponse.json(
        { success: false, message: "Admin login is not configured." },
        { status: 500 }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: "Email and password are required." },
        { status: 400 }
      );
    }

    const emailMatches = email === adminEmail;
    const passwordMatches = await bcrypt.compare(
      password,
      passwordHash
    );

    if (!emailMatches || !passwordMatches) {
      return NextResponse.json(
        { success: false, message: "Invalid admin credentials." },
        { status: 401 }
      );
    }

    const token = await createAdminToken(adminEmail);

    const response = NextResponse.json({
      success: true,
      message: "Admin login successful.",
      redirectTo: "/admin",
    });

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch (error) {
    console.error("ADMIN_LOGIN_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to sign in." },
      { status: 500 }
    );
  }
}