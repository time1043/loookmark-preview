import { TAG_TYPES } from './schema.js'
import { resolveTagType } from './tags.js'

const DAY = 86400000
const HOUR = 3600000
const gh = (repo) => `https://opengraph.githubassets.com/1/${repo}`
const hdslb = (name) => `https://i1.hdslb.com/bfs/archive/${name}.jpg`

/**
 * Demo data. The bilibili entries are the real ones from the project brief
 * (real titles and covers), the rest is plausible filler so the library,
 * graph and weekly review have something to show.
 *
 * Days are relative to "now" so the weekly chart never looks stale.
 */
export function createSeed(now = Date.now()) {
  const d = (days) => new Date(now - days * DAY).toISOString()

  /** @type {{ key: string, url: string, title: string, cover?: string | null, status?: string, saved: number, updated?: number, done?: number, tags: string[], notes?: [string, string, number][] }[]} */
  const items = [
    {
      key: 'vapor',
      url: 'https://www.bilibili.com/video/BV1SM4m127kw/',
      title: 'Vue Vapor：重新发明 —— 探索无虚拟 DOM 的 Vue',
      cover: hdslb('54bc89a1efd54f9f36d6a73c4aa889e91d83fdf6'),
      status: 'in_progress',
      saved: 0.25,
      updated: 0.05,
      tags: ['Video', 'Bilibili', '#VueConf2024', '#Vapor', '#Vue', '@EvanYou'],
      notes: [
        [
          '为什么看',
          '去掉虚拟 DOM，按需精确更新。看完决定要不要在 side project 里试 core-vapor。',
          0.5,
        ],
      ],
    },
    {
      key: 'vue_future',
      url: 'https://www.bilibili.com/video/BV1q1421b7YR/',
      title: 'Vue.js 作者尤雨溪最新演讲：面向未来的 Vue 和 Vite',
      cover: hdslb('1da4808871c12592c67be32f5444799f892aae04'),
      saved: 0.3,
      tags: ['Video', 'Bilibili', '#VueConf2024', '#Vite', '#Vue', '@EvanYou'],
    },
    {
      key: 'ts71',
      url: 'https://www.bilibili.com/video/BV1mxSTzGEpr/',
      title: '所有人都低估了TypeScript7.1',
      cover: hdslb('5e6cd848469320aeb1fea65daddd539b7b1bcaa9'),
      status: 'completed',
      saved: 9,
      updated: 3,
      done: 3,
      tags: ['Video', 'Bilibili', '#TypeScript', '@HDAlexJohn'],
      notes: [
        [
          '结论',
          'TS 7 是 Go 重写的原生编译器，卖点是 10x 速度。跟进 tsgo。',
          3,
        ],
      ],
    },
    {
      key: 'colin_post',
      url: 'https://x.com/colinhacks/status/2134758816894062724',
      title: 'Post by @colinhacks',
      saved: 0.008,
      tags: ['Post', 'X', '#TypeScript', '@ColinMcDonnell'],
    },
    {
      key: 'master_1',
      url: 'https://www.bilibili.com/video/BV1XVrsYvECm/',
      title:
        'Vue.js大师课程-2024版 - part 1 - vueschool.io - The Vue.js Master Class 2024 Edition',
      cover: hdslb('9bfe5da240c7e06157023f0babadc47652d8b25a'),
      status: 'in_progress',
      saved: 14,
      updated: 4,
      tags: ['Video', 'Bilibili', '#Vue'],
      notes: [['进度', '看到第 4 章，Composition API 部分可以跳过。', 4]],
    },
    {
      key: 'master_2',
      url: 'https://www.bilibili.com/video/BV15xrWYBEoS/',
      title:
        'Vue.js大师课程-2024版 - part 2 - vueschool.io - The Vue.js Master Class 2024 Edition',
      cover: hdslb('9bfe5da240c7e06157023f0babadc47652d8b25a'),
      saved: 14,
      tags: ['Video', 'Bilibili', '#Vue'],
    },
    {
      key: 'core_vapor',
      url: 'https://github.com/vuejs/core-vapor',
      title: 'vuejs/core-vapor — Vue Vapor Mode',
      cover: gh('vuejs/core-vapor'),
      saved: 6,
      tags: ['Repo', 'GitHub', '#Vue', '#Vapor'],
    },
    {
      key: 'tsgo',
      url: 'https://github.com/microsoft/typescript-go',
      title: 'microsoft/typescript-go — TypeScript native compiler (tsgo)',
      cover: gh('microsoft/typescript-go'),
      saved: 8,
      tags: ['Repo', 'GitHub', '#TypeScript'],
    },
    {
      key: 'zod',
      url: 'https://github.com/colinhacks/zod',
      title: 'colinhacks/zod — TypeScript-first schema validation',
      cover: gh('colinhacks/zod'),
      status: 'completed',
      saved: 40,
      updated: 20,
      done: 20,
      tags: ['Repo', 'GitHub', '#TypeScript', '@ColinMcDonnell'],
      notes: [
        ['', 'zod 4 的 API 变化：error.custom、更好的 tree shaking。', 20],
      ],
    },
    {
      key: 'antfu_prettier',
      url: 'https://antfu.me/posts/why-not-prettier',
      title: "Why I don't use Prettier",
      saved: 33,
      status: 'completed',
      updated: 30,
      done: 30,
      tags: ['Article', 'Blog', '#Tooling', '@antfu'],
    },
    {
      key: 'antfu_repro',
      url: 'https://antfu.me/posts/why-reproductions-are-required',
      title: 'Why reproductions are required',
      saved: 70,
      status: 'archived',
      updated: 45,
      tags: ['Article', 'Blog', '#Tooling', '@antfu'],
    },
    {
      key: 'vite5',
      url: 'https://vite.dev/blog/announcing-vite5',
      title: 'Vite 5.0 is out!',
      saved: 62,
      status: 'completed',
      updated: 60,
      done: 60,
      tags: ['Article', 'Blog', '#Vite'],
      notes: [['', 'Rollup 4 带来的性能提升，dev server 冷启动明显变快。', 60]],
    },
    {
      key: 'vitest',
      url: 'https://github.com/vitest-dev/vitest',
      title: 'vitest-dev/vitest — A Vite-native test runner',
      cover: gh('vitest-dev/vitest'),
      saved: 5,
      tags: ['Repo', 'GitHub', '#Vite', '#Testing'],
    },
    {
      key: 'unocss',
      url: 'https://github.com/unocss/unocss',
      title: 'unocss/unocss — The instant on-demand atomic CSS engine',
      cover: gh('unocss/unocss'),
      saved: 4.5,
      tags: ['Repo', 'GitHub', '#CSS', '@antfu'],
    },
    {
      key: 'pinia',
      url: 'https://github.com/vuejs/pinia',
      title: 'vuejs/pinia — The intuitive store for Vue.js',
      cover: gh('vuejs/pinia'),
      saved: 3,
      tags: ['Repo', 'GitHub', '#Vue'],
    },
    {
      key: 'devtools',
      url: 'https://github.com/vuejs/devtools',
      title: 'vuejs/devtools — Vue DevTools',
      cover: gh('vuejs/devtools'),
      saved: 21,
      tags: ['Repo', 'GitHub', '#Vue', '#Tooling'],
    },
    {
      key: 'fireship',
      url: 'https://www.youtube.com/@Fireship',
      title: 'Fireship — YouTube channel',
      saved: 16,
      tags: ['Video', 'YouTube', '@Fireship'],
    },
    {
      key: 'voidzero',
      url: 'https://voidzero.dev',
      title: 'VoidZero — the company behind Vite',
      saved: 0.03,
      tags: ['Article', 'Blog', '#Vite', '@EvanYou'],
    },
    {
      key: 'vite4',
      url: 'https://vite.dev/blog/announcing-vite4',
      title: 'Vite 4.0 is out!',
      saved: 120,
      status: 'archived',
      updated: 90,
      tags: ['Article', 'Blog', '#Vite'],
    },
  ]

  /** source -> target, e.g. part 1 -> part 2 */
  const links = [
    ['vapor', 'vue_future'],
    ['master_1', 'master_2'],
    ['ts71', 'tsgo'],
    ['colin_post', 'zod'],
    ['vapor', 'core_vapor'],
    ['voidzero', 'vite5'],
  ]

  const tagTypes = TAG_TYPES.map((t) => ({
    id: t.id,
    name: t.name,
    createdAt: d(120),
    updatedAt: d(120),
  }))

  /** @type {import('./schema.js').Tag[]} */
  const tags = []
  const byName = new Map()
  /** @param {string} raw @param {string} createdAt */
  const ensureTag = (raw, createdAt) => {
    const { name, type } = resolveTagType(raw)
    const k = name.toLowerCase()
    if (!byName.has(k)) {
      const tag = { id: `t_${k}`, name, type, createdAt, updatedAt: createdAt }
      byName.set(k, tag)
      tags.push(tag)
    }
    return byName.get(k)
  }

  /** @type {import('./schema.js').Resource[]} */
  const resources = []
  /** @type {import('./schema.js').ResourceTag[]} */
  const resourceTags = []

  for (const item of items) {
    const id = `r_${item.key}`
    const createdAt = d(item.saved)
    resources.push({
      id,
      url: item.url,
      title: item.title,
      coverUrl: item.cover ?? null,
      status: item.status ?? 'unread',
      reflections: (item.notes ?? []).map(([title, content, days], i) => ({
        id: `${id}_n${i}`,
        title,
        content,
        createdAt: d(days),
      })),
      completedAt: item.done != null ? d(item.done) : null,
      createdAt,
      updatedAt: d(item.updated ?? item.saved),
    })
    for (const raw of item.tags) {
      const tag = ensureTag(raw, createdAt)
      resourceTags.push({ resourceId: id, tagId: tag.id })
    }
  }

  const relations = links.map(([s, t]) => {
    const a = resources.find((r) => r.id === `r_${s}`)
    const b = resources.find((r) => r.id === `r_${t}`)
    // dated when the later of the two was saved
    const later = a.createdAt > b.createdAt ? a : b
    return {
      sourceId: a.id,
      targetId: b.id,
      createdAt: new Date(
        new Date(later.createdAt).getTime() + HOUR,
      ).toISOString(),
    }
  })

  return { version: 1, resources, tags, tagTypes, resourceTags, relations }
}
