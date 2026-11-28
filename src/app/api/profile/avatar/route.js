import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { connectDB } from "@/config/db";
import { getCurrentUser } from "@/lib/auth/session";
import cloudinary from "@/lib/cloudinary/client";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function jsonError(message, status) {
    return NextResponse.json({ success: false, message }, { status });
}

function detectImage(buffer) {
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return "image/jpeg";
    }

    if (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
            Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
        )
    ) {
        return "image/png";
    }

    if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        return "image/webp";
    }

    return null;
}

function uploadImage(buffer, publicId) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                resource_type: "image",
                public_id: publicId,
                overwrite: false,
                format: "webp",
                transformation: [
                    { width: 512, height: 512, crop: "limit" },
                    { quality: "auto", fetch_format: "auto" },
                ],
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );

        stream.end(buffer);
    });
}

export async function POST(request) {
    let uploadedPublicId = null;

    try {
        const user = await getCurrentUser();

        if (!user) return jsonError("Unauthorized.", 401);

        if (!["student", "recruiter"].includes(user.role)) {
            return jsonError("Unsupported account type.", 403);
        }

        const formData = await request.formData();
        const file = formData.get("file");

        if (!file || typeof file.arrayBuffer !== "function") {
            return jsonError("Select a profile photo to upload.", 400);
        }

        if (file.size < 1 || file.size > MAX_FILE_SIZE) {
            return jsonError(
                "Profile photo must be between 1 byte and 2 MB.",
                400
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const detectedType = detectImage(buffer);

        if (!detectedType || detectedType !== file.type) {
            return jsonError(
                "Only valid JPG, PNG and WebP images are supported.",
                400
            );
        }

        await connectDB();

        const currentUser = await User.findOne({
            _id: user._id,
            role: user.role,
        }).select("+avatarPublicId");

        if (!currentUser) {
            return jsonError("Account not found.", 404);
        }

        const publicId = `interncheck/avatars/${user._id}/${randomUUID()}`;
        const upload = await uploadImage(buffer, publicId);
        uploadedPublicId = upload.public_id;

        const previousPublicId = currentUser.avatarPublicId;

        currentUser.avatarUrl = upload.secure_url;
        currentUser.avatarPublicId = upload.public_id;

        await currentUser.save();

        if (previousPublicId && previousPublicId !== upload.public_id) {
            try {
                await cloudinary.uploader.destroy(previousPublicId, {
                    resource_type: "image",
                    invalidate: true,
                });
            } catch (cleanupError) {
                console.error("Previous avatar cleanup failed:", cleanupError);
            }
        }

        return NextResponse.json({
            success: true,
            message: "Profile photo updated successfully.",
            data: { avatarUrl: currentUser.avatarUrl },
        });
    } catch (error) {
        if (uploadedPublicId) {
            try {
                await cloudinary.uploader.destroy(uploadedPublicId, {
                    resource_type: "image",
                    invalidate: true,
                });
            } catch (cleanupError) {
                console.error("Avatar upload cleanup failed:", cleanupError);
            }
        }

        console.error("POST profile avatar error:", error);
        return jsonError("Unable to upload your profile photo.", 500);
    }
}