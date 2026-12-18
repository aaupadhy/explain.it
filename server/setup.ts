import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ready } from '../engine/ffmpeg.ts'
import { studioAddress } from './studio-address.ts'
import { hasCode } from '../engine/files.ts'
import { connections, providers, connectionPath, type ConnectionId } from '../shared/connections.ts'
import { availableModels } from './models.ts'
import { inventory } from './tools.ts'
import { keyStatus, refreshCredentials } from './credentials.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const launcher = join(root, 'bin', 'explain-it.mjs')
const clients = { codex: '.agents', claude: '.claude', cursor: '.cursor', agents: '.agents' }
const skills = ['explain-it', 'explain-it-blender']
const runtime = [process.execPath, launcher]
const cli = 'node bin/explain-it.mjs'
export async function onboarding(provider?: ConnectionId) {
  await refreshCredentials()
  const [ffmpeg, models, tools] = await Promise.all([ready(), availableModels(), inventory()])
  const keys = keyStatus()
  const { url, library } = studioAddress()
  const providersByName = providers.map((id) => {
    const service = connections[id]
    return {
      id,
      name: service.name,
      roles: service.roles,
      key: keys[service.key],
      connect: url + connectionPath(id),
      help: service.help,
    }
  })
  const selected = providersByName.find((p) => p.id === provider)
  const needsKey =
    selected?.key === 'empty' &&
    !(provider === 'treg' && tools.tregCli) &&
    !(provider === 'compatible' && process.env.COMPATIBLE_BASE_URL)
  const next = !ffmpeg
    ? 'Playback is available. To render, install FFmpeg with libx264, AAC and ffprobe, then recheck setup.'
    : needsKey
      ? 'Start the studio. Ask the user to enter a key privately at ' +
        selected!.connect +
        ' then recheck setup.'
      : 'Use the current agent or a connected teacher. Confirm the learner’s goal and background, adapt examples/brief.json and follow firstCourse. Have a fresh listener try the explanation before rendering.'
  return {
    status: !ffmpeg ? 'needs_ffmpeg' : needsKey ? 'needs_connection' : 'ready',
    checkout: root,
    launcher: runtime,
    studio: { url, start: cli + ' studio', library },
    next,
    local: {
      ffmpeg,
      author: 'current agent',
      speech: 'kokoro',
      animation: 'native',
      firstUse: 'Local speech and alignment models may download on first use.',
    },
    learningMemory: {
      policy:
        'Saved learning preferences fill omitted brief fields and can appear in prompts and course exports. Only save preferences the learner has approved. Never store questions, source material or secrets as defaults.',
      inspect: cli + ' memory show',
      skip: 'Use --no-memory on each brief-based command, or useMemory: false with MCP.',
      manage: 'Studio settings → Learning memory',
    },
    teachers: models.filter((m) => m.available).map((m) => m.provider),
    narration: tools.voices.filter((t) => t.available).map((v) => v.provider),
    media: tools.routes.filter((r) => r.available).map((r) => r.id),
    optional: [
      { name: 'ManimGL', installed: tools.manim, install: 'npm run setup:manim' },
      { name: 'Blender', installed: !!tools.blender, install: 'npm run setup:blender' },
      {
        name: 'Remotion',
        installed: tools.remotion,
        install: 'Review the Remotion license, then npm run setup:remotion',
      },
    ],
    tregCli: tools.tregCli,
    connections: selected ? [selected] : providersByName,
    billing:
      'No generation or provider validation performed. A connected key or installed Treg CLI does not prove account access. A CLI login uses the account’s allowance and may trigger extra usage if enabled. Check account limits and obtain approval before spending. Never ask for secrets in chat.',
    unattended: {
      command: cli + ' teach brief.json new-course --provider <connected-teacher> --json',
      requires:
        'A configured model. Many model calls, including independent reviews and optional corrections. Confirm costs or subscription use first.',
      result:
        'Play new-course/index.html. Use new-course/review.html for timestamped findings and new-course/manifest.json for status and reviewLimits. A completed render may still need review.',
      independentReview:
        'Use --packet for a fresh reader. Give them 1-listener.txt first, then 1b-practice.txt. Reveal 2-evidence.json and the frame panels only after they have answered. Use --calibrate to test the configured reviewer before writing.',
    },
    firstCourse: {
      design: cli + ' lesson-plan examples/brief.json',
      plan: cli + ' lesson-plan examples/brief.json plan.json --reply design.json',
      prompt: cli + ' prompt examples/brief.json --plan plan.json',
      assemble: cli + ' assemble examples/brief.json course.json --plan plan.json --reply reply.json',
      coldRead: cli + ' cold-read course.json --lesson l1',
      challenge: cli + ' cold-read course.json --lesson l1 --plan plan.json --reply student.json',
      verdict:
        cli +
        ' cold-read course.json --lesson l1 --plan plan.json --reply student.json --verdict editor.json',
      repeat:
        'Complete the reading and verdict for every lesson in the final storyboard. Fix unresolved issues and repeat changed lessons.',
      render: cli + ' render course.json --plan plan.json --quality draft',
      inspect: cli + ' screen COURSE_ID evidence-dir --lesson l1 --packet',
    },
  }
}

async function installSkills(project: string, client: keyof typeof clients) {
  const base = resolve(project)
  if (!(await lstat(base)).isDirectory()) throw new Error('Choose an existing project directory.')
  const installed: string[] = []
  for (const name of skills) {
    const location = join(base, clients[client], 'skills', name, 'SKILL.md')
    let parent = base
    for (const part of [clients[client], 'skills', name]) {
      parent = join(parent, part)
      try {
        await mkdir(parent, { mode: 0o700 })
      } catch (e) {
        if (!hasCode(e, 'EEXIST')) throw e
      }
      if (!(await lstat(parent)).isDirectory())
        throw new Error('Choose a project with ordinary skill directories.')
    }
    const source = await readFile(join(root, 'skills', name, 'SKILL.md'), 'utf8')
    const body =
      source.trimEnd() +
      '\n\n## Local checkout\n\nRun these commands from ' +
      JSON.stringify(dirname(dirname(launcher))) +
      '.\n'
    try {
      await writeFile(location, body, { flag: 'wx', mode: 0o644 })
    } catch (error) {
      if (!hasCode(error, 'EEXIST')) throw error
      if (!(await lstat(location)).isFile() || (await readFile(location, 'utf8')) !== body)
        throw new Error('A different skill already exists at ' + location + '. It was left untouched.')
    }
    installed.push(location)
  }
  return installed
}
export async function setup(options: {
  json?: boolean
  client?: string
  project?: string
  connect?: string
}) {
  if (options.connect && !providers.includes(options.connect as ConnectionId))
    throw new Error('Choose --connect ' + providers.join(', '))
  const selected = options.client || 'agents'
  if (!Object.hasOwn(clients, selected))
    throw new Error('Choose --client ' + Object.keys(clients).join(', '))
  const client = selected as keyof typeof clients
  const report = await onboarding(options.connect as ConnectionId | undefined)
  const installed = options.project ? await installSkills(options.project, client) : []
  // Pin the same library and studio for MCP clients launched outside this shell.
  const env = {
    ...(process.env.EXPLAIN_HOME && { EXPLAIN_HOME: resolve(process.env.EXPLAIN_HOME) }),
    ...(process.env.EXPLAIN_PORT && { EXPLAIN_PORT: String(studioAddress().port) }),
  }
  const agent = {
    skill: join(root, 'skills', 'explain-it', 'SKILL.md'),
    client,
    installed,
    install: [...runtime, 'setup', '--client', client, '--project', '<project-directory>'],
    mcpServers: {
      'explain-it': {
        command: runtime[0],
        args: [launcher, 'mcp'],
        ...(Object.keys(env).length && { env }),
      },
    },
  }
  if (options.json) {
    console.log(JSON.stringify({ ...report, agent }, null, 2))
    return
  }
  console.log(
    [
      'explain.it · ' + report.status,
      '',
      report.next,
      'Write with ' + ['this agent', ...report.teachers].join(' / '),
      'Narrate with ' + report.narration.join(' / '),
      'Create with ' +
        [
          'built-in animation',
          ...report.optional.filter((o) => o.installed).map((o) => o.name),
          ...report.media,
        ].join(' / '),
      '',
      report.studio.start + '   ' + report.studio.url,
      ...report.connections.map((c) => c.name + ' · ' + c.key + '   ' + c.connect),
      '',
      'Agent skill   ' + agent.skill,
      ...installed.map((path) => 'Installed   ' + path),
      '',
      report.billing,
    ].join('\n'),
  )
}
