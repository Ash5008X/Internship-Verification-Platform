
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";

import { connectDB } from "@/config/db";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import { getRecruiterCompany } from "@/lib/auth/getRecruiterCompany";
import cloudinary from "@/lib/cloudinary/client";
import Company from "@/models/Company";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function jsonError(message, status = 500) {
    return NextResponse.json(
        { success: false, message },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
            },
        }
    );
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
                    {
                        width: 512,
                        height: 512,
                        crop: "limit",
                    },
                    {
                        quality: "auto",
                    },
                ],
            },
            (error, result) => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve(result);
            }
        );

        stream.end(buffer);
    });
}

export async function POST(request) {
    let uploadedPublicId = null;

    try {
        // 1. Authenticate recruiter
        const { user, error } = await requireRecruiter();

        if (error) {
            return jsonError(
                error.message || "Unauthorized.",
                error.status || 401
            );
        }

        // 2. Connect to MongoDB
        await connectDB();

        // 3. Resolve recruiter's company
        const company = await getRecruiterCompany(user._id);

        if (!company?._id) {
            return jsonError(
                "No company is associated with this recruiter.",
                404
            );
        }

        const companyId = company._id;

        // 4. Read uploaded file
        const formData = await request.formData();
        const file = formData.get("file");

        if (!file || typeof file.arrayBuffer !== "function") {
            return jsonError(
                "Please select a company logo.",
                400
            );
        }

        if (file.size === 0 || file.size > MAX_FILE_SIZE) {
            return jsonError(
                "Company logo must be under 2 MB.",
                400
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const detectedType = detectImage(buffer);

        if (!detectedType || detectedType !== file.type) {
            return jsonError(
                "Invalid image. Use JPG, PNG or WebP.",
                400
            );
        }

        // 5. Retrieve existing company directly from MongoDB
        const companies = Company.collection;

        const currentCompany = await companies.findOne(
            { _id: companyId },
            {
                projection: {
                    logoUrl: 1,
                    logoPublicId: 1,
                    name: 1,
                },
            }
        );

        if (!currentCompany) {
            return jsonError(
                "Company record not found.",
                404
            );
        }

        const previousPublicId = currentCompany.logoPublicId;

        // 6. Upload image to Cloudinary
        const publicId =
            `interncheck/company-logos/${companyId}/${randomUUID()}`;

        const upload = await uploadImage(buffer, publicId);

        if (!upload?.secure_url || !upload?.public_id) {
            throw new Error(
                "Cloudinary did not return a valid image URL."
            );
        }

        uploadedPublicId = upload.public_id;

        // 7. Save directly using native MongoDB collection.
        // This bypasses Mongoose schema caching and strict mode.

        const updateResult = await companies.updateOne(
            { _id: companyId },
            {
                $set: {
                    logoUrl: upload.secure_url,
                    logoPublicId: upload.public_id,
                    updatedAt: new Date(),
                },
            }
        );

        if (updateResult.matchedCount !== 1) {
            throw new Error(
                "MongoDB could not find the company during the update."
            );
        }

        // 8. Verify actual persisted document
        const savedCompany = await companies.findOne(
            { _id: companyId },
            {
                projection: {
                    logoUrl: 1,
                    logoPublicId: 1,
                    name: 1,
                },
            }
        );

        if (
            !savedCompany ||
            savedCompany.logoUrl !== upload.secure_url ||
            savedCompany.logoPublicId !== upload.public_id
        ) {
            throw new Error(
                "Logo persistence verification failed."
            );
        }

        // 9. Database save confirmed.
        uploadedPublicId = null;

        // Delete old image only after successful persistence.
        if (
            previousPublicId &&
            previousPublicId !== upload.public_id
        ) {
            try {
                await cloudinary.uploader.destroy(
                    previousPublicId,
                    {
                        resource_type: "image",
                        invalidate: true,
                    }
                );
            } catch (cleanupError) {
                console.error(
                    "Previous company logo cleanup failed:",
                    cleanupError
                );
            }
        }

        // 10. Return saved logo URL
        return NextResponse.json(
            {
                success: true,
                message: "Company logo saved successfully.",
                data: {
                    logoUrl: savedCompany.logoUrl,
                    companyName: savedCompany.name,
                },
            },
            {
                headers: {
                    "Cache-Control": "no-store, no-cache, max-age=0",
                },
            }
        );

    } catch (error) {
        console.error(
            "Company logo upload error:",
            error
        );

        // Clean up newly uploaded image if saving failed.
        if (uploadedPublicId) {
            try {
                await cloudinary.uploader.destroy(
                    uploadedPublicId,
                    {
                        resource_type: "image",
                        invalidate: true,
                    }
                );
            } catch (cleanupError) {
                console.error(
                    "Cloudinary cleanup failed:",
                    cleanupError
                );
            }
        }

        return jsonError(
            error.message || "Unable to save company logo.",
            500
        );
    }
}
