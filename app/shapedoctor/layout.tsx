import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Shape Doctor - BuTools",
  description: "Solve Bless Unleashed PC hexagonal shape puzzles with exact tiling and maximal placement searches.",
}

export default function ShapeDoctorLayout({ children }: { children: ReactNode }) {
  return children
}
