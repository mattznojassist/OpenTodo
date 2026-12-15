// Project overview only. The existing task row owns due dates, priority and the
// checkbox. Opening a row uses the same panel as the rest of the app.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { t } from '../lib/i18n'
import { useMembershipMapOrLoading } from '../lib/localData'
import { compareByPosition } from '../lib/ordering'
import { progressPart } from '../lib/progress'
import { withoutKept } from '../lib/subtasks'
import type { ProjectNode } from '../lib/projects'
import { canEditTasks, roleOf } from '../lib/sharing'
import type { Project, Task } from '../lib/types'
import { Card, Icon, IconButton, hueFor } from '../ui'
import { act } from './actionError'
import { openTaskPanel } from './panel'
import { ProjectRowMenu } from './ProjectRowMenu'
import { requestQuickAddSheet } from './QuickAddSheet'
import { TaskRow } from './TaskRow'
import { completeWithUndo } from './undoable'
import { useFavourites } from './useFavourites'
import { navigate } from './router'
import forest from './covers/forest.webp'
import desert from './covers/desert.webp'
import lake from './covers/lake.webp'
import city from './covers/city.webp'
import camp from './covers/camp.webp'
import beach from './covers/beach.webp'

const covers = {
  red: beach, orange: desert, yellow: camp, lime: camp, green: forest, teal: forest,
  cyan: city, blue: city, indigo: lake, violet: lake, pink: beach, slate: lake,
}
// Give projects with no distinct colour a stable scene without storing anything.
const scenes = [forest, desert, lake, city, camp, beach]
function coverOf(project: Project) {
  const hue = hueFor(project.color)
  if (hue !== 'slate') return covers[hue]
  let key = 0
  for (const char of project.id) key = (key * 31 + char.charCodeAt(0)) >>> 0
  return scenes[key % scenes.length]
}

// Measure the actual card, including wrapped titles and expanded tasks. Spanning
// small grid tracks keeps DOM and keyboard order while filling the shortest column.
const TRACK = 4
function useCardSpan() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => { el.style.gridRowEnd = 'span ' + Math.max(1, Math.ceil(el.offsetHeight / TRACK)) }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return ref
}

const LIMIT = 6
type Checklist = { open: Task[]; done: Task[] }

function checklists(tasks: Task[]) {
  const groups = new Map<string, Checklist>()
  for (const task of withoutKept(tasks)) {
    const part = progressPart(task)
    if (!part || !task.project_id) continue
    let group = groups.get(task.project_id)
    if (!group) {
      group = { open: [], done: [] }
      groups.set(task.project_id, group)
    }
    group[part].push(task)
  }
  for (const group of groups.values()) {
    group.open.sort(compareByPosition)
    group.done.sort((a, b) => (b.completed_at ?? 0) - (a.completed_at ?? 0))
  }
  return groups
}

function ProjectCard({ project, group, pinned, editable }: {
  project: Project; group?: Checklist; pinned: boolean; editable: boolean
}) {
  const frame = useCardSpan()
  const [expanded, setExpanded] = useState(false)
  const [doneLimit, setDoneLimit] = useState(0)
  const { open, done } = group ?? { open: [], done: [] }
  const row = (task: Task) => (
    <TaskRow key={task.id} task={task} project={project} selected={false} showProject={false} actions={false}
      readOnly={!editable} onToggle={() => act(completeWithUndo(task.id, !task.completed_at))} onOpen={() => openTaskPanel(task.id)} />
  )
  return (
    <div ref={frame} className="min-w-0 pb-2 @min-[38rem]:pb-4">
      <Card as="article" padding="none" className="min-w-0 overflow-hidden dark:bg-raised" data-project-card={project.id}>
        <img className="aspect-[3/1] w-full bg-sunken object-cover sm:aspect-[4/1]" loading="lazy" src={coverOf(project)} alt="" />
        <div className="flex items-center gap-1 px-2 pt-2 sm:px-3">
          {pinned && <Icon name="pin" label={t('Pinned')} size="xs" className="shrink-0 text-accent" />}
          <button type="button" className="user-text min-w-0 flex-1 break-words py-1 text-start text-prose font-semibold text-strong hover:text-accent"
            data-project-open={project.id} onClick={() => navigate({ view: 'project', id: project.id })}>{project.name}</button>
          <ProjectRowMenu project={project} />
        </div>
        <ul className="sm:px-1 [&_[data-leading-slot]]:hidden">{(expanded ? open : open.slice(0, LIMIT)).map(row)}</ul>
        {open.length > LIMIT && <button type="button" className="px-3 py-2 text-meta text-accent" aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}>{expanded ? t('Show less') : t('Show all ({n})', { n: open.length })}</button>}
        <div className="mx-2 mt-1 flex min-h-10 items-center justify-between gap-1 border-t border-default sm:mx-3">
          <button type="button" className="flex min-w-0 items-center gap-1 py-2 text-start text-meta text-muted enabled:hover:text-default"
            disabled={!done.length} aria-expanded={doneLimit > 0} onClick={() => setDoneLimit(doneLimit ? 0 : LIMIT)}>
            {done.length > 0 && <Icon name={doneLimit ? 'chevron-down' : 'chevron-right'} size="xs" />}
            {t('{n} done', { n: done.length })}
          </button>
          {editable && <IconButton icon="plus" size="sm" className="touch-target" label={t('Add a task to {sectionName}', { sectionName: project.name })}
            onClick={(e) => requestQuickAddSheet({ projectId: project.id, sectionId: null, sectionName: project.name, trigger: e.currentTarget })} />}
        </div>
        {doneLimit > 0 && <>
          <ul className="pb-1 sm:px-1 [&_[data-leading-slot]]:hidden">{done.slice(0, doneLimit).map(row)}</ul>
          {done.length > doneLimit && <button type="button" className="px-3 pb-2 text-meta text-accent" onClick={() => setDoneLimit(doneLimit + LIMIT)}>{t('Show more')}</button>}
        </>}
      </Card>
    </div>
  )
}

export function ProjectCards({ rows, tasks }: { rows: ProjectNode[]; tasks: Task[] }) {
  const memberships = useMembershipMapOrLoading()
  const groups = useMemo(() => checklists(tasks), [tasks])
  const favourites = useFavourites()
  const order = new Map(favourites.filter((f) => f.kind === 'project').map((f, i) => [f.id, i]))
  const rank = (node: ProjectNode) => order.get(node.id) ?? order.size
  return (
    <div data-project-cards className="@container">
      <div style={{ gridAutoRows: typeof ResizeObserver === 'undefined' ? 'auto' : TRACK }} className="grid grid-cols-1 items-start gap-x-2 @min-[19rem]:grid-cols-2 @min-[38rem]:gap-x-4 @min-[53rem]:grid-cols-3 @min-[80rem]:grid-cols-4">
        {[...rows].sort((a, b) => rank(a) - rank(b)).map(({ id, item }) => (
          <ProjectCard key={id} project={item} group={groups.get(id)} pinned={order.has(id)}
            editable={!!memberships && canEditTasks(roleOf(id, memberships))} />
        ))}
      </div>
    </div>
  )
}
