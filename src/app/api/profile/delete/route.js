import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import { getCurrentUser } from "@/lib/auth/session";
import cloudinary from "@/lib/cloudinary/client";
import User from "@/models/User";
import Application from "@/models/Application";
import Bookmark from "@/models/Bookmark";
import CV from "@/models/CV";
import EmailVerification from "@/models/EmailVerification";
import Notification from "@/models/Notification";
import StudentExperience from "@/models/StudentExperience";
import Report from "@/models/Report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message, status) {
    return NextResponse.json({ success: false, message }, { status });
}

export async function DELETE(request) {
    try {
        const sessionUser = await getCurrentUser();
        if (!sessionUser) return jsonError("Unauthorized.", 401);
        if (sessionUser.role !== "student") return jsonError("Student access required.", 403);

        let body;
        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid request body.", 400);
        }

        const password = typeof body.password === "string" ? body.password : "";
        if (!password || password.length > 256) return jsonError("Enter your current password.", 400);

        await connectDB();
        const user = await User.findOne({ _id: sessionUser._id, role: "student" }).select("+passwordHash +avatarPublicId");
        if (!user) return jsonError("Account not found.", 404);

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) return jsonError("The password you entered is incorrect.", 401);

        const userId = user._id;
        const avatarPublicId = user.avatarPublicId;
        const cvs = await CV.find({ userId }).select("file.storageProvider file.fileKey").lean();
        const cloudinaryCVs = cvs.filter((cv) =>
            cv.file?.storageProvider === "cloudinary" &&
            typeof cv.file?.fileKey === "string" && cv.file.fileKey.length > 0
        );

        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                // Preserve application history while removing references to deleted CV documents/files.
                await Application.updateMany(
                    { userId },
                    { $set: { cvId: null, "cvSnapshot.fileKey": null } },
                    { session }
                );

                await Bookmark.deleteMany({ userId }, { session });
                await CV.deleteMany({ userId }, { session });
                await EmailVerification.deleteMany({ userId }, { session });
                await Notification.deleteMany({ userId }, { session });
                await StudentExperience.deleteMany({ studentId: userId }, { session });
                await Report.deleteMany({ reporterId: userId }, { session });
                await User.deleteOne({ _id: userId, role: "student" }, { session });
            });
        } finally {
            await session.endSession();
        }

        // Cloudinary cleanup happens after the database transaction commits.
        for (const cv of cloudinaryCVs) {
            try {
                await cloudinary.uploader.destroy(cv.file.fileKey, {
                    resource_type: "raw",
                    type: "authenticated",
                    invalidate: true,
                });
            } catch (error) {
                console.error("Account deletion CV cleanup failed:", error);
            }
        }

        if (avatarPublicId) {
            try {
                await cloudinary.uploader.destroy(avatarPublicId, {
                    resource_type: "image",
                    invalidate: true,
                });
            } catch (error) {
                console.error("Account deletion avatar cleanup failed:", error);
            }
        }

        const response = NextResponse.json({
            success: true,
            message: "Your account has been deleted. Your internship applications were retained.",
        });
        response.cookies.set("interncheck_token", "", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 0,
        });
        return response;
    } catch (error) {
        console.error("DELETE student account error:", error);
        return jsonError("Unable to delete your account. Please try again.", 500);
    }
}
