
import { cookies } from "next/headers";
import mongoose from "mongoose";

import { AUTH_COOKIE_NAME, verifyAuthToken } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";

export async function requireAdmin() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

    if (!token) {
      return {
        authorized: false as const,
        status: 401,
        message: "Please login to continue.",
      };
    }

    const session = await verifyAuthToken(token);

    if (
      !session?.userId ||
      !mongoose.Types.ObjectId.isValid(session.userId)
    ) {
      return {
        authorized: false as const,
        status: 401,
        message: "Invalid session.",
      };
    }

    await connectDB();

    const db = mongoose.connection.db;
    if (!db) throw new Error("Database unavailable.");

    const admin = await db.collection("users").findOne(
      {
        _id: new mongoose.Types.ObjectId(session.userId),
        role: "admin",
      },
      {
        projection: { _id: 1, role: 1 },
      }
    );

    if (!admin) {
      return {
        authorized: false as const,
        status: 403,
        message: "Admin access denied.",
      };
    }

    return {
      authorized: true as const,
      adminId: String(admin._id),
    };
  } catch (error) {
    console.error("ADMIN_AUTH_ERROR:", error);

    return {
      authorized: false as const,
      status: 500,
      message: "Unable to verify admin access.",
    };
  }
}