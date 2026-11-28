import { createHash } from "crypto";
import { connectDB } from "@/config/db";
import RateLimit from "@/models/RateLimit";

function getClientAddress(request) {
    // On Vercel, x-forwarded-for is populated by the trusted edge proxy.
    // Do not deploy behind an untrusted proxy that forwards client-supplied values.
    const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
    const forwarded = request.headers.get("x-forwarded-for");
    const address = vercelForwarded?.split(",")[0]?.trim()
        || forwarded?.split(",")[0]?.trim()
        || request.headers.get("x-real-ip")
        || "unknown";
    return address.slice(0, 128);
}

export async function enforceRateLimit(
    request,
    { key, limit, windowMs }
) {
    await connectDB();

    const address = getClientAddress(request);
    const digest = createHash("sha256")
        .update(`${key}:${address}`)
        .digest("hex");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowMs);

    // Atomic fixed-window counter shared by all application instances.
    const updatePipeline = [
        {
            $set: {
                count: {
                    $cond: [
                        { $gt: ["$expiresAt", now] },
                        { $add: [{ $ifNull: ["$count", 0] }, 1] },
                        1,
                    ],
                },
                expiresAt: {
                    $cond: [
                        { $gt: ["$expiresAt", now] },
                        "$expiresAt",
                        expiresAt,
                    ],
                },
            },
        },
    ];

    let record;
    try {
        record = await RateLimit.findOneAndUpdate(
            { _id: digest },
            updatePipeline,
            { upsert: true, new: true, updatePipeline: true }
        ).lean();
    } catch (error) {
        // Two first requests can race to create the same key. Retry without upsert.
        if (error.code !== 11000) throw error;
        record = await RateLimit.findOneAndUpdate(
            { _id: digest },
            updatePipeline,
            { new: true, updatePipeline: true }
        ).lean();
    }

    const allowed = record.count <= limit;
    const retryAfter = Math.max(
        1,
        Math.ceil((new Date(record.expiresAt).getTime() - now.getTime()) / 1000)
    );

    return {
        allowed,
        retryAfter,
        remaining: Math.max(0, limit - record.count),
    };
}

export function rateLimitResponse(NextResponse, retryAfter) {
    return NextResponse.json(
        {
            success: false,
            message: "Too many requests. Please try again later.",
            retryAfter,
        },
        {
            status: 429,
            headers: { "Retry-After": String(retryAfter) },
        }
    );
}
