import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Base Attack Calculator - BuTools",
  description: "Estimate Bless Unleashed PC damage per hit and compare two equipment pieces, consumable buffs and target mitigation.",
}

export default function BaseAttackLayout({ children }: { children: ReactNode }) {
  return children
}
