import React from 'react'

const COLORS = [
  'bg-purple-600',
  'bg-blue-600',
  'bg-green-600',
  'bg-pink-600',
  'bg-orange-600',
  'bg-teal-600',
  'bg-red-600',
  'bg-indigo-600',
]

function getColor(name = '') {
  const index = name.charCodeAt(0) % COLORS.length
  return COLORS[index]
}

function getInitials(name = '') {
  return name
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

const sizeClasses = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
  '2xl': 'w-28 h-28 text-3xl',
}

export default function Avatar({ user, size = 'md', className = '', online = false }) {
  const name = user?.name || user?.username || '?'
  const sizeClass = sizeClasses[size] || sizeClasses.md
  const colorClass = getColor(name)

  const dotSizeClass = size === 'xs' || size === 'sm'
    ? 'w-2 h-2 border'
    : 'w-3 h-3 border-2'

  const inner = user?.avatar ? (
    <img
      src={user.avatar}
      alt={name}
      className={`${sizeClass} rounded-full object-cover flex-shrink-0 ${online ? '' : className}`}
    />
  ) : (
    <div
      className={`${sizeClass} ${colorClass} rounded-full flex items-center justify-center font-semibold flex-shrink-0 ${online ? '' : className}`}
    >
      {getInitials(name)}
    </div>
  )

  if (online) {
    return (
      <div className={`relative flex-shrink-0 inline-flex ${className}`}>
        {inner}
        <span
          className={`${dotSizeClass} bg-green-500 border-gray-900 rounded-full absolute bottom-0 right-0`}
        />
      </div>
    )
  }

  return inner
}
