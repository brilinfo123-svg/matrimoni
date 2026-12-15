import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import nodemailer from "nodemailer";

import { connectDB } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// --------------------------------------------------
// CLOUDINARY CONFIGURATION
// --------------------------------------------------

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// --------------------------------------------------
// ADMIN AUTHORIZATION
// --------------------------------------------------

async function authorizeAdmin() {
  return getAdminSession();
}

// --------------------------------------------------
// COMMON HELPERS
// --------------------------------------------------

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

function getTextValue(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return "";
}

function getUserDisplayName(user: any): string {
  const firstName = getTextValue(user?.firstName);
  const lastName = getTextValue(user?.lastName);

  const fullName = [firstName, lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return (
    fullName ||
    getTextValue(user?.fullName, user?.name) ||
    "EverMilan Member"
  );
}

// --------------------------------------------------
// EMAIL CONFIGURATION
// --------------------------------------------------

async function sendAccountNotificationEmail({
  email,
  name,
  subject,
  heading,
  message,
}: {
  email: string;
  name?: string;
  subject: string;
  heading: string;
  message: string;
}) {
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASSWORD;
  const smtpHost =
    process.env.SMTP_HOST || "smtp.gmail.com";

  if (!smtpUser || !smtpPassword) {
    throw new Error("SMTP email credentials are missing.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: 587,
    secure: false,
    auth: {
      user: smtpUser,
      pass: smtpPassword,
    },
    authMethod: "LOGIN",
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://evermilan.vercel.app"
  ).replace(/\/+$/, "");

  const contactUrl = `${appUrl}/contact`;

  const displayName =
    name?.trim() || "EverMilan Member";

  const safeName = escapeHtml(displayName);
  const safeHeading = escapeHtml(heading);
  const safeMessage = escapeHtml(message);

  const emailResult = await transporter.sendMail({
    from: {
      name: "EverMilan",
      address: smtpUser,
    },
    to: email,
    subject,
    text: `
Hello ${displayName},

${message}

If you have questions or need assistance, please visit:
${contactUrl}

Regards,
EverMilan Support Team
    `,
    html: `
      <div style="
        margin:0;
        padding:35px 12px;
        background:#FAF7F8;
        font-family:Arial,Helvetica,sans-serif;
      ">
        <div style="
          max-width:580px;
          margin:0 auto;
          background:#ffffff;
          border:1px solid #EFE2E7;
          border-radius:14px;
          overflow:hidden;
        ">
          <div style="
            background:#7E2648;
            padding:28px 30px;
            text-align:center;
          ">
            <h1 style="
              margin:0;
              color:#ffffff;
              font-size:27px;
            ">
              EverMilan
            </h1>

            <p style="
              margin:8px 0 0;
              color:#F8E8EE;
              font-size:13px;
            ">
              Where hearts find home
            </p>
          </div>

          <div style="padding:32px 30px;">
            <p style="
              margin:0 0 18px;
              color:#51464C;
              font-size:15px;
            ">
              Hello ${safeName},
            </p>

            <h2 style="
              margin:0 0 16px;
              color:#7E2648;
              font-size:22px;
              line-height:1.4;
            ">
              ${safeHeading}
            </h2>

            <p style="
              margin:0;
              color:#51464C;
              font-size:14px;
              line-height:1.8;
              white-space:pre-line;
            ">
              ${safeMessage}
            </p>

            <div style="
              margin-top:28px;
              padding-top:22px;
              border-top:1px solid #EFE2E7;
            ">
              <p style="
                margin:0 0 16px;
                color:#51464C;
                font-size:14px;
                line-height:1.7;
              ">
                If you have questions or need clarification,
                our support team is available to assist you.
              </p>

              <a
                href="${contactUrl}"
                style="
                  display:inline-block;
                  background:#7E2648;
                  color:#ffffff;
                  text-decoration:none;
                  padding:13px 25px;
                  border-radius:7px;
                  font-size:14px;
                  font-weight:bold;
                "
              >
                Contact Support
              </a>
            </div>

            <p style="
              margin:30px 0 0;
              color:#51464C;
              font-size:14px;
              line-height:1.7;
            ">
              Regards,<br />
              <strong style="color:#7E2648;">
                EverMilan Support Team
              </strong>
            </p>
          </div>

          <div style="
            background:#FAF7F8;
            border-top:1px solid #EFE2E7;
            padding:20px 25px;
            text-align:center;
          ">
            <p style="
              margin:0 0 7px;
              color:#82737B;
              font-size:12px;
            ">
              This is an official account notification from EverMilan.
            </p>

            <p style="
              margin:0;
              color:#82737B;
              font-size:12px;
            ">
              © ${new Date().getFullYear()} EverMilan. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    `,
  });

  console.log("EVERMILAN_NOTIFICATION_EMAIL_SENT:", {
    messageId: emailResult.messageId,
    accepted: emailResult.accepted,
    rejected: emailResult.rejected,
  });

  return emailResult;
}

// --------------------------------------------------
// CLOUDINARY HELPERS
// --------------------------------------------------

function checkCloudinaryCredentials() {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new Error("Cloudinary credentials are missing.");
  }
}

// Extract Cloudinary public ID.
// Expected URL:
// https://res.cloudinary.com/CLOUD_NAME/image/upload/
// transformations/v123/folder/image.png

function getCloudinaryPublicId(
  imageUrl: string
): string | null {
  try {
    const url = new URL(imageUrl);

    const cloudName =
      process.env.CLOUDINARY_CLOUD_NAME;

    if (
      url.protocol !== "https:" ||
      url.hostname !== "res.cloudinary.com" ||
      !cloudName
    ) {
      return null;
    }

    const parts = url.pathname
      .split("/")
      .filter(Boolean);

    // Cloudinary path:
    // [0] cloud name
    // [1] image
    // [2] upload

    if (
      parts[0] !== cloudName ||
      parts[1] !== "image" ||
      parts[2] !== "upload"
    ) {
      return null;
    }

    const uploadIndex = parts.indexOf("upload");

    const versionIndex = parts.findIndex(
      (part, index) =>
        index > uploadIndex &&
        /^v\d+$/.test(part)
    );

    if (versionIndex === -1) {
      return null;
    }

    const publicIdParts = parts.slice(
      versionIndex + 1
    );

    if (!publicIdParts.length) {
      return null;
    }

    const decodedParts = publicIdParts.map(
      (part) => decodeURIComponent(part)
    );

    const lastIndex = decodedParts.length - 1;

    decodedParts[lastIndex] =
      decodedParts[lastIndex].replace(/\.[^/.]+$/, "");

    return decodedParts.join("/") || null;
  } catch (error) {
    console.error(
      "CLOUDINARY_PUBLIC_ID_EXTRACTION_ERROR:",
      error
    );

    return null;
  }
}

// Registration-temp is shared.
// Only URLs stored in the target user's MongoDB photos
// array are processed by deleteCloudinaryPhotos().

function isAllowedPublicId(
  publicId: string,
  userId: string
) {
  const allowedPrefixes = [
    `matrimonial/profiles/${userId}/`,
    `evermilan/profiles/${userId}/`,
    "matrimonial/registration-temp/",
    "evermilan/registration-temp/",
  ];

  return allowedPrefixes.some((prefix) =>
    publicId.startsWith(prefix)
  );
}

function isCloudinaryNotFound(error: any): boolean {
  const statusCode =
    error?.http_code ?? error?.error?.http_code;

  const message =
    error?.message ?? error?.error?.message ?? "";

  return (
    statusCode === 404 ||
    message.includes("Folder doesn't exist")
  );
}

// --------------------------------------------------
// DELETE SAVED USER PHOTOS
// --------------------------------------------------

async function deleteCloudinaryPhotos(
  photos: unknown[],
  userId: string
): Promise<number> {
  const uniquePhotos = [
    ...new Set(
      photos.filter(
        (photo): photo is string =>
          typeof photo === "string" &&
          photo.trim().length > 0
      )
    ),
  ];

  if (uniquePhotos.length === 0) {
    console.log("No saved Cloudinary photos found.");
    return 0;
  }

  checkCloudinaryCredentials();

  const results = await Promise.all(
    uniquePhotos.map(async (photoUrl) => {
      const publicId =
        getCloudinaryPublicId(photoUrl);

      if (
        !publicId ||
        !isAllowedPublicId(publicId, userId)
      ) {
        return {
          success: false,
          message:
            "Invalid or unsupported Cloudinary photo URL.",
          photoUrl,
          publicId,
        };
      }

      try {
        console.log("ADMIN_CLOUDINARY_DELETE:", {
          userId,
          publicId,
        });

        const result =
          await cloudinary.uploader.destroy(
            publicId,
            {
              resource_type: "image",
              type: "upload",
              invalidate: true,
            }
          );

        return {
          success:
            result.result === "ok" ||
            result.result === "not found",
          result: result.result,
          publicId,
        };
      } catch (error: any) {
        if (isCloudinaryNotFound(error)) {
          return {
            success: true,
            result: "not found",
            publicId,
          };
        }

        return {
          success: false,
          message:
            error?.message ||
            "Cloudinary deletion failed.",
          publicId,
        };
      }
    })
  );

  const failed = results.filter(
    (result) => !result.success
  );

  if (failed.length > 0) {
    console.error(
      "Cloudinary photo deletion failures:",
      failed
    );

    throw new Error(
      `${failed.length} photo(s) could not be deleted from Cloudinary.`
    );
  }

  console.log(
    `Admin deleted ${results.length} saved Cloudinary photo(s).`
  );

  return results.length;
}

// --------------------------------------------------
// DELETE A SPECIFIC USER CLOUDINARY FOLDER
// --------------------------------------------------

async function deleteCloudinaryFolder(
  folderPath: string
) {
  try {
    let nextCursor: string | undefined;

    do {
      const result =
        await cloudinary.api.resources_by_asset_folder(
          folderPath,
          {
            max_results: 500,
            ...(nextCursor
              ? { next_cursor: nextCursor }
              : {}),
          }
        );

      const resources = result.resources || [];

      const imageIds = resources
        .filter(
          (item: any) =>
            item.resource_type === "image" &&
            item.type === "upload"
        )
        .map((item: any) => item.public_id)
        .filter(Boolean);

      for (let i = 0; i < imageIds.length; i += 100) {
        const batch = imageIds.slice(i, i + 100);

        const deleteResult =
          await cloudinary.api.delete_resources(
            batch,
            {
              resource_type: "image",
              type: "upload",
              invalidate: true,
            }
          );

        const failed = Object.entries(
          deleteResult.deleted || {}
        ).filter(
          ([, status]) =>
            status !== "deleted" &&
            status !== "not_found"
        );

        if (failed.length > 0) {
          throw new Error(
            "Cloudinary profile image deletion failed: " +
              JSON.stringify(failed)
          );
        }
      }

      nextCursor = result.next_cursor || undefined;
    } while (nextCursor);

    const remaining =
      await cloudinary.api.resources_by_asset_folder(
        folderPath,
        {
          max_results: 1,
        }
      );

    if ((remaining.resources || []).length > 0) {
      throw new Error(
        `Cloudinary folder still contains assets: ${folderPath}`
      );
    }

    await cloudinary.api.delete_folder(folderPath);

    console.log(
      "Cloudinary folder deleted:",
      folderPath
    );

    return {
      deleted: true,
      alreadyAbsent: false,
    };
  } catch (error: any) {
    if (isCloudinaryNotFound(error)) {
      console.log(
        "Cloudinary folder already absent:",
        folderPath
      );

      return {
        deleted: false,
        alreadyAbsent: true,
      };
    }

    console.error(
      "Cloudinary folder cleanup failed:",
      folderPath,
      error
    );

    throw error;
  }
}

// --------------------------------------------------
// DELETE ALL SUPPORTED USER PROFILE FOLDERS
// --------------------------------------------------

async function deleteUserCloudinaryFolder(
  userId: string
) {
  checkCloudinaryCredentials();

  const folders = [
    `matrimonial/profiles/${userId}`,
    `evermilan/profiles/${userId}`,
  ];

  const results = [];

  for (const folderPath of folders) {
    results.push(
      await deleteCloudinaryFolder(folderPath)
    );
  }

  return {
    deleted: results.some(
      (result) => result.deleted
    ),
    alreadyAbsent: results.every(
      (result) => result.alreadyAbsent
    ),
  };
}

// --------------------------------------------------
// PATCH: REPORT STATUS / SUSPEND / REACTIVATE
// --------------------------------------------------

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const admin = await authorizeAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Admin access required.",
        },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid report ID.",
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const action = String(body.action || "");

    const dbStatus = ["pending", "resolved"].includes(
        String(body.status)
      )
        ? String(body.status)
        : "";

    await connectDB();

    const db = mongoose.connection.db;

    if (!db) {
      throw new Error("Database connection unavailable.");
    }

    const reports = db.collection("profile_reports");
    const users = db.collection("users");

    const report = await reports.findOne({
      _id: new mongoose.Types.ObjectId(id),
    });

    if (!report) {
      return NextResponse.json(
        {
          success: false,
          message: "Report not found.",
        },
        { status: 404 }
      );
    }

    // Status-only update does not send an email.
    if (action === "status") {
      if (!dbStatus) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid report status.",
          },
          { status: 400 }
        );
      }

      await reports.updateOne(
        { _id: report._id },
        {
          $set: {
            status: dbStatus,
            updatedAt: new Date(),
          },
        }
      );

      return NextResponse.json({
        success: true,
        message: `Report marked as ${dbStatus}.`,
      });
    }

    // Suspend or reactivate account.
    if (
      action === "suspend" ||
      action === "reactivate"
    ) {
      const reportedUserId = report.reportedUserId;

      if (!reportedUserId) {
        return NextResponse.json(
          {
            success: false,
            message: "Reported user not found.",
          },
          { status: 404 }
        );
      }

      const targetUser = await users.findOne(
        { _id: reportedUserId },
        {
          projection: {
            role: 1,
            email: 1,
            firstName: 1,
            lastName: 1,
            fullName: 1,
            name: 1,
          },
        }
      );

      if (!targetUser) {
        return NextResponse.json(
          {
            success: false,
            message: "Profile no longer exists.",
          },
          { status: 404 }
        );
      }

      if (targetUser.role === "admin") {
        return NextResponse.json(
          {
            success: false,
            message: "Admin accounts cannot be suspended here.",
          },
          { status: 403 }
        );
      }

      const updateResult = await users.updateOne(
        { _id: reportedUserId },
        {
          $set: {
            isActive: action === "reactivate",
            updatedAt: new Date(),
          },
        }
      );

      if (updateResult.matchedCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "User account could not be updated.",
          },
          { status: 404 }
        );
      }

      let emailSent = false;

      const notificationEmail =
        typeof targetUser.email === "string"
          ? targetUser.email.trim()
          : "";

      if (!notificationEmail) {
        console.error(
          `ACCOUNT_${action.toUpperCase()}_EMAIL_SKIPPED:`,
          "Target user email address is missing.",
          { userId: String(reportedUserId) }
        );
      } else {
        try {
          const isSuspending = action === "suspend";

          const emailResult =
            await sendAccountNotificationEmail({
              email: notificationEmail,
              name: getUserDisplayName(targetUser),

              subject: isSuspending
                ? "Important: Your EverMilan Account Has Been Suspended"
                : "Update: Your EverMilan Account Has Been Reactivated",

              heading: isSuspending
                ? "Account Suspension Notice"
                : "Your Account Is Active Again",

              message: isSuspending
                ? "During a recent review, we identified activity associated with your profile that may not comply with EverMilan's Community Guidelines. As a result, your account has been temporarily suspended and access is currently restricted. If you believe this action was taken in error or need further clarification, please contact our support team."
                : "Following a review, your EverMilan account has been reactivated and access has been restored. You may now sign in and continue using the platform. We encourage you to review and follow our Community Guidelines to help maintain a safe and respectful community.",
            });

          emailSent = true;

          console.log(
            `ACCOUNT_${action.toUpperCase()}_EMAIL_SUCCESS:`,
            {
              userId: String(reportedUserId),
              email: notificationEmail,
              messageId: emailResult.messageId,
              accepted: emailResult.accepted,
              rejected: emailResult.rejected,
            }
          );
        } catch (emailError) {
          console.error(
            `ACCOUNT_${action.toUpperCase()}_EMAIL_ERROR:`,
            emailError
          );
        }
      }

      return NextResponse.json({
        success: true,
        message:
          action === "suspend"
            ? "Profile suspended successfully."
            : "Profile reactivated successfully.",
        emailSent,
      });
    }

    return NextResponse.json(
      {
        success: false,
        message: "Invalid action.",
      },
      { status: 400 }
    );
  } catch (error) {
    console.error(
      "ADMIN_REPORT_ACTION_ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete admin action.",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// DELETE: USER + CLOUDINARY PHOTOS + PROFILE FOLDERS
// --------------------------------------------------

export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const admin = await authorizeAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Admin access required.",
        },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid report ID.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const db = mongoose.connection.db;

    if (!db) {
      throw new Error("Database connection unavailable.");
    }

    const reports = db.collection("profile_reports");
    const users = db.collection("users");

    const report = await reports.findOne({
      _id: new mongoose.Types.ObjectId(id),
    });

    if (!report) {
      return NextResponse.json(
        {
          success: false,
          message: "Report not found.",
        },
        { status: 404 }
      );
    }

    const targetId = report.reportedUserId;

    if (!targetId) {
      return NextResponse.json(
        {
          success: false,
          message: "Reported profile not found.",
        },
        { status: 404 }
      );
    }

    const targetUser = await users.findOne(
      { _id: targetId },
      {
        projection: {
          role: 1,
          photos: 1,
          email: 1,
          firstName: 1,
          lastName: 1,
          fullName: 1,
          name: 1,
        },
      }
    );

    if (!targetUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Profile has already been deleted.",
        },
        { status: 404 }
      );
    }

    if (targetUser.role === "admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Admin accounts cannot be deleted here.",
        },
        { status: 403 }
      );
    }

    // Preserve notification information before deletion.
    const notificationEmail =
      typeof targetUser.email === "string"
        ? targetUser.email.trim()
        : "";

    const notificationName =
      getUserDisplayName(targetUser);

    const userId = String(targetId);

    const photos = Array.isArray(targetUser.photos)
      ? targetUser.photos
      : [];

    // Delete saved profile photos.
    // Includes saved registration-temp URLs.
    const deletedPhotoCount =
      await deleteCloudinaryPhotos(
        photos,
        userId
      );

    // Clean up both supported user-specific folders.
    const folderResult =
      await deleteUserCloudinaryFolder(userId);

    // Permanently delete the account only after
    // Cloudinary cleanup succeeds.
    const deleteResult = await users.deleteOne({
      _id: targetId,
    });

    if (deleteResult.deletedCount === 0) {
      throw new Error(
        "Cloudinary cleanup completed, but the account could not be deleted."
      );
    }

    // Remove references from other users.
    await users.updateMany(
      {},
      {
        $pull: {
          favorites: targetId,
          unlockedProfiles: targetId,
          blockedUsers: targetId,
        },
      } as any
    );

    // Preserve report history.
    // Do not mark reports as resolved just because the account
    // was deleted. The GET API will hide reports for deleted users.
    await reports.updateMany(
        { reportedUserId: targetId },
        {
        $set: {
            updatedAt: new Date(),
            adminNote:
            "Reported profile permanently deleted.",
        },
        }
    );

    console.log(
      "Admin permanently deleted user:",
      userId
    );

    // Send deletion notification after successful deletion.
    let emailSent = false;

    if (!notificationEmail) {
      console.error(
        "ACCOUNT_DELETION_EMAIL_SKIPPED:",
        "Target user email address is missing.",
        { userId }
      );
    } else {
      try {
        const emailResult =
          await sendAccountNotificationEmail({
            email: notificationEmail,
            name: notificationName,

            subject:
              "Important: Your EverMilan Account Has Been Permanently Deleted",

            heading:
              "Account Permanently Deleted",

            message:
              "Following a review, we determined that activity associated with your profile did not comply with EverMilan's Community Guidelines. As a result, your account has been permanently deleted, and your profile and associated photos have been removed from our platform. This action is final. If you have questions about this decision, please contact our support team.",
          });

        emailSent = true;

        console.log(
          "ACCOUNT_DELETION_EMAIL_SUCCESS:",
          {
            userId,
            email: notificationEmail,
            messageId: emailResult.messageId,
            accepted: emailResult.accepted,
            rejected: emailResult.rejected,
          }
        );
      } catch (emailError) {
        console.error(
          "ACCOUNT_DELETION_EMAIL_ERROR:",
          emailError
        );
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "Profile, Cloudinary photos and profile folders deleted successfully.",
      deletedPhotoCount,
      profileFolderDeleted: folderResult.deleted,
      profileFolderAlreadyAbsent:
        folderResult.alreadyAbsent,
      emailSent,
    });
  } catch (error) {
    console.error(
      "ADMIN_PROFILE_DELETE_ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to delete profile and Cloudinary photos.",
      },
      { status: 500 }
    );
  }
}