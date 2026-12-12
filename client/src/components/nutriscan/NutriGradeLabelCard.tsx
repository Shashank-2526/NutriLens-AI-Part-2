import type { NutriGradeLabelInfo } from '../../types/api'

interface NutriGradeLabelCardProps {
  gradeInfo: NutriGradeLabelInfo
  compact?: boolean
}

const GRADE_STYLES: Record<
  'A' | 'B' | 'C' | 'D',
  { bg: string; activeRing: string; text: string }
> = {
  A: {
    bg: 'bg-[#008B45]',
    activeRing: 'ring-4 ring-slate-900 dark:ring-white',
    text: 'text-white',
  },
  B: {
    bg: 'bg-[#7AC143]',
    activeRing: 'ring-4 ring-slate-900 dark:ring-white',
    text: 'text-white',
  },
  C: {
    bg: 'bg-[#F7941D]',
    activeRing: 'ring-4 ring-slate-900 dark:ring-white',
    text: 'text-white',
  },
  D: {
    bg: 'bg-[#D32F2F]',
    activeRing: 'ring-4 ring-slate-900 dark:ring-white',
    text: 'text-white',
  },
}

const GRADES: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D']

export function NutriGradeLabelCard({
  gradeInfo,
  compact = false,
}: NutriGradeLabelCardProps) {
  const activeGrade = gradeInfo.grade
  const sugarLabel =
    gradeInfo.sugarPercent !== null && gradeInfo.sugarPercent !== undefined
      ? `${gradeInfo.sugarPercent}%`
      : gradeInfo.totalSugarG !== null && gradeInfo.totalSugarG !== undefined
        ? `${gradeInfo.totalSugarG}g`
        : '—'

  return (
    <div
      className={`inline-flex flex-col items-center rounded-2xl border-2 border-slate-900 bg-white px-4 py-3 text-slate-900 shadow-sm dark:border-slate-200 dark:bg-slate-950 dark:text-white ${
        compact ? 'scale-95' : ''
      }`}
      aria-label={`Nutri-Grade ${activeGrade}, ${sugarLabel} sugar`}
    >
      <span className="mb-2 text-xs font-extrabold tracking-[0.14em] uppercase">
        NUTRI-GRADE
      </span>

      <div className="flex items-center rounded-full border-2 border-slate-900 bg-white p-0.5 dark:border-slate-200 dark:bg-slate-900">
        {GRADES.map((g, idx) => {
          const isActive = g === activeGrade
          const style = GRADE_STYLES[g]
          const edgeClass =
            idx === 0 ? 'rounded-l-full' : idx === GRADES.length - 1 ? '' : ''

          return (
            <div
              key={g}
              className={`relative flex items-center justify-center transition-transform ${
                isActive
                  ? `z-10 mx-0.5 h-11 w-11 scale-110 rounded-full font-black shadow-md ${style.bg} ${style.text} ${style.activeRing}`
                  : `h-9 w-9 font-bold ${style.bg} ${style.text} ${edgeClass} opacity-90`
              }`}
            >
              <span className={isActive ? 'text-xl leading-none' : 'text-sm leading-none'}>
                {g}
              </span>
            </div>
          )
        })}

        <div className="flex h-9 min-w-[3.4rem] flex-col items-center justify-center rounded-r-full bg-white px-2.5 text-slate-900 dark:bg-slate-900 dark:text-white">
          <span className="text-sm font-extrabold leading-none">{sugarLabel}</span>
          <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            sugar
          </span>
        </div>
      </div>

      {gradeInfo.productName ? (
        <p className="mt-2 max-w-[230px] truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {gradeInfo.productName}
          {gradeInfo.score !== null && gradeInfo.score !== undefined
            ? ` • ${gradeInfo.score}/100`
            : ''}
        </p>
      ) : null}
    </div>
  )
}
