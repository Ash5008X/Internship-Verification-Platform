
export function requireVerifiedEmail(user) {
    if (!user?.isEmailVerified || user.status !== "active") {
        return {
            authorized: false,
            response: {
                success: false,
                message: "Please verify your email before continuing.",
                code: "EMAIL_VERIFICATION_REQUIRED",
            },
        };
    }

    return {
        authorized: true,
        response: null,
    };
}
