import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";

export async function GET(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;

    if (
      !secret ||
      request.headers.get("authorization") !== `Bearer ${secret}`
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    const cutoff = new Date(Date.now() - 10 * 1000);

    const expiredConversations = await Conversation.find({
      bothDeletedAt: { $lte: cutoff },
    })
      .select("_id")
      .lean();

    let deletedConversations = 0;
    let deletedMessages = 0;

    for (const item of expiredConversations) {
      // Delete only if the conversation is still expired.
      const deleted = await Conversation.findOneAndDelete({
        _id: item._id,
        bothDeletedAt: { $lte: cutoff },
      });

      if (!deleted) continue;

      const result = await Message.deleteMany({
        conversationId: item._id,
      });

      deletedConversations++;
      deletedMessages += result.deletedCount || 0;
    }

    return NextResponse.json({
      success: true,
      checked: expiredConversations.length,
      deletedConversations,
      deletedMessages,
    });
  } catch (error) {
    console.error("Conversation cleanup error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Cleanup failed",
      },
      { status: 500 },
    );
  }
}