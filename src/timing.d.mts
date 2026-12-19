export type Position = [bar: number, num: number, den: number]
export type Meter = [numerator: number, denominator: number]
export type TempoCurve = 'step' | 'linear'

export interface TempoChange {
  at: Position
  bpm?: number
  meter?: Meter
  curve?: TempoCurve
  pauseSec?: number
}

export interface TimingConfig {
  offsetSec: number
  changes: TempoChange[]
}

export interface TimingIssue {
  index?: number
  message: string
}

export interface CompiledSegment {
  index: number
  startPos: Position
  endPos: Position | null
  startBarF: number
  endBarF: number
  bpm: number
  endBpm: number
  meter: Meter
  qPerBar: number
  curve: TempoCurve
  pauseSec: number
  startSec: number
  activeSec: number
  endSec: number
  startQBeats: number
  endQBeats: number
  spanQBeats: number
}

export interface CompiledTiming {
  offsetSec: number
  segments: CompiledSegment[]
}

export interface BarFloatState {
  barFloat: number
  bar: number
  frac: number
  bpm: number
  meter: Meter
  segmentIndex: number
  inPause: boolean
  beforeStart: boolean
}

export const PPQ: number
export const VALID_METER_DENOMS: Set<number>
export const DEFAULT_SNAP_DENOMS: number[]

export function gcd(a: number, b: number): number
export function lcm(a: number, b: number): number
export function isValidPos(pos: unknown): pos is Position
export function normalizePos(pos: Position): Position
export function isNormalizedPos(pos: unknown): pos is Position
export function comparePos(a: Position, b: Position): number
export function posEqual(a: Position, b: Position): boolean
export function posKey(pos: Position): string
export function parsePosKey(key: string): Position
export function addSteps(pos: Position, steps: number, den: number): Position
export function barQuarterBeats(meter: Meter): number
export function formatPos(pos: Position): string
export function formatBarBeat(pos: Position, meter: Meter): string
export function timingIssues(config: unknown): TimingIssue[]
export function compileTiming(config: TimingConfig): CompiledTiming
export function posToQBeats(pos: Position, compiled: CompiledTiming): number
export function qBeatSpan(a: Position, b: Position, compiled: CompiledTiming): number
export function posToSec(pos: Position, compiled: CompiledTiming): number
export function timingAt(pos: Position, compiled: CompiledTiming): { bpm: number; meter: Meter; segmentIndex: number }
export function secToBarFloat(sec: number, compiled: CompiledTiming): BarFloatState
export function timingAtSec(sec: number, compiled: CompiledTiming): { bpm: number; meter: Meter; segmentIndex: number; inPause: boolean }
export function quantizeBarFloat(barFloat: number, snapDen?: number): Position
export function secToPos(sec: number, compiled: CompiledTiming, snapDen?: number): Position
