export interface MoodEntry {
  icon: string
  label: string
}

export interface DayData {
  id: string
  label: string
  good: MoodEntry[]
  bad: MoodEntry[]
  isFuture: boolean
}

export interface DayScore {
  dayId: string
  good: number
  bad: number
  net: number
  isFuture: boolean
}

export interface DragSource {
  dayId: string
  section: "good" | "bad"
  index: number
}

export interface ChipDragData {
  type: "create" | "move"
  icon: string
  label: string
  variant?: "good" | "bad"
  source?: DragSource
  templateId?: string
}

export interface DropZoneData {
  dayId: string
  section: "good" | "bad"
}

export interface ChipTemplate {
  id: string
  icon: string
  label: string
}

export interface DayRecord {
  good: MoodEntry[]
  bad: MoodEntry[]
}

export interface MoodStats {
  totalGood: number
  totalBad: number
  avgNet: number
  trend: "up" | "down" | "steady"
  forecastNet: number | null
  days: number
}
