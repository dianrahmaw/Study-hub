import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TOPIC_PRIORITIES,
  TOPIC_STATUSES,
  RESOURCE_CATEGORIES,
  getOptionLabel,
} from '../lib/constants'

export function TopicStatusBadge({ status }) {
  const styles = {
    understood: 'bg-[#E3EDE4] text-[#2F5E38]',
    in_progress: 'bg-[#F7ECD5] text-[#7A5A1E]',
    needs_review: 'bg-[#F7ECD5] text-[#8A5A14] border border-[#E5CE9A]',
    not_started: 'bg-[#F5E1DA] text-[#8A422D]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status] ?? styles.not_started}`}
    >
      {getOptionLabel(TOPIC_STATUSES, status)}
    </span>
  )
}

export function TopicPriorityBadge({ priority }) {
  const styles = {
    fundamental: 'bg-[#EFE8DF] text-[#5C4534]',
    important: 'bg-[#F7ECD5] text-[#7A5A1E]',
    advanced: 'bg-[#F5E1DA] text-[#8A422D]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[priority] ?? styles.important}`}
    >
      {getOptionLabel(TOPIC_PRIORITIES, priority)}
    </span>
  )
}

export function TaskStatusBadge({ status }) {
  const styles = {
    completed: 'bg-[#E3EDE4] text-[#2F5E38]',
    in_progress: 'bg-[#F7ECD5] text-[#7A5A1E]',
    todo: 'bg-[#F5E1DA] text-[#8A422D]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status] ?? styles.todo}`}
    >
      {getOptionLabel(TASK_STATUSES, status)}
    </span>
  )
}

export function TaskPriorityBadge({ priority }) {
  const styles = {
    low: 'bg-[#E3EDE4] text-[#2F5E38]',
    medium: 'bg-[#F7ECD5] text-[#7A5A1E]',
    high: 'bg-[#F5E1DA] text-[#8A422D]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[priority] ?? styles.medium}`}
    >
      {getOptionLabel(TASK_PRIORITIES, priority)}
    </span>
  )
}

export function TaskCategoryBadge({ category }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#EAE3D9] bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-medium text-[#8C7A6B] whitespace-nowrap">
      {getOptionLabel(TASK_CATEGORIES, category)}
    </span>
  )
}

export function ResourceCategoryBadge({ category }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#EAE3D9] bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-medium text-[#7A5C46] whitespace-nowrap">
      {getOptionLabel(RESOURCE_CATEGORIES, category)}
    </span>
  )
}

export function DeadlineBadge({ info }) {
  if (!info) return null
  const styles = {
    completed: 'bg-[#E3EDE4] text-[#2F5E38]',
    overdue: 'bg-[#F5E1DA] text-[#8A422D] font-semibold',
    today: 'bg-[#F5E1DA] text-[#8A422D] font-semibold',
    tomorrow: 'bg-[#F7ECD5] text-[#7A5A1E]',
    upcoming: 'bg-[#FAF8F5] text-[#8C7A6B] border border-[#EAE3D9]',
    none: 'bg-[#FAF8F5] text-[#8C7A6B] border border-[#EAE3D9]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[info.key] ?? styles.none}`}
    >
      {info.label}
    </span>
  )
}
