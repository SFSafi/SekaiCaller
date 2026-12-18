import type { Line, Sheet } from '../types'
export const vocalKinds: string[]
export function sheetIssues(sheet: Sheet, lines: Line[], duration: number, calls: Record<string, [string, string]>): { index?: number; message: string }[]
