import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const admin = await getAdminSession();

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Admin access required." },
        { status: 401 }
      );
    }

    await connectDB();

    const db = mongoose.connection.db;
    if (!db) throw new Error("Database connection unavailable.");

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";

    const allowedStatuses = [
      "all",
      "pending",
      "reviewed",
      "resolved",
      "dismissed",
    ];

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid report status." },
        { status: 400 }
      );
    }

    const filter =
      status === "all" ? {} : { status };

    const reports = await db
      .collection("profile_reports")
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    const userIds = [
      ...new Set(
        reports.flatMap((report) => [
          String(report.reporterId),
          String(report.reportedUserId),
        ])
      ),
    ]
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const users = await db
      .collection("users")
      .find(
        { _id: { $in: userIds } },
        {
        projection: {
            _id: 1,
            email: 1,
            mobile: 1,
            firstName: 1,
            lastName: 1,
            photos: 1,
            city: 1,
            state: 1,
            isActive: 1,
            role: 1,
            createdAt: 1,
            },
        }
      )
      .toArray();

    const userMap = new Map(
      users.map((user) => [String(user._id), user])
    );

    const formattedReports = reports.map((report) => ({
      id: String(report._id),
      reason: report.reason || "Not specified",
      details: report.details || "",
      status: report.status || "pending",
      createdAt: report.createdAt || null,
      updatedAt: report.updatedAt || null,
      reporter:
        userMap.get(String(report.reporterId)) || null,
      reportedUser:
        userMap.get(String(report.reportedUserId)) || null,
    }));

    const counts = await db
      .collection("profile_reports")
      .aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    const summary = {
      total: counts.reduce((sum, item) => sum + item.count, 0),
      pending: 0,
      reviewed: 0,
      resolved: 0,
      dismissed: 0,
    };

    for (const item of counts) {
      if (item._id in summary) {
        summary[item._id as keyof typeof summary] = item.count;
      }
    }

    return NextResponse.json({
      success: true,
      reports: formattedReports,
      summary,
    });
} catch (error) {
    console.error("ADMIN_REPORTS_GET_ERROR:", error);
  
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to load reports.",
      },
      { status: 500 }
    );
  }
}