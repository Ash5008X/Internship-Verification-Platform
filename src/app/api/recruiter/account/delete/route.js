import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import cloudinary from "@/lib/cloudinary/client";

import User from "@/models/User";
import Company from "@/models/Company";
import Internship from "@/models/Internship";
import EmailVerification from "@/models/EmailVerification";
import Notification from "@/models/Notification";
import Report from "@/models/Report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message, status) {
    return NextResponse.json(
        { success: false, message },
        { status }
    );
}

export async function DELETE(request) {
    try {
        const { user: sessionUser, error } = await requireRecruiter();

        if (error) {
            return jsonError(error.message, error.status);
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid request body.", 400);
        }

        const password =
            typeof body.password === "string" ? body.password : "";

        if (!password || password.length > 256) {
            return jsonError("Enter your current password.", 400);
        }

        await connectDB();

        const user = await User.findOne({
            _id: sessionUser._id,
            role: "recruiter",
        }).select("+passwordHash +avatarPublicId");

        if (!user) {
            return jsonError("Account not found.", 404);
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!passwordMatches) {
            return jsonError(
                "The password you entered is incorrect.",
                401
            );
        }

        const userId = user._id;
        const avatarPublicId = user.avatarPublicId;

        const session = await mongoose.startSession();

        try {
            await session.withTransaction(async () => {
                // Preserve company records and public internship listings.
                // Remove the deleted recruiter as their owner/creator.
                await Company.updateMany(
                    { createdBy: userId },
                    { $set: { createdBy: null } },
                    { session }
                );

                await Internship.updateMany(
                    {
                        $or: [
                            { createdBy: userId },
                            { "source.submittedBy": userId },
                        ],
                    },
                    {
                        $set: {
                            createdBy: null,
                            "source.submittedBy": null,
                        },
                    },
                    { session }
                );

                await EmailVerification.deleteMany(
                    { userId },
                    { session }
                );

                await Notification.deleteMany(
                    { userId },
                    { session }
                );

                await Report.deleteMany(
                    { reporterId: userId },
                    { session }
                );

                await User.deleteOne(
                    { _id: userId, role: "recruiter" },
                    { session }
                );
            });
        } finally {
            await session.endSession();
        }

        if (avatarPublicId) {
            try {
                await cloudinary.uploader.destroy(avatarPublicId, {
                    resource_type: "image",
                    invalidate: true,
                });
            } catch (cleanupError) {
                console.error(
                    "Recruiter account avatar cleanup failed:",
                    cleanupError
                );
            }
        }

        const response = NextResponse.json({
            success: true,
            message:
                "Your recruiter account has been deleted. Company records, internship listings and student applications were retained.",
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
        console.error("DELETE recruiter account error:", error);

        return jsonError(
            "Unable to delete your recruiter account. Please try again.",
            500
        );
    }
}