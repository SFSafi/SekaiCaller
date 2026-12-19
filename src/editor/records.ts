import type { Cue, Section } from '../types'

type Source = { id: string; url: string; note: string }
export type References = {
  songId: string
  date: string
  recording: string
  lyrics: string
  draft: Source[]
  check: Source[]
}

type Evidence = { basis: string; refs: string[] }
export type Review = {
  draftSha256: string
  specialNote?: string
  sections?: Section[]
  changes: (Evidence & Partial<Cue> & Pick<Cue, 'at' | 'kind'> & { set?: Partial<Cue>; remove?: boolean })[]
  additions?: (Evidence & { id: string; cue: Cue })[]
}
