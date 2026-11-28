import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import Internship from "@/models/Internship";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import { getRecruiterCompany } from "@/lib/auth/getRecruiterCompany";
import { assessInternship } from "@/lib/verification/verificationService";

export async function POST(request, { params }) {
    try {
        const { internshipId } = await params;

        if (!mongoose.isValidObjectId(internshipId)) {
            return NextResponse.json(
                { success: false, message: "Invalid internship ID." },
                { status: 400 }
            );
        }

        const { user, error } = await requireRecruiter();
        if (error) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: error.status }
            );
        }

        await connectDB();

        const company = await getRecruiterCompany(user._id);
        if (!company) {
            return NextResponse.json(
                { success: false, message: "Internship not found." },
                { status: 404 }
            );
        }

        const internship = await Internship.findOne({
            _id: internshipId,
            companyId: company._id,
            createdBy: user._id,
        }).select("_id");

        if (!internship) {
            return NextResponse.json(
                { success: false, message: "Internship not found." },
                { status: 404 }
            );
        }

        let body = {};
        try {
            body = await request.json();
        } catch {
            body = {};
        }

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, message: "Invalid assessment signals." },
                { status: 400 }
            );
        }

        const allowedSignals = [
            "applicationFeeRequired",
            "upfrontPaymentRequired",
            "requiresManualReview",
        ];

        for (const key of allowedSignals) {
            if (Object.hasOwn(body, key) && typeof body[key] !== "boolean") {
                return NextResponse.json(
                    { success: false, message: `Invalid assessment signal: ${key}.` },
                    { status: 400 }
                );
            }
        }

        const signals = Object.fromEntries(
            allowedSignals
                .filter((key) => Object.hasOwn(body, key))
                .map((key) => [key, body[key]])
        );

        const result = await assessInternship(internshipId, {
            signals,
            assessedBy: user._id,
        });

        return NextResponse.json({
            success: true,
            message: "Internship assessment completed.",
            data: result,
        });
    } catch (error) {
        console.error("Assessment API Error:", error);

        const status =
            error.message === "Invalid internship ID." ? 400 :
            error.message === "Internship not found." ||
            error.message === "Associated company not found." ? 404 : 500;

        return NextResponse.json(
            { success: false, message: error.message || "Assessment failed." },
            { status }
        );
    }
}
