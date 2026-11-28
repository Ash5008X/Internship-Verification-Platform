export const metadata = { robots: { index: false, follow: false } };


export default function AuthLayout({ children }) {
    return (
        <main className="min-h-screen w-full">
            {children}
        </main>
    );
}
