import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"

export const metadata: Metadata = {
  title: {
    default:  "Sign In",
    template: "%s · FreelancerHub",
  },
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 overflow-hidden bg-muted/40 p-4">
      {/* Background glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-20%,color-mix(in_oklab,var(--color-primary)_15%,transparent),transparent)]"
      />

      <Link href="/" className="flex items-center gap-2.5">
        <Image src="/logo.png" alt="FreelancerHub logo" width={36} height={36} />
        <span className="font-display text-lg font-semibold tracking-tight">FreelancerHub</span>
      </Link>

      {children}
    </div>
  )
}
