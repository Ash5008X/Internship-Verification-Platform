
import {
    enforceRateLimit,
    rateLimitResponse,
} from "@/lib/security/rateLimit";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";

import { connectDB } from "@/config/db";
import User from "@/models/User";
import EmailVerification from "@/models/EmailVerification";

import { verifyAuthToken } from "@/lib/auth/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;

function hashOTP(otp) {
    return createHmac(
        "sha256",
        process.env.OTP_HASH_SECRET || process.env.JWT_SECRET
    )
        .update(otp)
        .digest("hex");
}

function compareHashes(first, second) {
    if (!first || !second) return false;

    const firstBuffer = Buffer.from(first, "hex");
    const secondBuffer = Buffer.from(second, "hex");

    if (
        firstBuffer.length !== 32 ||
        secondBuffer.length !== 32
    ) {
        return false;
    }

    return timingSafeEqual(firstBuffer, secondBuffer);
}

export async function POST(request) {
    try {
        // 1. Rate limiting
        const rate = await enforceRateLimit(request, {
            key: "verify-otp",
            limit: 10,
            windowMs: 900000,
        });

        if (!rate.allowed) {
            return rateLimitResponse(
                NextResponse,
                rate.retryAfter
            );
        }

        // 2. Authenticate user
        const cookieStore = await cookies();

        const token = cookieStore.get("interncheck_token")?.value;

        if (!token) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please log in to verify your email.",
                },
                { status: 401 }
            );
        }

        const payload = verifyAuthToken(token);

        if (!payload?.sub || !payload?.role) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Your session is invalid. Please log in again.",
                },
                { status: 401 }
            );
        }

        // 3. Validate OTP
        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body.",
                },
                { status: 400 }
            );
        }

        const otp = String(body?.otp || "").trim();

        if (!/^\d{6}$/.test(otp)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please enter a valid six-digit OTP.",
                },
                { status: 400 }
            );
        }

        await connectDB();

        // 4. Retrieve authenticated user
        const user = await User.findById(payload.sub).select(
            "_id name email role isEmailVerified status"
        );

        if (!user || user.role !== payload.role) {
            return NextResponse.json(
                {
                    success: false,
                    message: "User account not found.",
                },
                { status: 404 }
            );
        }

        if (user.status === "suspended") {
            return NextResponse.json(
                {
                    success: false,
                    message: "This account has been suspended.",
                },
                { status: 403 }
            );
        }

        // 5. Already verified
        if (user.isEmailVerified === true) {
            return NextResponse.json({
                success: true,
                alreadyVerified: true,
                message: "Your email is already verified.",
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    isEmailVerified: true,
                    status: user.status,
                },
            });
        }

        // 6. Retrieve stored OTP
        const verification = await EmailVerification.findOne({
            userId: user._id,
        });

        if (!verification) {
            return NextResponse.json(
                {
                    success: false,
                    message: "No active verification request found. Please request a new OTP.",
                },
                { status: 404 }
            );
        }

        // 7. Check expiration
        if (verification.expiresAt.getTime() <= Date.now()) {
            await EmailVerification.deleteOne({
                _id: verification._id,
            });

            return NextResponse.json(
                {
                    success: false,
                    message: "Your OTP has expired. Please request a new one.",
                    expired: true,
                },
                { status: 400 }
            );
        }

        // 8. Check maximum attempts
        if (verification.attempts >= MAX_ATTEMPTS) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Too many incorrect attempts. Please request a new OTP.",
                },
                { status: 429 }
            );
        }

        // 9. Compare OTP hashes
        const submittedHash = hashOTP(otp);

        const isValid = compareHashes(
            submittedHash,
            verification.otpHash
        );

        if (!isValid) {
            const updatedVerification =
                await EmailVerification.findOneAndUpdate(
                    {
                        _id: verification._id,
                        attempts: { $lt: MAX_ATTEMPTS },
                        expiresAt: { $gt: new Date() },
                    },
                    {
                        $inc: { attempts: 1 },
                    },
                    {
                        new: true,
                    }
                );

            const remainingAttempts = Math.max(
                0,
                MAX_ATTEMPTS -
                    (updatedVerification?.attempts ?? MAX_ATTEMPTS)
            );

            return NextResponse.json(
                {
                    success: false,
                    message:
                        remainingAttempts > 0
                            ? "Incorrect OTP. Please try again."
                            : "Too many incorrect attempts. Please request a new OTP.",
                    remainingAttempts,
                },
                {
                    status: remainingAttempts > 0 ? 400 : 429,
                }
            );
        }

        // 10. Activate account.
        // $ne: true also matches older accounts where
        // isEmailVerified does not exist in MongoDB.

        const updatedUser = await User.findOneAndUpdate(
            {
                _id: user._id,
                role: user.role,
                isEmailVerified: { $ne: true },
                status: { $ne: "suspended" },
            },
            {
                $set: {
                    isEmailVerified: true,
                    status: "active",
                },
            },
            {
                new: true,
                runValidators: true,
            }
        ).select(
            "_id name email role isEmailVerified status"
        );

        if (!updatedUser) {
            // Check whether another request already verified the account.
            const latestUser = await User.findById(user._id)
                .select("_id name email role isEmailVerified status")
                .lean();

            if (latestUser?.isEmailVerified === true) {
                await EmailVerification.deleteOne({
                    userId: user._id,
                });

                return NextResponse.json({
                    success: true,
                    alreadyVerified: true,
                    message: "Your email is already verified.",
                    user: {
                        id: latestUser._id,
                        name: latestUser.name,
                        email: latestUser.email,
                        role: latestUser.role,
                        isEmailVerified: true,
                        status: latestUser.status,
                    },
                });
            }

            return NextResponse.json(
                {
                    success: false,
                    message: "Unable to update your account. Please try again.",
                },
                { status: 409 }
            );
        }

        // 11. Delete successfully used OTP
        await EmailVerification.deleteOne({
            userId: user._id,
        });

        // 12. Return updated account details
        return NextResponse.json(
            {
                success: true,
                message: "Your email has been successfully verified.",
                user: {
                    id: updatedUser._id,
                    name: updatedUser.name,
                    email: updatedUser.email,
                    role: updatedUser.role,
                    isEmailVerified: updatedUser.isEmailVerified,
                    status: updatedUser.status,
                },
            },
            {
                status: 200,
                headers: {
                    "Cache-Control": "no-store, no-cache, max-age=0",
                },
            }
        );

    } catch (error) {
        console.error("Verify email error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Something went wrong while verifying the OTP.",
            },
            { status: 500 }
        );
    }
}
