import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Ability Timers - BuTools",
  description: "Countdown timers with audio alerts for Bless Unleashed PC mechanics such as Backflow, Reflect, Fire, Lightning and Fuse Storm.",
}

export default function TimersLayout({ children }: { children: ReactNode }) {
  return children
}
