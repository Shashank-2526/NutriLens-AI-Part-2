import { CheckSquare, Plus, ShoppingBag, Square } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatusBadge } from '../components/ui/StatusBadge'

const PANTRY_STAPLES = [
  { name: 'Rolled Oats & Millets', retailer: 'Amazon', tag: 'High Fiber', price: '₹249' },
  { name: 'Sprouted Moong & Toor Dal', retailer: 'Blinkit', tag: 'Plant Protein', price: '₹165' },
  { name: 'Cold-Pressed Groundnut Oil', retailer: 'Flipkart', tag: 'Whole Fat', price: '₹320' },
  { name: 'Unsweetened Greek Yogurt', retailer: 'Blinkit', tag: 'Probiotic', price: '₹120' },
  { name: 'Roasted Pumpkin & Flax Seeds', retailer: 'Amazon', tag: 'Omega-3', price: '₹280' },
  { name: 'Ragi (Finger Millet) Flour', retailer: 'Flipkart', tag: 'Gluten-Free', price: '₹140' },
]

export function ShoppingPage() {
  const [retailer, setRetailer] = useState<'All' | 'Amazon' | 'Flipkart' | 'Blinkit'>('All')
  const [newItem, setNewItem] = useState('')
  const [list, setList] = useState<Array<{ label: string; checked: boolean }>>([
    { label: 'Fresh spinach & seasonal greens', checked: false },
    { label: 'Whole green moong dal', checked: true },
    { label: 'Foxtail millet / ragi flour', checked: false },
    { label: 'Unsweetened curd / yogurt', checked: false },
  ])

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!newItem.trim()) return
    setList((prev) => [{ label: newItem.trim(), checked: false }, ...prev])
    setNewItem('')
  }

  const visibleStaples = PANTRY_STAPLES.filter(
    (s) => retailer === 'All' || s.retailer === retailer,
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="eyebrow-label">GROCERY &amp; PANTRY</span>
          <h1 className="font-serif-display mt-1 text-3xl text-heading">
            Shopping Picks
          </h1>
        </div>
        <Link to="/meal-planner" className="btn-secondary-cream">
          Meal planner →
        </Link>
      </div>

      <Card>
        <CardHeader
          title="Your Shopping List"
          subtitle={`${list.filter((i) => !i.checked).length} items remaining`}
        />
        <CardBody className="space-y-4">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Add grocery item..."
              className="flex-1 rounded-lg border border-line bg-subtle px-3 py-2 text-sm focus:outline-none"
            />
            <button type="submit" className="btn-primary-forest">
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </form>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {list.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() =>
                  setList((prev) =>
                    prev.map((x, i) =>
                      i === idx ? { ...x, checked: !x.checked } : x,
                    ),
                  )
                }
                className="flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-sage-bg/40"
              >
                {item.checked ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-green" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-muted" />
                )}
                <span
                  className={
                    item.checked ? 'text-muted line-through' : 'font-medium text-heading'
                  }
                >
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-xl text-heading">
            Explore Pantry Staples
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Amazon', 'Flipkart', 'Blinkit'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRetailer(r)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  retailer === r
                    ? 'bg-green text-white'
                    : 'border border-line bg-subtle text-muted hover:text-heading'
                }`}
              >
                {r === 'All' ? 'All retailers' : r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleStaples.map((s) => (
            <Card key={s.name} className="panel-interactive">
              <CardBody className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <StatusBadge tone="success">{s.tag}</StatusBadge>
                  <span className="text-xs font-semibold text-muted">
                    {s.retailer}
                  </span>
                </div>
                <p className="font-serif-display text-lg text-heading">
                  {s.name}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="tabular-nums text-sm font-semibold text-heading">
                    {s.price}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setList((prev) => [
                        { label: s.name, checked: false },
                        ...prev,
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-heading hover:bg-sage-bg"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Add to list</span>
                  </button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
