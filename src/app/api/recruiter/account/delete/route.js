import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import cloudinary from "@/lib/cloudinary/client";

import User from "@/models/User";
import Company from "@/models/Company";
import Internship from "@/models/Internship";
import Application from "@/models/Application";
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

function createInternshipSnapshot(internship, company) {
    return {
        title: internship.title || "Internship",
        category: internship.category || "",
        workMode: internship.workMode || "unspecified",
        location: {
            city: internship.location?.city || "",
            state: internship.location?.state || "",
            country: internship.location?.country || "",
        },
        applicationMethod: internship.applicationMethod || "external",
        applicationUrl: internship.applicationUrl || null,
        companyId: {
            name: company?.name || "Company no longer on InternCheck",
            logoUrl: company?.logoUrl || null,
            website: company?.website || null,
        },
        listingRemoved: true,
    };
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
        let companyLogoPublicIds = [];

        const session = await mongoose.startSession();

        try {
            await session.withTransaction(async () => {
                const companies = await Company.find({ createdBy: userId })
                    .select("+logoPublicId")
                    .session(session)
                    .lean();

                const companyIds = companies.map((company) => company._id);

                companyLogoPublicIds = companies
                    .map((company) => company.logoPublicId)
                    .filter(Boolean);

                const internships = companyIds.length
                    ? await Internship.find({
                        companyId: { $in: companyIds },
                    })
                        .session(session)
                        .lean()
                    : [];

                const internshipIds = internships.map(
                    (internship) => internship._id
                );

                const companyById = new Map(
                    companies.map((company) => [
                        String(company._id),
                        company,
                    ])
                );

                if (internshipIds.length) {
                    const applications = await Application.find({
                        internshipId: { $in: internshipIds },
                    })
                        .session(session)
                        .lean();

                    const internshipById = new Map(
                        internships.map((internship) => [
                            String(internship._id),
                            internship,
                        ])
                    );

                    const snapshotOperations = applications.map(
                        (application) => {
                            const internship = internshipById.get(
                                String(application.internshipId)
                            );

                            const company = internship
                                ? companyById.get(
                                    String(internship.companyId)
                                )
                                : null;

                            return {
                                updateOne: {
                                    filter: { _id: application._id },
                                    update: {
                                        $set: {
                                            internshipSnapshot:
                                                createInternshipSnapshot(
                                                    internship || {},
                                                    company
                                                ),
                                        },
                                    },
                                },
                            };
                        }
                    );

                    if (snapshotOperations.length) {
                        await Application.bulkWrite(
                            snapshotOperations,
                            { session }
                        );
                    }

                    await Internship.deleteMany(
                        { _id: { $in: internshipIds } },
                        { session }
                    );
                }

                if (companyIds.length) {
                    await Company.deleteMany(
                        {
                            _id: { $in: companyIds },
                            createdBy: userId,
                        },
                        { session }
                    );
                }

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

        const cleanupPublicIds = [
            avatarPublicId,
            ...companyLogoPublicIds,
        ].filter(Boolean);

        await Promise.all(
            cleanupPublicIds.map(async (publicId) => {
                try {
                    await cloudinary.uploader.destroy(publicId, {
                        resource_type: "image",
                        invalidate: true,
                    });
                } catch (cleanupError) {
                    console.error(
                        "Recruiter account image cleanup failed:",
                        cleanupError
                    );
                }
            })
        );

        const response = NextResponse.json({
            success: true,
            message:
                "Your recruiter account, company profile and internship listings have been deleted. Student applications were preserved as historical records.",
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