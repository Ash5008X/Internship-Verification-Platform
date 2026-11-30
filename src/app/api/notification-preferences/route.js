import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getCurrentUser } from "@/lib/auth/session";
import NotificationPreference from "@/models/NotificationPreference";

const ALLOWED_FIELDS = [
    "emailApplications",
    "applicationStatus",
    "emailUpdates",
    "emailFeedback",
    "experienceUpdates",
    "internshipRecommendations",
    "browserNotifications",
];

const DEFAULTS = Object.fromEntries(ALLOWED_FIELDS.map((key) => [key, key === "internshipRecommendations" || key === "browserNotifications" ? false : true]));

export async function GET() {
    try {
        const user = await getCurrentUser();
        if (!user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

        await connectDB();
        const preferences = await NotificationPreference.findOneAndUpdate(
            { userId: user._id },
            { $setOnInsert: { userId: user._id, ...DEFAULTS } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        ).lean();

        return NextResponse.json({ success: true, data: Object.fromEntries(ALLOWED_FIELDS.map((key) => [key, preferences[key] ?? DEFAULTS[key]])) });
    } catch (error) {
        console.error("GET notification preferences error:", error);
        return NextResponse.json({ success: false, message: "Unable to load notification preferences." }, { status: 500 });
    }
}

export async function PATCH(request) {
    try {
        const user = await getCurrentUser();
        if (!user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

        let body;
        try { body = await request.json(); } catch {
            return NextResponse.json({ success: false, message: "Invalid request body." }, { status: 400 });
        }

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json({ success: false, message: "Invalid preferences payload." }, { status: 400 });
        }

        const updates = {};
        for (const [key, value] of Object.entries(body)) {
            if (!ALLOWED_FIELDS.includes(key) || typeof value !== "boolean") {
                return NextResponse.json({ success: false, message: `Invalid preference: ${key}.` }, { status: 400 });
            }
            updates[key] = value;
        }
        if (!Object.keys(updates).length) {
            return NextResponse.json({ success: false, message: "No preferences supplied." }, { status: 400 });
        }

        await connectDB();
        const preferences = await NotificationPreference.findOneAndUpdate(
            { userId: user._id },
            { $set: updates, $setOnInsert: { userId: user._id } },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        ).lean();

        return NextResponse.json({ success: true, data: Object.fromEntries(ALLOWED_FIELDS.map((key) => [key, preferences[key] ?? DEFAULTS[key]])) });
    } catch (error) {
        console.error("PATCH notification preferences error:", error);
        return NextResponse.json({ success: false, message: "Unable to save notification preferences." }, { status: 500 });
    }
}
