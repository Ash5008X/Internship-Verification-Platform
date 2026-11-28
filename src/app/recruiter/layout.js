export const metadata = { robots: { index: false, follow: false } };

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import RecruiterWorkspaceLayout from "@/components/shared/recruiter/RecruiterWorkspaceLayout";

export const dynamic = "force-dynamic";

export default async function RecruiterLayout({ children }) {
    const user = await getCurrentUser();

    if (!user) redirect("/login");
    if (user.role !== "recruiter") redirect("/");

    return <RecruiterWorkspaceLayout>{children}</RecruiterWorkspaceLayout>;
}
