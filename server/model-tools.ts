import type { Model } from '../shared/schema.ts'
import { z } from 'zod'

export type FunctionTool = { name: string; description: string; parameters: Record<string, unknown> }
const invocation = z.object({ name: z.string(), arguments: z.unknown() })
export const Calls = z.strictObject({ calls: z.array(invocation).max(200) })
export type Calls = z.infer<typeof Calls>
export function attachFunctions(provider: Model['provider'], functions: FunctionTool[], body: object) {
  if (!functions.length) return body
  if (provider === 'openai')
    return {
      ...body,
      tools: functions.map((f) => ({ type: 'function', ...f, strict: false })),
      tool_choice: 'required',
    }
  if (provider === 'anthropic')
    return {
      ...body,
      tools: functions.map((f) => ({
        name: f.name,
        description: f.description,
        input_schema: f.parameters,
      })),
      tool_choice: { type: 'any' },
    }
  if (provider === 'gemini')
    return {
      ...body,
      tools: [
        {
          functionDeclarations: functions.map((f) => ({
            name: f.name,
            description: f.description,
            parametersJsonSchema: f.parameters,
          })),
        },
      ],
      toolConfig: { functionCallingConfig: { mode: 'ANY' } },
    }
  return body
}
export function readCalls(provider: Model['provider'], result: unknown) {
  if (provider === 'codex' || provider === 'claude' || provider === 'compatible') return
  let calls: unknown[]
  if (provider === 'openai') {
    const output = z
      .object({
        output: z.array(
          z.object({ type: z.string(), name: z.string().optional(), arguments: z.string().optional() }),
        ),
      })
      .parse(result)
    calls = output.output
      .filter((p) => p.type === 'function_call')
      .map((p) => ({ name: p.name, arguments: JSON.parse(p.arguments ?? '{}') }))
  } else if (provider === 'anthropic') {
    const response = z
      .object({
        content: z.array(
          z.object({ type: z.string(), name: z.string().optional(), input: z.unknown().optional() }),
        ),
      })
      .parse(result)
    calls = response.content
      .filter((p) => p.type === 'tool_use')
      .map((p) => ({ name: p.name, arguments: p.input }))
  } else {
    const response = z
      .object({
        candidates: z.array(
          z.object({
            content: z.object({
              parts: z.array(
                z.object({
                  functionCall: z.object({ name: z.string(), args: z.unknown() }).optional(),
                }),
              ),
            }),
          }),
        ),
      })
      .parse(result)
    calls =
      response.candidates[0]?.content.parts.flatMap((p) =>
        p.functionCall ? [{ name: p.functionCall.name, arguments: p.functionCall.args }] : [],
      ) ?? []
  }
  if (calls.length) return JSON.stringify(Calls.parse({ calls }))
}
