import Image from "next/image";
import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_40%),linear-gradient(to_bottom,rgba(248,250,252,0.98),rgba(241,245,249,0.92))] dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_40%),linear-gradient(to_bottom,rgba(2,6,23,0.99),rgba(15,23,42,0.98))]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="Startify" width={36} height={36} className="rounded-xl shadow-xs" />
          <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-xl font-black tracking-tight text-transparent">
            Startify
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/contact" className="text-xs font-medium text-muted-foreground hover:text-foreground">
            Contact
          </Link>
          <ModeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-6">
        {children}
      </main>

      <footer className="py-6 text-center text-xs text-muted-foreground">
        One Login. One Business Workspace. One Dashboard.
      </footer>
    </div>
  );
}
