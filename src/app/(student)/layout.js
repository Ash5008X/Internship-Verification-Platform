export const metadata = { robots: { index: false, follow: false } };

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import StudentWorkspaceLayout from "@/components/shared/StudentWorkspaceLayout";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }) {
    const user = await getCurrentUser();

    if (!user) redirect("/login");
    if (user.role !== "student") redirect("/");

    return <StudentWorkspaceLayout>{children}</StudentWorkspaceLayout>;
}
