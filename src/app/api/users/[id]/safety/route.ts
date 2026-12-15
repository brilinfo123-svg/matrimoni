import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import mongoose from "mongoose";

import { connectDB } from "@/lib/mongodb";
import { verifyAuthToken } from "@/lib/auth";

const REPORT_REASONS = [
  "Fake profile or identity",
  "Inappropriate photos",
  "Harassment or abusive behaviour",
  "Asking for money or financial fraud",
  "Spam or suspicious activity",
  "Misleading information",
  "Other",
];

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function getAuthenticatedUserId() {
  const cookieStore = await cookies();
  const token = cookieStore.get("matrimonial_session")?.value;

  if (!token) return null;

  const session = await verifyAuthToken(token);

  if (!session?.userId) return null;

  return String(session.userId);
}

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const userId = await getAuthenticatedUserId();

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json(
        { success: false, message: "Please login to continue." },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid profile ID." },
        { status: 400 }
      );
    }

    await connectDB();

    const db = mongoose.connection.db;
    if (!db) throw new Error("Database connection unavailable.");

    const currentUserId = new mongoose.Types.ObjectId(userId);
    const targetId = new mongoose.Types.ObjectId(id);

    const currentUser = await db.collection("users").findOne(
      { _id: currentUserId },
      { projection: { blockedUsers: 1 } }
    );

    const blockedUsers = Array.isArray(currentUser?.blockedUsers)
      ? currentUser.blockedUsers
      : [];

    const isBlocked = blockedUsers.some(
      (blockedId: unknown) => String(blockedId) === id
    );

    const existingReport = await db.collection("profile_reports").findOne(
      {
        reporterId: currentUserId,
        reportedUserId: targetId,
      },
      { projection: { _id: 1 } }
    );

    return NextResponse.json({
      success: true,
      isBlocked,
      hasReported: Boolean(existingReport),
    });
  } catch (error) {
    console.error("PROFILE_SAFETY_STATUS_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load safety status." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const userId = await getAuthenticatedUserId();

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json(
        { success: false, message: "Please login to continue." },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid profile ID." },
        { status: 400 }
      );
    }

    if (userId === id) {
      return NextResponse.json(
        { success: false, message: "You cannot report or block your own profile." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const action = String(body.action || "");

    if (!["report", "block", "unblock"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid action." },
        { status: 400 }
      );
    }

    await connectDB();

    const db = mongoose.connection.db;
    if (!db) throw new Error("Database connection unavailable.");

    const users = db.collection("users");
    const reports = db.collection("profile_reports");

    const currentUserId = new mongoose.Types.ObjectId(userId);
    const targetId = new mongoose.Types.ObjectId(id);

    const targetUser = await users.findOne(
      { _id: targetId },
      { projection: { _id: 1 } }
    );

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "This profile no longer exists." },
        { status: 404 }
      );
    }

    if (action === "block") {
      await users.updateOne(
        { _id: currentUserId },
        { $addToSet: { blockedUsers: targetId } }
      );

      return NextResponse.json({
        success: true,
        message: "Profile blocked successfully.",
        isBlocked: true,
      });
    }

    if (action === "unblock") {
      await users.updateOne(
        { _id: currentUserId },
        { $pull: { blockedUsers: targetId } } as any
      );

      return NextResponse.json({
        success: true,
        message: "Profile unblocked successfully.",
        isBlocked: false,
      });
    }

    const reason = String(body.reason || "").trim();
    const details = String(body.details || "").trim();

    if (!REPORT_REASONS.includes(reason)) {
      return NextResponse.json(
        { success: false, message: "Please select a valid report reason." },
        { status: 400 }
      );
    }

    if (details.length > 1000) {
      return NextResponse.json(
        { success: false, message: "Details must be 1000 characters or fewer." },
        { status: 400 }
      );
    }

    const alreadyReported = await reports.findOne({
      reporterId: currentUserId,
      reportedUserId: targetId,
    });

    if (alreadyReported) {
      return NextResponse.json({
        success: true,
        message: "You have already reported this profile.",
        hasReported: true,
      });
    }

    await reports.insertOne({
      reporterId: currentUserId,
      reportedUserId: targetId,
      reason,
      details,
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      message: "Report submitted. Thank you for helping keep EverMilan safe.",
      hasReported: true,
    });
  } catch (error) {
    console.error("PROFILE_SAFETY_ACTION_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to complete this action. Please try again." },
      { status: 500 }
    );
  }
}