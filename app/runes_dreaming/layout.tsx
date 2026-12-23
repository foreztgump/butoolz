import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Runes Dreaming - BuTools",
  description: "Plan your Bless Unleashed PC rune configuration across every gear piece, starting from presets if you like.",
}

export default function RunesDreamingLayout({ children }: { children: ReactNode }) {
  return children
}
