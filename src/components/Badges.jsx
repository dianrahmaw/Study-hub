import { useLanguage } from '../hooks/useLanguage'

export function TopicStatusBadge({ status }) {
  const { t } = useLanguage()
  const styles = {
    understood: 'bg-ok-bg text-ok-ink',
    in_progress: 'bg-warn-bg text-warn-ink',
    needs_review: 'bg-warn-bg text-warn-ink border border-warn-line',
    not_started: 'bg-surface-subtle text-ink-muted',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status] ?? styles.not_started}`}
    >
      {t.labels.topicStatuses[status] ?? status}
    </span>
  )
}

export function TopicPriorityBadge({ priority }) {
  const { t } = useLanguage()
  const styles = {
    fundamental: 'bg-accent-soft text-accent',
    important: 'bg-surface-subtle text-ink',
    advanced: 'bg-warn-bg text-warn-ink',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[priority] ?? styles.important}`}
    >
      {t.labels.topicPriorities[priority] ?? priority}
    </span>
  )
}

export function TaskStatusBadge({ status }) {
  const { t } = useLanguage()
  const styles = {
    completed: 'bg-ok-bg text-ok-ink',
    in_progress: 'bg-warn-bg text-warn-ink',
    todo: 'bg-surface-subtle text-ink-muted',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status] ?? styles.todo}`}
    >
      {t.labels.taskStatuses[status] ?? status}
    </span>
  )
}

export function TaskPriorityBadge({ priority }) {
  const { t } = useLanguage()
  const styles = {
    low: 'bg-ok-bg text-ok-ink',
    medium: 'bg-warn-bg text-warn-ink',
    high: 'bg-bad-bg text-bad-ink',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[priority] ?? styles.medium}`}
    >
      {t.labels.taskPriorities[priority] ?? priority}
    </span>
  )
}

export function TaskCategoryBadge({ category }) {
  const { t } = useLanguage()
  return (
    <span className="inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-muted whitespace-nowrap">
      {t.labels.taskCategories[category] ?? category}
    </span>
  )
}

export function ResourceCategoryBadge({ category }) {
  const { t } = useLanguage()
  return (
    <span className="inline-flex items-center rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent whitespace-nowrap">
      {t.labels.resourceCategories[category] ?? category}
    </span>
  )
}

export function DeadlineBadge({ info }) {
  if (!info) return null
  const styles = {
    completed: 'bg-ok-bg text-ok-ink',
    overdue: 'bg-bad-bg text-bad-ink font-semibold',
    today: 'bg-bad-bg text-bad-ink font-semibold',
    tomorrow: 'bg-warn-bg text-warn-ink',
    upcoming: 'bg-surface-subtle text-ink-muted',
    none: 'bg-surface-subtle text-ink-muted',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums ${styles[info.key] ?? styles.none}`}
    >
      {info.label}
    </span>
  )
}
