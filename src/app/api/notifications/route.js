import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getCurrentUser } from "@/lib/auth/session";
import Notification from "@/models/Notification";

export async function GET(request) {
    try {
        const user = await getCurrentUser();
        if (!user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

        const { searchParams } = new URL(request.url);
        const limit = Math.min(Math.max(Number(searchParams.get("limit") || 30), 1), 50);
        const page = Math.max(Number(searchParams.get("page") || 1), 1);
        if (!Number.isInteger(limit) || !Number.isInteger(page)) {
            return NextResponse.json({ success: false, message: "Invalid pagination parameters." }, { status: 400 });
        }

        await connectDB();
        const filter = { userId: user._id };
        const [notifications, unreadCount, total] = await Promise.all([
            Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Notification.countDocuments({ ...filter, isRead: false }),
            Notification.countDocuments(filter),
        ]);

        return NextResponse.json({
            success: true,
            data: notifications,
            unreadCount,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total },
        });
    } catch (error) {
        console.error("GET notifications error:", error);
        return NextResponse.json({ success: false, message: "Unable to fetch notifications." }, { status: 500 });
    }
}

export async function PATCH() {
    try {
        const user = await getCurrentUser();
        if (!user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

        await connectDB();
        const result = await Notification.updateMany(
            { userId: user._id, isRead: false },
            { $set: { isRead: true, readAt: new Date() } }
        );

        return NextResponse.json({ success: true, message: "All notifications marked as read.", modifiedCount: result.modifiedCount, unreadCount: 0 });
    } catch (error) {
        console.error("PATCH notifications error:", error);
        return NextResponse.json({ success: false, message: "Unable to update notifications." }, { status: 500 });
    }
}
