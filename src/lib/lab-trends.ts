/**
 * Lab test trend extraction.
 *
 * The app stores AI-generated analysis text per lab test. This module parses
 * the text into structured measurements (name, value, unit, reference range)
 * using tolerant regexes that match the formats the analysis prompt produces:
 *   - `Name: value unit (low-high)`        e.g. "Glucose: 95 mg/dL (70-100)"
 *   - `Name | value | range | unit`        e.g. "Glucose | 95 | 70-100 | mg/dL"
 *   - `Name: value unit`                   (no reference range)
 *
 * It then groups parsed measurements by parameter across all the patient's
 * lab tests and computes per-reading status (Improved / Worsened / Stable).
 */

export interface LabRange {
  low: number
  high: number
}

export interface ParsedLabValue {
  name: string
  value: number | null
  unit?: string
  range?: LabRange | null
}

export interface TrendPoint {
  date: string
  value: number | null
  unit?: string
  range?: LabRange | null
  inRange: boolean | null
  raw: string
}

export type TrendStatus = 'improved' | 'worsened' | 'stable' | 'base' | 'unknown'

export interface LabTrend {
  parameter: string
  points: TrendPoint[]
  latestValue: number | null
  unit?: string
  range?: LabRange | null
}

interface InputTest {
  id: string
  createdAt: string
  analysis?: string | null
}

const UNIT_RE =
  /(mg\/dL|mmol\/L|µg\/mL|ug\/mL|ng\/mL|pg\/mL|U\/L|mU\/L|IU\/L|mIU\/mL|g\/dL|g\/L|mg\/L|mg|mEq\/L|mmol|10\^?\s*9\/L|10\^?\s*3\/µ?L|10\^?\s*3|mm\/?Hg|mL\/min|bpm|kg\/m\^?\s*2|IU|µg|ug|ng|pg|percents|percentage|%)/i

const HEADER_WORDS = new Set([
  'lab values', 'out-of-range flags', 'preliminary interpretation', 'disclaimer',
  'values', 'flags', 'interpretation', 'reference range', 'reference ranges',
  'section', 'note', 'notes', 'conclusion', 'recommendations',
])

function parseNum(raw: string): number {
  return parseFloat(raw.replace(',', '.'))
}

function extractValue(text: string): number | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)/)
  return m ? parseNum(m[1]) : null
}

function extractRange(text: string): LabRange | null {
  // Matches "(70-100)", "70–100", "normal 70-100", "range: 70 - 100"
  const m = text.match(/(?:\(|\b|:)\s*(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*\)?/)
  if (!m) return null
  const low = parseNum(m[1])
  const high = parseNum(m[2])
  if (!isFinite(low) || !isFinite(high) || high <= low) return null
  return { low, high }
}

function extractUnit(text: string): string | undefined {
  const m = text.match(UNIT_RE)
  return m ? m[1] : undefined
}

function cleanName(raw: string): string | null {
  let name = raw
    .replace(/^\s*[-*•·>]+\s*/, '')
    .replace(/^\s*\d+[.)]\s*/, '')
    .replace(/[*_`#]+/g, '')
    .replace(/^\s*:\s*/, '')
    .trim()
  if (!name) return null
  if (name.length < 3) return null
  if (HEADER_WORDS.has(name.toLowerCase())) return null
  return name
}

function parseLine(line: string): ParsedLabValue | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length < 4) return null

  const lower = trimmed.toLowerCase()
  if (HEADER_WORDS.has(lower) || /^[-–—=*#_]+$/.test(trimmed)) return null

  // Skip lines without any numeric value
  if (!/\d/.test(trimmed)) return null

  let name: string | null = null
  let rest = ''

  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map((s) => s.trim())
    if (parts.length < 2) return null
    name = cleanName(parts[0])
    if (!name) return null
    rest = parts.slice(1).join(' ')
  } else {
    const sepIdx = trimmed.indexOf(':')
    if (sepIdx === -1) {
      // Fallback: treat the leading text before the first number as the name
      const m = trimmed.match(/^([^\d]+?)[\s:]+(\d)/)
      if (!m) return null
      name = cleanName(m[1])
      rest = trimmed.slice(m.index! + m[0].length - 1)
    } else {
      name = cleanName(trimmed.slice(0, sepIdx))
      rest = trimmed.slice(sepIdx + 1)
    }
    if (!name) return null
  }

  const value = extractValue(rest)
  if (value === null) return null

  return { name, value, unit: extractUnit(rest), range: extractRange(rest) }
}

/** Parses one analysis blob into a list of measurements. */
export function parseLabValues(analysis: string): ParsedLabValue[] {
  if (!analysis) return []
  const out: ParsedLabValue[] = []
  for (const line of analysis.split('\n')) {
    const parsed = parseLine(line)
    if (parsed) out.push(parsed)
  }
  return out
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function inRange(value: number, range: LabRange | null | undefined): boolean | null {
  if (range == null || value == null) return null
  return value >= range.low && value <= range.high
}

/**
 * Groups the patient's lab tests into per-parameter trends sorted oldest → newest.
 */
export function buildLabTrends(tests: InputTest[]): LabTrend[] {
  const byParam = new Map<string, LabTrend>()

  for (const test of tests) {
    const parsed = parseLabValues(test.analysis ?? '')
    for (const pv of parsed) {
      const key = normalizeName(pv.name)
      if (!key) continue

      let trend = byParam.get(key)
      if (!trend) {
        trend = { parameter: pv.name, points: [], latestValue: null, unit: pv.unit, range: pv.range }
        byParam.set(key, trend)
      }

      trend.points.push({
        date: test.createdAt,
        value: pv.value,
        unit: pv.unit ?? trend.unit,
        range: pv.range ?? trend.range,
        inRange: pv.value == null ? null : inRange(pv.value, pv.range ?? trend.range),
        raw: pv.name,
      })
    }
  }

  const trends = [...byParam.values()]

  for (const trend of trends) {
    trend.points.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    // Normalize the display parameter name to the most common spelling
    const counts = new Map<string, number>()
    for (const p of trend.points) {
      counts.set(p.raw, (counts.get(p.raw) ?? 0) + 1)
    }
    let bestName = trend.points[0]?.raw ?? trend.parameter
    let bestCount = 0
    for (const [name, count] of counts) {
      if (count > bestCount) {
        bestCount = count
        bestName = name
      }
    }
    trend.parameter = bestName
    trend.latestValue = trend.points[trend.points.length - 1]?.value ?? null
    trend.unit = trend.points[trend.points.length - 1]?.unit ?? trend.unit
    trend.range = trend.points[trend.points.length - 1]?.range ?? trend.range
  }

  trends.sort((a, b) => (b.latestValue ?? -Infinity) - (a.latestValue ?? -Infinity))
  return trends
}

/**
 * Status of a reading compared to the previous reading of the same parameter.
 * Uses reference-range membership when available, otherwise a numeric delta.
 */
export function readingStatus(prev: TrendPoint | undefined, cur: TrendPoint): TrendStatus {
  if (!prev) return 'base'
  if (cur.value == null) return 'unknown'

  if (prev.inRange != null && cur.inRange != null) {
    if (prev.inRange && !cur.inRange) return 'worsened'
    if (!prev.inRange && cur.inRange) return 'improved'
    return 'stable'
  }

  if (prev.value == null) return 'unknown'
  const delta = cur.value - prev.value
  if (Math.abs(delta) < 1e-9) return 'stable'
  return 'unknown'
}
