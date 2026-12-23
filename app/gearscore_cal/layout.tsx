import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Gear Score Calculator - BuTools",
  description: "Calculate your Bless Unleashed PC gear score from the rank and fortification of each equipment piece.",
}

export default function GearScoreLayout({ children }: { children: ReactNode }) {
  return children
}
