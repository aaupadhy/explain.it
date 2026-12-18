import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cached } from '../engine/files.ts'
import { rate } from '../engine/ffmpeg.ts'
import { audioKey } from '../engine/passage.ts'
import { defaultVoice } from '../shared/schema.ts'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

test('stdio MCP lists tools and runs isolated local calls with no spending', async () => {
  const home = await mkdtemp(join(tmpdir(), 'explain-mcp-'))
  const client = new Client({ name: 'test', version: '1' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--import', 'tsx', 'server/mcp.ts'],
    env: {
      PATH: process.env.PATH!,
      HOME: process.env.HOME!,
      EXPLAIN_HOME: home,
      DISABLE_TREG_CLI: '1',
      OPENAI_API_KEY: 'fake-test-key',
    },
  })
  try {
    await client.connect(transport)
    const listed = await client.listTools()
    for (const name of [
      'setup_status',
      'capabilities',
      'course_prompt',
      'assemble_course',
      'quote_narration',
      'revise_lesson',
      'save_answer',
      'production_guide',
      'read_storyboard',
      'stage_visuals',
      'list_courses',
      'read_timeline',
      'inspect_course',
      'validate_visual',
      'preview_visual',
      'render_3d',
      'animate_manim',
      'compose_remotion',
      'generate_image',
      'generate_video',
      'preview_speech',
      'save_draft',
      'render_course',
    ])
      assert.ok(
        listed.tools.some((t) => t.name === name),
        name,
      )
    const courses = await client.callTool({ name: 'list_courses', arguments: {} })
    assert.equal(courses.isError, undefined)
    assert.deepEqual(JSON.parse((courses.content as any[])[0].text), [])
    const cap = await client.callTool({ name: 'capabilities', arguments: {} })
    assert.equal(JSON.parse((cap.content as any[])[0].text).remaining.images, 0)
    const denied = await client.callTool({
      name: 'generate_image',
      arguments: { route: 'openai-image', prompt: 'A lovely sunset' },
    })
    assert.equal(denied.isError, true)
    assert.match(JSON.stringify(denied.content), /No remaining approval for images/)
    const missing = await client.callTool({
      name: 'inspect_course',
      arguments: { course: 'missing', lesson: 'l1', seconds: 4 },
    })
    assert.equal(missing.isError, true)
    assert.match(JSON.stringify(missing.content), /list_courses/)
    assert.ok(!JSON.stringify(missing).includes(home))

    const source = JSON.parse(await readFile('examples/convex-optimization.json', 'utf8'))
    const draft = await client.callTool({ name: 'save_draft', arguments: { course: source } })
    assert.equal(draft.isError, undefined)
    assert.match(JSON.parse((draft.content as any[])[0].text).id, /^[a-f0-9]{64}$/)
    const invalid = await client.callTool({
      name: 'render_course',
      arguments: { draft: '../../foo', quality: 'draft' },
    })
    assert.equal(invalid.isError, true)
    const preview = await client.callTool({
      name: 'preview_visual',
      arguments: {
        visual: { kind: 'flow', headline: 'How it works', items: ['One', 'Two'] },
        palette: 'midnight',
      },
    })
    assert.equal(preview.isError, undefined)
    assert.equal((preview.content as any[])[0].type, 'image')
  } finally {
    await client.close()
    await rm(home, { recursive: true, force: true })
  }
})

test('an agent can author, render, inspect, answer and recut over stdio with no provider allowance', async () => {
  const home = await mkdtemp(join(tmpdir(), 'explain-learner-'))
  const client = new Client({ name: 'learner', version: '1' })
  const sentinel = 'test-local-config-not-a-secret'
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve('bin/explain-it.mjs'), 'mcp', '--voice', 'elevenlabs'],
    cwd: home,
    env: {
      PATH: process.env.PATH!,
      HOME: home,
      EXPLAIN_HOME: home,
      DISABLE_TREG_CLI: '1',
      DISABLE_CODEX: '1',
      DISABLE_CLAUDE: '1',
      EXPLAIN_ALIGNMENT: 'off',
      ELEVENLABS_API_KEY: sentinel,
    },
  })
  const call = async (name: string, args: Record<string, unknown> = {}, denied = false) => {
    const result = await client.callTool({ name, arguments: args })
    assert.ok(!JSON.stringify(result).includes(sentinel), name + ' exposed credentials')
    const content = result.content as { type: string; text: string }[]
    assert.equal(!!result.isError, denied, name + ' ' + content[0]?.text?.slice(0, 160))
    if (name === 'inspect_course') assert.equal(content[1].type, 'image')
    return denied ? content[0].text : JSON.parse(content[0].text)
  }
  const brief = {
    topic: 'Why a bicycle wheel moves',
    background: 'I can ride a bike.',
    lessonCount: 1,
    minutes: 1,
  }
  const beat = {
    say: 'What happens when we pull the chain?',
    visual: { kind: 'flow', headline: 'Follow the force', items: ['Pedal', 'Chain', 'Rear wheel'] },
  }
  const next = {
    say: 'A link catches the next tooth.',
    visual: { kind: 'flow', headline: 'Look at one link', items: ['Link', 'Tooth'], focus: 1 },
  }
  const draft = {
    title: 'Turning the wheel',
    summary: 'Watch the chain.',
    thread: 'Follow one link.',
    lessons: [
      {
        title: 'What turns?',
        objective: 'Trace the force.',
        sections: [{ title: 'One turn', beats: [beat] }],
        check: { question: 'What moves the chain?', answer: 'The chainring teeth.' },
      },
    ],
  }
  try {
    await client.connect(transport)
    const status = await call('setup_status', { provider: 'elevenlabs' })
    assert.equal(status.connections[0].key, 'environment')
    assert.ok((await call('course_prompt', { brief })).instructions.includes(brief.background))
    const sources = [{ label: 'Project notes', url: 'https://example.com/gear' }]
    const inputs = { brief, sources }
    assert.match((await call('lesson_plan', inputs)).instructions, /startingAssumption/)
    const design = {
      title: 'What turns?',
      objective: 'Trace the force.',
      question: 'What turns?',
      startingAssumption: 'The wheel moves alone',
      experiment: 'Pull the chain',
      inferenceSteps: ['Follow a link'],
      transfer: 'Predict a different gear',
      technicalAssumptions: 'No mechanics required',
    }
    const plan = await call('lesson_plan', { ...inputs, reply: JSON.stringify({ lessons: [design] }) })
    assert.match((await call('course_prompt', { ...inputs, plan })).instructions, /Follow a link/)
    await call(
      'course_prompt',
      { ...inputs, sources: [{ label: 'Other', url: 'https://example.com' }], plan },
      true,
    )
    const changed = structuredClone(draft)
    changed.lessons[0].objective = 'Changed objective.'
    await call('assemble_course', { ...inputs, plan, reply: JSON.stringify(changed) }, true)
    const first = await call('assemble_course', {
      ...inputs,
      plan: JSON.stringify(plan),
      reply: JSON.stringify(draft),
    })
    const indexDraft = await call('read_storyboard', { draft: first.id })
    const lesson = indexDraft.lessons[0].id,
      section = indexDraft.lessons[0].sections[0].id
    const cold = (await call('cold_read', { draft: first.id, lesson })).instructions
    assert.match(cold, /What happens when we pull the chain/)
    assert.doesNotMatch(cold, /Trace the force|Follow the force|chainring teeth/)
    const guide = await call('production_guide', { topic: 'motion' })
    const patch = { ...guide.example, lesson, section }
    assert.match(
      await call('stage_visuals', { draft: first.id, patch: JSON.stringify(patch) }, true),
      /inside one section/,
    )
    patch.cues.pop()
    const newDraft = await call('stage_visuals', { draft: first.id, patch: JSON.stringify(patch) })
    assert.notEqual(newDraft.id, first.id)
    assert.deepEqual(newDraft.findings, [])
    const fresh = await call('read_storyboard', { draft: newDraft.id, lesson, section })
    assert.equal(fresh.cues[0].visual.kind, 'motion')
    assert.equal(fresh.cues[0].say, beat.say)
    assert.equal(
      (await call('read_storyboard', { draft: first.id, lesson, section })).cues[0].visual.kind,
      'flow',
    )
    const cloud = { draft: newDraft.id, voice: 'configured' }
    // Unreviewed planned drafts stop before the cloud speech budget is touched.
    assert.match(await call('render_course', { ...cloud, plan }, true), /cold-read/)
    const { reading } = JSON.parse(cold.split('\n').at(-2))
    const reply = JSON.stringify({
      reading,
      about: 'How a chain moves',
      evidence: 'Watch one link.',
      lost: 'Which tooth pulls it?',
      prediction: 'A longer pull moves more links.',
    })
    const input = { draft: newDraft.id, lesson, plan, reply }
    const judge = (await call('cold_read', input)).instructions
    const { review } = JSON.parse(judge.split('\n').at(-2))
    assert.ok(judge.includes(design.inferenceSteps[0]))
    const citation = { cue: 1, quote: beat.say }
    const verdict = JSON.stringify({
      review,
      experiment: citation,
      inferenceSteps: [citation],
      transfer: 'Trace which tooth pulls the link.',
      issues: [],
    })
    assert.equal((await call('cold_read', { ...input, verdict })).status, 'accepted')
    assert.match(await call('render_course', { draft: first.id, plan }, true), /cold-read/)
    const quote = await call('quote_narration', cloud)
    assert.equal(quote.cloudCharacters, beat.say.length)
    assert.equal(quote.remaining, 0)
    assert.match(await call('render_course', cloud, true), /quote_narration/)

    // Short local PCM fixtures isolate the actual FFmpeg render and edit
    // pipeline from network access and the one-time voice model download.
    for (const { say } of [beat, next]) {
      await cached(join(home, 'speech', audioKey(say, defaultVoice)), async (dir) => {
        const samples = rate / 2
        const sound = Buffer.alloc(samples * 2)
        for (let i = 0; i < samples; i++)
          sound.writeInt16LE(Math.round(Math.sin(i * 0.127) * 6000), i * 2)
        await writeFile(join(dir, 'sound.pcm'), sound)
        return { samples }
      })
    }
    const original = await call('render_course', { draft: newDraft.id, plan })
    const index = await call('read_timeline', { course: original.id })
    assert.equal(index.edition, original.edition)
    assert.equal(index.lessons[0].sections[0].cues, undefined)
    const selected = { course: original.id, lesson: index.lessons[0].id }
    const detail = await call('read_timeline', selected)
    assert.equal(detail.lessons[0].sections[0].cues[0].say, beat.say)
    const pause = { ...selected, seconds: 0.24 }
    const { edition, anchor, sources: attached } = await call('inspect_course', pause)
    assert.deepEqual(attached, sources)
    assert.equal(edition, original.edition)
    assert.equal(anchor.section, 's1')
    const panel = await client.callTool({
      name: 'cue_panel',
      arguments: { ...selected, edition, cue: 1 },
    })
    assert.equal(panel.isError, undefined)
    const panelContent = panel.content as { type: string; text: string }[]
    assert.equal(panelContent[1].type, 'image')
    assert.equal(JSON.parse(panelContent[0].text).exposures.length, 6)
    await call(
      'cue_panel',
      { ...selected, edition: '00000000-0000-4000-8000-000000000000', cue: 1 },
      true,
    )
    const base = { course: original.id, edition }
    const question = 'Where does that pull act?'
    const answer = {
      headline: 'The chainring',
      explanation: 'A tooth bears against the roller.',
      steps: [{ title: 'Pause here', detail: 'Trace the link around the ring.' }],
      takeaway: 'The teeth transfer the pull.',
      change: 'Show the point of contact.',
    }
    await call('save_answer', { ...base, anchor, question, answer })
    const request = {
      ...base,
      edit: { mode: 'insert', instruction: answer.change, anchor, rigor: 'intuitive' },
    }
    assert.ok((await call('revise_lesson', request)).instructions.includes(question))
    const second = await call('revise_lesson', { ...request, reply: JSON.stringify({ beats: [next] }) })
    assert.equal(second.base, edition)
    assert.match(await call('render_course', { draft: second.id }, true), /inspect_course/)
    const recut = await call('stage_visuals', {
      draft: second.id,
      patch: JSON.stringify({ ...patch, first: 2 }),
    })
    assert.equal(recut.base, edition)
    const edited = await call('render_course', { draft: recut.id, base: edition })
    assert.equal(edited.id, original.id)
    assert.notEqual(edited.edition, edition)
    assert.equal((await call('inspect_course', { ...pause, seconds: 1.1 })).anchor.beat, 1)
    await call('render_course', { draft: second.id, base: edition }, true)
    await call('save_answer', { ...base, anchor, question, answer }, true)
    assert.equal((await call('list_courses')).length, 1)
  } finally {
    await client.close()
    await rm(home, { recursive: true, force: true })
  }
})
