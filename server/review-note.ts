import { z } from 'zod'

// In a review, a short answer is a writing preference. A reader may need a
// longer argument to diagnose a mistake. Bound these notes for downstream
// context, separately from the hard limits on quotes, cues and course data.
export const optionalReviewNote = z.string().trim().max(6000)
export const reviewNote = optionalReviewNote.min(1)
