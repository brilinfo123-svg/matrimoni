
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/session/session";

import Conversation from "@/models/Conversation";

export async function DELETE(
  request: Request,
  context: {
    params: Promise<{
      conversationId: string;
    }>;
  },
) {
  try {
    await connectDB();

    /* =====================================================
       CURRENT USER
    ===================================================== */

    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    /* =====================================================
       CONVERSATION ID
    ===================================================== */

    const { conversationId } = await context.params;

    if (!mongoose.isValidObjectId(conversationId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid conversation ID",
        },
        { status: 400 },
      );
    }

    /* =====================================================
       FIND CONVERSATION
    ===================================================== */

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: currentUser._id,
    });

    if (!conversation) {
      return NextResponse.json(
        {
          success: false,
          message: "Conversation not found",
        },
        { status: 404 },
      );
    }

    /* =====================================================
       MAKE SURE deletedFor IS AN ARRAY
    ===================================================== */

    const deletedFor = Array.isArray(conversation.deletedFor)
      ? conversation.deletedFor
      : [];

    /* =====================================================
       CHECK CURRENT USER ALREADY DELETED
    ===================================================== */

    const currentUserAlreadyDeleted = deletedFor.some(
      (deletedUser) =>
        String(deletedUser) === String(currentUser._id),
    );

    if (currentUserAlreadyDeleted) {
      return NextResponse.json({
        success: true,
        permanentlyDeleted: false,
        alreadyDeleted: true,
        bothUsersDeleted: deletedFor.length >= 2,
        message: "Conversation is already deleted for current user",
      });
    }

    /* =====================================================
       SOFT DELETE FOR CURRENT USER
    ===================================================== */

    const updateResult = await Conversation.updateOne(
      {
        _id: conversation._id,
        participants: currentUser._id,
        deletedFor: {
          $ne: currentUser._id,
        },
      },
      {
        $addToSet: {
          deletedFor: currentUser._id,
        },
      },
    );

    if (updateResult.matchedCount === 0) {
      return NextResponse.json({
        success: true,
        permanentlyDeleted: false,
        alreadyDeleted: true,
        message: "Conversation is already deleted for current user",
      });
    }

    /* =====================================================
       GET UPDATED CONVERSATION
    ===================================================== */

    const updatedConversation = await Conversation.findById(
      conversation._id,
    ).select("_id participants deletedFor bothDeletedAt");

    if (!updatedConversation) {
      return NextResponse.json(
        {
          success: false,
          message: "Conversation not found",
        },
        { status: 404 },
      );
    }

    const updatedDeletedFor = Array.isArray(
      updatedConversation.deletedFor,
    )
      ? updatedConversation.deletedFor
      : [];

    /* =====================================================
       CHECK IF BOTH USERS DELETED
    ===================================================== */

    const bothUsersDeleted =
      updatedConversation.participants.length === 2 &&
      updatedConversation.participants.every(
        (participant) =>
          updatedDeletedFor.some(
            (deletedUser) =>
              String(deletedUser) === String(participant),
          ),
      );

    /* =====================================================
       START OR RESET 30-DAY TIMER
    ===================================================== */

    if (bothUsersDeleted) {
      await Conversation.updateOne(
        {
          _id: conversation._id,
          bothDeletedAt: null,
        },
        {
          $set: {
            bothDeletedAt: new Date(),
          },
        },
      );

      console.log("30-day cleanup timer started:", {
        conversationId: String(conversation._id),
        deletedFor: updatedDeletedFor.map(String),
      });
    } else {
      await Conversation.updateOne(
        {
          _id: conversation._id,
        },
        {
          $set: {
            bothDeletedAt: null,
          },
        },
      );
    }

    /* =====================================================
       RESPONSE
    ===================================================== */

    return NextResponse.json({
      success: true,
      permanentlyDeleted: false,
      alreadyDeleted: false,
      bothUsersDeleted,
      bothDeletedAt: bothUsersDeleted
        ? updatedConversation.bothDeletedAt || new Date()
        : null,
      message: bothUsersDeleted
        ? "Both users deleted the conversation. 30-day cleanup timer started."
        : "Conversation deleted for current user.",
    });
  } catch (error) {
    console.error(
      "Delete conversation API error:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete conversation",
      },
      { status: 500 },
    );
  }
}
