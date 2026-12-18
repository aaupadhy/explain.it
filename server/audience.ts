import type { Beat, Brief } from '../shared/schema.ts'

// A selected rewrite may have a different audience from the surrounding
// course. In a mixed sequence, keep the baseline and pass each cue's override.
export function audienceFor(brief: Brief, beats: Beat[]): Brief {
  const profile = beats[0]?.learner
  if (
    !profile ||
    beats.some(
      ({ learner }) => learner?.background !== profile.background || learner.rigor !== profile.rigor,
    )
  )
    return brief
  return { ...brief, ...profile }
}
