import type { Line, Sheet, TimingConfig } from '../types'
export const vocalKinds: string[]
export const alertLabel: string
export function measureSheetIssues(
  sheet: unknown,
  lines: Line[],
  duration: number,
  calls: Record<string, [string, string]>,
  timing: TimingConfig,
): { index?: number; message: string }[]
export function sheetIssues(
  sheet: Sheet,
  lines: Line[],
  duration: number,
  calls: Record<string, [string, string]>,
  timing?: TimingConfig,
): { index?: number; message: string }[]
