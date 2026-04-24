import clsx from 'clsx'

interface Props {
  label: string
  color?: 'green' | 'yellow' | 'red' | 'blue' | 'gray' | 'orange' | 'purple'
}

const colors = {
  green: 'bg-green-100 text-green-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  red: 'bg-red-100 text-red-800',
  blue: 'bg-blue-100 text-blue-800',
  gray: 'bg-gray-100 text-gray-700',
  orange: 'bg-orange-100 text-orange-800',
  purple: 'bg-purple-100 text-purple-800',
}

export const leadStatusColor: Record<string, Props['color']> = {
  hot: 'red', warm: 'yellow', cold: 'blue', converted: 'green', lost: 'gray',
}
export const dealStageColor: Record<string, Props['color']> = {
  prospecting: 'gray', qualification: 'blue', proposal: 'yellow',
  negotiation: 'orange', closed_won: 'green', closed_lost: 'red',
}
export const taskPriorityColor: Record<string, Props['color']> = {
  low: 'gray', medium: 'blue', high: 'orange', urgent: 'red',
}

export function Badge({ label, color = 'gray' }: Props) {
  return (
    <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', colors[color])}>
      {label}
    </span>
  )
}
