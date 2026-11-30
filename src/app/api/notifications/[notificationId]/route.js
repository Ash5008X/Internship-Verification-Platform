import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import { getCurrentUser } from "@/lib/auth/session";
import Notification from "@/models/Notification";

export async function PATCH(request, { params }) {
    try {
        const user = await getCurrentUser();
        if (!user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

        const { notificationId } = await params;
        if (!mongoose.isValidObjectId(notificationId)) {
            return NextResponse.json({ success: false, message: "Invalid notification ID." }, { status: 400 });
        }

        await connectDB();
        const notification = await Notification.findOneAndUpdate(
            { _id: notificationId, userId: user._id },
            { $set: { isRead: true, readAt: new Date() } },
            { new: true }
        ).lean();

        if (!notification) return NextResponse.json({ success: false, message: "Notification not found." }, { status: 404 });
        return NextResponse.json({ success: true, data: notification });
    } catch (error) {
        console.error("PATCH notification error:", error);
        return NextResponse.json({ success: false, message: "Unable to update notification." }, { status: 500 });
    }
}
