import { formatChargeSuperscript } from '../data/scienceModels'

export type SymbolRegion = 'none' | 'massNumber' | 'atomicNumber' | 'symbol' | 'charge'

interface AtomicSymbolBadgeProps {
  massNumber: number
  atomicNumber: number
  symbol: string
  charge?: number
  activeRegion?: SymbolRegion
  onSelectRegion?: (region: SymbolRegion) => void
  size?: 'sm' | 'md' | 'lg'
  interactive?: boolean
}

export function AtomicSymbolBadge({
  massNumber,
  atomicNumber,
  symbol,
  charge = 0,
  activeRegion = 'none',
  onSelectRegion,
  size = 'lg',
  interactive = true,
}: AtomicSymbolBadgeProps) {
  const chargeText = formatChargeSuperscript(charge)

  const renderSlot = (region: SymbolRegion, label: string, content: string, extraClass: string) => {
    const isActive = activeRegion === region
    if (!interactive || !onSelectRegion) {
      return <span className={`asym-slot ${extraClass} ${isActive ? 'active' : ''}`}>{content}</span>
    }
    return (
      <button
        type="button"
        className={`asym-slot ${extraClass} ${isActive ? 'active' : ''}`}
        onClick={() => onSelectRegion(isActive ? 'none' : region)}
        title={label}
        aria-label={label}
        data-gesture-clickable="true"
      >
        {content}
      </button>
    )
  }

  return (
    <div className={`atomic-symbol-badge size-${size}`} role="group" aria-label={`原子符號 ${massNumber} ${atomicNumber} ${symbol} ${chargeText}`}>
      <div className="asym-left">
        {renderSlot('massNumber', `質量數 A = ${massNumber}（質子＋中子）`, String(massNumber), 'asym-mass')}
        {renderSlot('atomicNumber', `原子序 Z = ${atomicNumber}（質子數）`, String(atomicNumber), 'asym-z')}
      </div>
      {renderSlot('symbol', `元素符號 ${symbol}`, symbol, 'asym-element')}
      <div className="asym-right">
        {renderSlot(
          'charge',
          charge === 0 ? '電中性（淨電荷 0）' : `離子電荷 ${charge > 0 ? `+${charge}` : charge}`,
          chargeText || '0',
          `asym-charge ${charge === 0 ? 'is-neutral' : charge > 0 ? 'is-pos' : 'is-neg'}`,
        )}
      </div>
    </div>
  )
}
