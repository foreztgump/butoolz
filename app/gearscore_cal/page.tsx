"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sword,
  Shield,
  HardHatIcon as Helmet,
  Award,
  Shirt as Chest,
  RectangleHorizontal as Pants,
  Footprints as Boots,
  HandMetal as Gloves,
  Square as Shoulder,
  Minus as Belt,
} from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  BELT_GEAR_SCORES,
  BOOTS_GEAR_SCORES,
  CHEST_GEAR_SCORES,
  GLOVES_GEAR_SCORES,
  HEAD_GEAR_SCORES,
  OH_GEAR_SCORES,
  PANTS_GEAR_SCORES,
  SHOULDER_GEAR_SCORES,
  W_GEAR_SCORES,
  calculateGearScore,
} from "./gearScore"

type GearValues = Record<string, string>

function calculateSlotScore(gearValues: GearValues, fieldPrefix: string, table: readonly number[]): number {
  return calculateGearScore(table, {
    gearRank: gearValues[`${fieldPrefix}_gear_rank`],
    fortRank: gearValues[`${fieldPrefix}_fort_rank`],
    fortLevel: gearValues[`${fieldPrefix}_fort_level`],
  })
}

export default function GearScoreCalculator() {
  // State for each gear piece
  const [gearValues, setGearValues] = useState({
    w_gear_rank: "0",
    w_fort_rank: "0",
    w_fort_level: "0",
    off_gear_rank: "0",
    off_fort_rank: "0",
    off_fort_level: "0",
    head_gear_rank: "0",
    head_fort_rank: "0",
    head_fort_level: "0",
    chest_gear_rank: "0",
    chest_fort_rank: "0",
    chest_fort_level: "0",
    pants_gear_rank: "0",
    pants_fort_rank: "0",
    pants_fort_level: "0",
    boots_gear_rank: "0",
    boots_fort_rank: "0",
    boots_fort_level: "0",
    gloves_gear_rank: "0",
    gloves_fort_rank: "0",
    gloves_fort_level: "0",
    shoulder_gear_rank: "0",
    shoulder_fort_rank: "0",
    shoulder_fort_level: "0",
    belt_gear_rank: "0",
    belt_fort_rank: "0",
    belt_fort_level: "0",
  })

  // State for calculated scores
  const [scores, setScores] = useState({
    w_gear_score: 0,
    oh_gear_score: 0,
    head_gear_score: 0,
    chest_gear_score: 0,
    pants_gear_score: 0,
    boots_gear_score: 0,
    gloves_gear_score: 0,
    shoulder_gear_score: 0,
    belt_gear_score: 0,
    total_score: 0,
  })

  // Handle form input changes
  const handleChange = (field: string, value: string) => {
    setGearValues((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  // Calculate gear scores (wrapped in useCallback)
  const calculateGearScores = useCallback(() => {
    const w_gear_score = calculateSlotScore(gearValues, "w", W_GEAR_SCORES)
    const oh_gear_score = calculateSlotScore(gearValues, "off", OH_GEAR_SCORES)
    const head_gear_score = calculateSlotScore(gearValues, "head", HEAD_GEAR_SCORES)
    const chest_gear_score = calculateSlotScore(gearValues, "chest", CHEST_GEAR_SCORES)
    const pants_gear_score = calculateSlotScore(gearValues, "pants", PANTS_GEAR_SCORES)
    const boots_gear_score = calculateSlotScore(gearValues, "boots", BOOTS_GEAR_SCORES)
    const gloves_gear_score = calculateSlotScore(gearValues, "gloves", GLOVES_GEAR_SCORES)
    const shoulder_gear_score = calculateSlotScore(gearValues, "shoulder", SHOULDER_GEAR_SCORES)
    const belt_gear_score = calculateSlotScore(gearValues, "belt", BELT_GEAR_SCORES)

    const total_score =
      w_gear_score +
      oh_gear_score +
      head_gear_score +
      chest_gear_score +
      pants_gear_score +
      boots_gear_score +
      gloves_gear_score +
      shoulder_gear_score +
      belt_gear_score

    setScores({
      w_gear_score,
      oh_gear_score,
      head_gear_score,
      chest_gear_score,
      pants_gear_score,
      boots_gear_score,
      gloves_gear_score,
      shoulder_gear_score,
      belt_gear_score,
      total_score,
    })
  }, [gearValues]) // Dependency is gearValues state

  // Recalculate scores when gear values change
  useEffect(() => {
    calculateGearScores()
  }, [gearValues, calculateGearScores]) // Add calculateGearScores to dependencies

  // Add gear slots configuration
  const gearSlots = [
    { title: "Weapon", icon: <Sword className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "w", scoreKey: "w_gear_score" },
    { title: "Off-Hand", icon: <Shield className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "off", scoreKey: "oh_gear_score" },
    { title: "Helm", icon: <Helmet className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "head", scoreKey: "head_gear_score" },
    { title: "Chest", icon: <Chest className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "chest", scoreKey: "chest_gear_score" },
    { title: "Pants", icon: <Pants className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "pants", scoreKey: "pants_gear_score" },
    { title: "Boots", icon: <Boots className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "boots", scoreKey: "boots_gear_score" },
    { title: "Gloves", icon: <Gloves className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "gloves", scoreKey: "gloves_gear_score" },
    { title: "Shoulder", icon: <Shoulder className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "shoulder", scoreKey: "shoulder_gear_score" },
    { title: "Belt", icon: <Belt className="h-4 w-4 mr-1.5 text-violet-500" />, fieldPrefix: "belt", scoreKey: "belt_gear_score" },
  ]

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">Gear Score Calculator</h1>
          <p className="text-sm text-muted-foreground">
            Calculate your total gear score based on equipment rank and fortification.
          </p>
        </div>

        {/* Replace grid with Table inside a Card */}
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[150px]">Slot</TableHead>
                <TableHead>Gear Rank</TableHead>
                <TableHead>Fortify Rank</TableHead>
                <TableHead>Fortify Level</TableHead>
                <TableHead className="text-right">Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gearSlots.map((slot) => {
                const gearRankKey = `${slot.fieldPrefix}_gear_rank` as keyof typeof gearValues
                const fortRankKey = `${slot.fieldPrefix}_fort_rank` as keyof typeof gearValues
                const fortLevelKey = `${slot.fieldPrefix}_fort_level` as keyof typeof gearValues
                const scoreKey = slot.scoreKey as keyof typeof scores

                return (
                  <TableRow key={slot.fieldPrefix}>
                    <TableCell className="font-medium flex items-center">{slot.icon}{slot.title}</TableCell>
                    <TableCell>
                      <Select
                        value={gearValues[gearRankKey]}
                        onValueChange={(value) => handleChange(gearRankKey, value)}
                      >
                        <SelectTrigger className="h-9 w-[110px]">
                          <SelectValue placeholder="Select rank" />
                        </SelectTrigger>
                        <SelectContent className="z-[999] border border-[hsl(240_3.7%_15.9%)] bg-[hsl(240_10%_4%)]">
                          <SelectItem value="0" className="hover:bg-[hsl(240_3.7%_15.9%)]">-</SelectItem>
                          <SelectItem value="1" className="hover:bg-[hsl(240_3.7%_15.9%)]">A Gear</SelectItem>
                          <SelectItem value="2" className="hover:bg-[hsl(240_3.7%_15.9%)]">S/S+ Gear</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={gearValues[fortRankKey]}
                        onValueChange={(value) => handleChange(fortRankKey, value)}
                      >
                        <SelectTrigger className="h-9 w-[120px]">
                          <SelectValue placeholder="Select rank" />
                        </SelectTrigger>
                        <SelectContent className="z-[999] border border-[hsl(240_3.7%_15.9%)] bg-[hsl(240_10%_4%)]">
                          <SelectItem value="0" className="hover:bg-[hsl(240_3.7%_15.9%)]">-</SelectItem>
                          <SelectItem value="1" className="hover:bg-[hsl(240_3.7%_15.9%)]">Legendary</SelectItem>
                          <SelectItem value="2" className="hover:bg-[hsl(240_3.7%_15.9%)]">Mystic</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={gearValues[fortLevelKey]}
                        onValueChange={(value) => handleChange(fortLevelKey, value)}
                      >
                        <SelectTrigger className="h-9 w-[90px]">
                          <SelectValue placeholder="Select level" />
                        </SelectTrigger>
                        <SelectContent className="z-[999] border border-[hsl(240_3.7%_15.9%)] bg-[hsl(240_10%_4%)]">
                          <SelectItem value="0" className="hover:bg-[hsl(240_3.7%_15.9%)]">-</SelectItem>
                          <SelectItem value="1" className="hover:bg-[hsl(240_3.7%_15.9%)]">+0</SelectItem>
                          <SelectItem value="2" className="hover:bg-[hsl(240_3.7%_15.9%)]">+1</SelectItem>
                          <SelectItem value="3" className="hover:bg-[hsl(240_3.7%_15.9%)]">+2</SelectItem>
                          <SelectItem value="4" className="hover:bg-[hsl(240_3.7%_15.9%)]">+3</SelectItem>
                          <SelectItem value="5" className="hover:bg-[hsl(240_3.7%_15.9%)]">+4</SelectItem>
                          <SelectItem value="6" className="hover:bg-[hsl(240_3.7%_15.9%)]">+5</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right font-medium text-violet-600">{scores[scoreKey]}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>

        {/* Keep the Total Score Card */}
        <div className="flex flex-col items-center gap-4 mt-4">
          <Card className="w-full max-w-xs">
            <CardContent className="pt-6 pb-6">
              <CardHeader>
                <CardTitle className="flex items-center justify-center gap-2">
                  <Award size={24} className="text-violet-500" />
                  Total Gear Score
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-3xl font-bold text-violet-600">{scores.total_score}</p>
              </CardContent>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
