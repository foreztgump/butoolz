import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Donate - BuTools",
  description: "Support the hosting and development of BuTools through Buy Me a Coffee or cryptocurrency.",
}

export default function DonateLayout({ children }: { children: ReactNode }) {
  return children
}
