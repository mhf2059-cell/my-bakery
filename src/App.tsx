import { useEffect, useMemo, useRef, useState } from 'react'

/* ── types ─────────────────────────────────────────────────────────────── */

type Unit = 'kg' | 'g' | 'L' | 'ml' | 'pc'
type YieldUnit = 'pc' | 'part' | 'kg' | 'g'
type OrderStatus = 'ordered' | 'ready' | 'delivered' | 'cancelled'

type Material = {
  id: string
  name: string
  category: string
  unit: Unit
  minStock: number
  createdAt: string
}

type Purchase = {
  id: string
  date: string
  materialId: string
  qty: number
  unitCost: number
  supplier: string
  note: string
  createdAt: string
}

type Expense = {
  id: string
  date: string
  category: string
  label: string
  amount: number
  note: string
  createdAt: string
}

type Adjustment = {
  id: string
  date: string
  materialId: string
  qty: number
  reason: string
  createdAt: string
}

type Ingredient = { id: string; materialId: string; qty: number; unit: Unit }

type Recipe = {
  id: string
  name: string
  note: string
  yieldQty: number
  yieldUnit: YieldUnit
  margin: number
  ingredients: Ingredient[]
  createdAt: string
}

type Production = {
  id: string
  date: string
  recipeId: string
  batches: number
  note: string
  createdAt: string
}

type Customer = {
  id: string
  name: string
  phone: string
  address: string
  note: string
  createdAt: string
}

type Order = {
  id: string
  date: string
  dueDate: string
  customerId: string
  description: string
  amount: number
  paid: number
  status: OrderStatus
  note: string
  createdAt: string
}

type AppData = {
  version: 1
  materials: Material[]
  purchases: Purchase[]
  expenses: Expense[]
  adjustments: Adjustment[]
  recipes: Recipe[]
  productions: Production[]
  customers: Customer[]
  orders: Order[]
}

type View = 'home' | 'materials' | 'recipes' | 'customers' | 'customer' | 'purchases' | 'expenses'

/* ── helpers ───────────────────────────────────────────────────────────── */

const STORAGE_KEY = 'bakery.data.v1'
const MASS: Record<string, number> = { g: 1, kg: 1000 }
const VOLUME: Record<string, number> = { ml: 1, L: 1000 }
const UNITS: Unit[] = ['kg', 'g', 'L', 'ml', 'pc']
const UNIT_LABEL: Record<string, string> = { kg: 'kg', g: 'g', L: 'litre', ml: 'ml', pc: 'piece' }
const YIELD_UNITS: YieldUnit[] = ['pc', 'part', 'kg', 'g']
const YIELD_LABEL: Record<string, string> = { pc: 'piece(s)', part: 'portion(s)', kg: 'kg', g: 'g' }
const ORDER_STATUS: Record<OrderStatus, string> = {
  ordered: 'Ordered',
  ready: 'Ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const EMPTY: AppData = {
  version: 1,
  materials: [],
  purchases: [],
  expenses: [],
  adjustments: [],
  recipes: [],
  productions: [],
  customers: [],
  orders: [],
}

const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`

const todayStr = (): string => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

const monthKey = (s: string): string => s.slice(0, 7)
const currentMonth = (): string => todayStr().slice(0, 7)

const round3 = (v: number): number => Math.round((Number(v) || 0) * 1000) / 1000
const fmt = (v: number): string => new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 }).format(Math.round(Number(v) || 0))
const money = (v: number): string => `₦${fmt(v)}`
const qty = (v: number): string => new Intl.NumberFormat('en-NG', { maximumFractionDigits: 3 }).format(round3(v))
const dateFmt = (s: string): string => {
  if (!s) return '—'
  const d = new Date(`${s.slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB')
}
const monthLabel = (month: string): string => {
  const d = new Date(`${month}-01T12:00:00`)
  return Number.isNaN(d.getTime()) ? month : d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}
const shiftMonth = (month: string, delta: number): string => {
  const d = new Date(`${month}-01T12:00:00`)
  if (Number.isNaN(d.getTime())) return month
  d.setMonth(d.getMonth() + delta)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function dimensionOf(unit: Unit): 'mass' | 'volume' | 'count' {
  if (MASS[unit]) return 'mass'
  if (VOLUME[unit]) return 'volume'
  return 'count'
}
function compatibleUnits(unit: Unit): Unit[] {
  const d = dimensionOf(unit)
  if (d === 'mass') return ['kg', 'g']
  if (d === 'volume') return ['L', 'ml']
  return ['pc']
}
function convertQty(value: number, from: Unit, to: Unit): number {
  if (from === to) return value
  if (MASS[from] && MASS[to]) return (value * MASS[from]) / MASS[to]
  if (VOLUME[from] && VOLUME[to]) return (value * VOLUME[from]) / VOLUME[to]
  return value
}

function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY }
    const parsed = JSON.parse(raw) as Partial<AppData>
    return {
      version: 1,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      adjustments: Array.isArray(parsed.adjustments) ? parsed.adjustments : [],
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      productions: Array.isArray(parsed.productions) ? parsed.productions : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    }
  } catch {
    return { ...EMPTY }
  }
}
function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function materialOf(data: AppData, id: string): Material | undefined {
  return data.materials.find((m) => m.id === id)
}
function customerOf(data: AppData, id: string): Customer | undefined {
  return data.customers.find((c) => c.id === id)
}
function lastPurchaseOf(data: AppData, materialId: string): Purchase | undefined {
  return [...data.purchases]
    .filter((p) => p.materialId === materialId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0]
}
function materialCost(data: AppData, materialId: string): number {
  return lastPurchaseOf(data, materialId)?.unitCost || 0
}
function stockOf(data: AppData, materialId: string): number {
  const material = materialOf(data, materialId)
  if (!material) return 0
  let stock = 0
  for (const p of data.purchases) if (p.materialId === materialId) stock += Number(p.qty) || 0
  for (const prod of data.productions) {
    const recipe = data.recipes.find((r) => r.id === prod.recipeId)
    if (!recipe) continue
    for (const ing of recipe.ingredients) {
      if (ing.materialId !== materialId) continue
      stock -= convertQty(Number(ing.qty) || 0, ing.unit, material.unit) * (Number(prod.batches) || 0)
    }
  }
  for (const adj of data.adjustments) if (adj.materialId === materialId) stock -= Number(adj.qty) || 0
  return round3(stock)
}
function stockValueOf(data: AppData, materialId: string): number {
  return Math.max(0, stockOf(data, materialId)) * materialCost(data, materialId)
}
function totalStockValue(data: AppData): number {
  return data.materials.reduce((a, m) => a + stockValueOf(data, m.id), 0)
}
function recipeCost(data: AppData, recipe: Recipe): number {
  let total = 0
  for (const ing of recipe.ingredients) {
    const material = materialOf(data, ing.materialId)
    if (!material) continue
    total += convertQty(Number(ing.qty) || 0, ing.unit, material.unit) * materialCost(data, material.id)
  }
  return Math.round(total)
}
function recipeUnitCost(data: AppData, recipe: Recipe): number {
  return recipeCost(data, recipe) / (Number(recipe.yieldQty) || 1)
}
function recipeSuggested(data: AppData, recipe: Recipe): number {
  return Math.round(recipeCost(data, recipe) * (1 + (Number(recipe.margin) || 0) / 100))
}
function productionCost(data: AppData, production: Production): number {
  const recipe = data.recipes.find((r) => r.id === production.recipeId)
  return recipe ? recipeCost(data, recipe) * (Number(production.batches) || 0) : 0
}
function purchaseTotal(p: Purchase): number {
  return Math.round((Number(p.qty) || 0) * (Number(p.unitCost) || 0))
}
function monthExpenses(data: AppData, month: string): { purchases: number; other: number; total: number } {
  const purchases = data.purchases.filter((p) => monthKey(p.date) === month).reduce((a, p) => a + purchaseTotal(p), 0)
  const other = data.expenses.filter((e) => monthKey(e.date) === month).reduce((a, e) => a + (Number(e.amount) || 0), 0)
  return { purchases, other, total: purchases + other }
}
function lowStockMaterials(data: AppData): Array<{ material: Material; stock: number }> {
  return data.materials
    .map((m) => ({ material: m, stock: stockOf(data, m.id) }))
    .filter((x) => x.material.minStock > 0 && x.stock <= x.material.minStock)
    .sort((a, b) => a.stock - b.stock)
}
function customerStats(data: AppData, customerId: string): { orders: number; total: number; paid: number; balance: number; last: string } {
  const orders = data.orders.filter((o) => o.customerId === customerId && o.status !== 'cancelled')
  const total = orders.reduce((a, o) => a + Number(o.amount || 0), 0)
  const paid = orders.reduce((a, o) => a + Number(o.paid || 0), 0)
  const last = orders.map((o) => o.date).sort().slice(-1)[0] || ''
  return { orders: orders.length, total, paid, balance: total - paid, last }
}
function monthOrders(data: AppData, month: string): { count: number; value: number } {
  const list = data.orders.filter((o) => monthKey(o.date) === month && o.status !== 'cancelled')
  return { count: list.length, value: list.reduce((a, o) => a + Number(o.amount || 0), 0) }
}

function demoData(): AppData {
  const now = new Date().toISOString()
  const m = (name: string, category: string, unit: Unit, minStock: number): Material => ({
    id: uid(), name, category, unit, minStock, createdAt: now,
  })
  const flour = m('Flour', 'Baking', 'kg', 2)
  const sugar = m('Sugar', 'Baking', 'kg', 1)
  const butter = m('Butter', 'Dairy', 'kg', 0.5)
  const eggs = m('Eggs', 'Dairy', 'pc', 6)
  const chocolate = m('Chocolate', 'Baking', 'kg', 0.3)
  const milk = m('Milk', 'Dairy', 'L', 1)
  const yeast = m('Baking powder', 'Baking', 'g', 20)
  const vanilla = m('Vanilla', 'Baking', 'g', 10)
  const materials = [flour, sugar, butter, eggs, chocolate, milk, yeast, vanilla]
  const purchase = (materialId: string, qty: number, unitCost: number, supplier: string): Purchase => ({
    id: uid(), date: todayStr(), materialId, qty, unitCost, supplier, note: '', createdAt: now,
  })
  const purchases = [
    purchase(flour.id, 5, 1200, 'Market'),
    purchase(sugar.id, 3, 1500, 'Market'),
    purchase(butter.id, 2, 4500, 'Dairy shop'),
    purchase(eggs.id, 30, 300, 'Farm'),
    purchase(chocolate.id, 1, 8500, 'Market'),
    purchase(milk.id, 5, 2000, 'Dairy shop'),
    purchase(yeast.id, 100, 25, 'Market'),
    purchase(vanilla.id, 50, 60, 'Market'),
  ]
  const recipe: Recipe = {
    id: uid(),
    name: 'Chocolate cake',
    note: 'Round tin, 1 cake',
    yieldQty: 1,
    yieldUnit: 'pc',
    margin: 60,
    ingredients: [
      { id: uid(), materialId: flour.id, qty: 250, unit: 'g' },
      { id: uid(), materialId: sugar.id, qty: 200, unit: 'g' },
      { id: uid(), materialId: butter.id, qty: 150, unit: 'g' },
      { id: uid(), materialId: eggs.id, qty: 3, unit: 'pc' },
      { id: uid(), materialId: chocolate.id, qty: 100, unit: 'g' },
      { id: uid(), materialId: milk.id, qty: 100, unit: 'ml' },
      { id: uid(), materialId: yeast.id, qty: 5, unit: 'g' },
      { id: uid(), materialId: vanilla.id, qty: 2, unit: 'g' },
    ],
    createdAt: now,
  }
  const customer: Customer = {
    id: uid(),
    name: 'Ada',
    phone: '0803 000 0000',
    address: 'Lekki',
    note: 'Birthday cakes, prefers chocolate',
    createdAt: now,
  }
  const order: Order = {
    id: uid(),
    date: todayStr(),
    dueDate: todayStr(),
    customerId: customer.id,
    description: 'Chocolate birthday cake',
    amount: 15000,
    paid: 5000,
    status: 'ordered',
    note: 'Pickup Saturday',
    createdAt: now,
  }
  return {
    version: 1,
    materials,
    purchases,
    expenses: [
      { id: uid(), date: todayStr(), category: 'Gas', label: 'Gas refill', amount: 4000, note: '', createdAt: now },
      { id: uid(), date: todayStr(), category: 'Packaging', label: 'Boxes and ribbons', amount: 3500, note: '', createdAt: now },
    ],
    adjustments: [],
    recipes: [recipe],
    productions: [],
    customers: [customer],
    orders: [order],
  }
}

/* ── app ───────────────────────────────────────────────────────────────── */

export default function App() {
  const [data, setData] = useState<AppData>(() => loadData())
  const [view, setView] = useState<View>('home')
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [materialSheet, setMaterialSheet] = useState<{ open: boolean; editing: Material | null }>({ open: false, editing: null })
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [recipeSheet, setRecipeSheet] = useState<{ open: boolean; editing: Recipe | null }>({ open: false, editing: null })
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [adjustFor, setAdjustFor] = useState<Material | null>(null)
  const [productionFor, setProductionFor] = useState<Recipe | null>(null)
  const [customerSheet, setCustomerSheet] = useState<{ open: boolean; editing: Customer | null }>({ open: false, editing: null })
  const [orderSheet, setOrderSheet] = useState<{ open: boolean; editing: Order | null; customerId: string }>({ open: false, editing: null, customerId: '' })
  const [paymentFor, setPaymentFor] = useState<Order | null>(null)
  const [installHint, setInstallHint] = useState(() => {
    if (typeof window === 'undefined') return false
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return isIOS && !standalone && localStorage.getItem('bakery.installHint') !== 'hidden'
  })

  useEffect(() => { saveData(data) }, [data])

  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  const low = useMemo(() => lowStockMaterials(data), [data])
  const month = currentMonth()
  const spending = useMemo(() => monthExpenses(data, month), [data, month])
  const orders = useMemo(() => monthOrders(data, month), [data, month])
  const customerBalance = useMemo(
    () => data.customers.reduce((a, c) => a + Math.max(0, customerStats(data, c.id).balance), 0),
    [data]
  )

  function updateCustomer(customer: Customer) {
    setData((d) => ({
      ...d,
      customers: d.customers.some((x) => x.id === customer.id)
        ? d.customers.map((x) => (x.id === customer.id ? customer : x))
        : [...d.customers, customer],
    }))
  }
  function updateOrder(order: Order) {
    setData((d) => ({
      ...d,
      orders: d.orders.some((x) => x.id === order.id)
        ? d.orders.map((x) => (x.id === order.id ? order : x))
        : [...d.orders, order],
    }))
  }
  function payOrder(orderId: string, amount: number) {
    setData((d) => ({
      ...d,
      orders: d.orders.map((o) => (o.id === orderId ? { ...o, paid: Math.min(Number(o.amount) || 0, (Number(o.paid) || 0) + amount) } : o)),
    }))
  }

  const selectedCustomer = customerOf(data, selectedCustomerId)

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">🧁</div>
          <div>
            <div className="brand-title">My Bakery</div>
            <div className="brand-sub">Cakes · costs · customers</div>
          </div>
        </div>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings">
          <Icon name="gear" />
        </button>
      </header>

      <main className="main">
        {installHint && view === 'home' && (
          <div className="install-banner">
            <span className="install-icon">📲</span>
            <div>
              <strong>Install on this iPhone</strong>
              <p>In Safari, tap <b>Share</b> at the bottom, then <b>Add to Home Screen</b>. If this opened inside WhatsApp, tap <b>•••</b> and choose <b>Open in Safari</b> first. The app then works offline.</p>
            </div>
            <button
              className="icon-btn"
              aria-label="Dismiss"
              onClick={() => {
                localStorage.setItem('bakery.installHint', 'hidden')
                setInstallHint(false)
              }}
            >
              ✕
            </button>
          </div>
        )}
        {view === 'home' && (
          <Home
            data={data}
            month={month}
            spending={spending}
            orders={orders}
            customerBalance={customerBalance}
            low={low}
            onBuy={() => setPurchaseOpen(true)}
            onRecipe={() => setRecipeSheet({ open: true, editing: null })}
            onCustomer={() => setCustomerSheet({ open: true, editing: null })}
            onOrder={() => setOrderSheet({ open: true, editing: null, customerId: data.customers[0]?.id || '' })}
            onCustomers={() => setView('customers')}
            onMaterials={() => setView('materials')}
            onRecipes={() => setView('recipes')}
          />
        )}
        {view === 'materials' && (
          <Materials
            data={data}
            onNew={() => setMaterialSheet({ open: true, editing: null })}
            onEdit={(m) => setMaterialSheet({ open: true, editing: m })}
            onAdjust={(m) => setAdjustFor(m)}
            onBuy={() => setPurchaseOpen(true)}
          />
        )}
        {view === 'recipes' && (
          <Recipes
            data={data}
            onNew={() => setRecipeSheet({ open: true, editing: null })}
            onEdit={(r) => setRecipeSheet({ open: true, editing: r })}
            onProduce={(r) => setProductionFor(r)}
          />
        )}
        {view === 'customers' && (
          <Customers
            data={data}
            onNew={() => setCustomerSheet({ open: true, editing: null })}
            onOpen={(c) => { setSelectedCustomerId(c.id); setView('customer') }}
          />
        )}
        {view === 'customer' && selectedCustomer && (
          <CustomerDetail
            data={data}
            customer={selectedCustomer}
            onBack={() => setView('customers')}
            onEdit={() => setCustomerSheet({ open: true, editing: selectedCustomer })}
            onOrder={() => setOrderSheet({ open: true, editing: null, customerId: selectedCustomer.id })}
            onPay={(o) => setPaymentFor(o)}
            onDeleteOrder={(id) => setData((d) => ({ ...d, orders: d.orders.filter((o) => o.id !== id) }))}
          />
        )}
        {view === 'purchases' && (
          <Purchases
            data={data}
            onNew={() => setPurchaseOpen(true)}
            onDelete={(id) => setData((d) => ({ ...d, purchases: d.purchases.filter((p) => p.id !== id) }))}
          />
        )}
        {view === 'expenses' && (
          <Expenses
            data={data}
            month={month}
            onNew={() => setExpenseOpen(true)}
            onDelete={(id) => setData((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }))}
          />
        )}
      </main>

      <BottomNav
        view={view === 'customer' ? 'customers' : view}
        setView={(v) => { setView(v); if (v !== 'customer') setSelectedCustomerId('') }}
      />

      {materialSheet.open && (
        <MaterialSheet
          editing={materialSheet.editing}
          onClose={() => setMaterialSheet({ open: false, editing: null })}
          onSave={(m) => {
            setData((d) => ({
              ...d,
              materials: materialSheet.editing ? d.materials.map((x) => (x.id === m.id ? m : x)) : [...d.materials, m],
            }))
            setMaterialSheet({ open: false, editing: null })
          }}
        />
      )}
      {adjustFor && (
        <AdjustSheet
          material={adjustFor}
          onClose={() => setAdjustFor(null)}
          onSave={(a) => { setData((d) => ({ ...d, adjustments: [...d.adjustments, a] })); setAdjustFor(null) }}
        />
      )}
      {purchaseOpen && (
        <PurchaseSheet
          data={data}
          onClose={() => setPurchaseOpen(false)}
          onSave={(p) => { setData((d) => ({ ...d, purchases: [...d.purchases, p] })); setPurchaseOpen(false) }}
        />
      )}
      {recipeSheet.open && (
        <RecipeSheet
          data={data}
          editing={recipeSheet.editing}
          onClose={() => setRecipeSheet({ open: false, editing: null })}
          onSave={(r) => {
            setData((d) => ({
              ...d,
              recipes: recipeSheet.editing ? d.recipes.map((x) => (x.id === r.id ? r : x)) : [...d.recipes, r],
            }))
            setRecipeSheet({ open: false, editing: null })
          }}
        />
      )}
      {productionFor && (
        <ProductionSheet
          data={data}
          recipe={productionFor}
          onClose={() => setProductionFor(null)}
          onSave={(p) => { setData((d) => ({ ...d, productions: [...d.productions, p] })); setProductionFor(null) }}
        />
      )}
      {expenseOpen && (
        <ExpenseSheet
          onClose={() => setExpenseOpen(false)}
          onSave={(e) => { setData((d) => ({ ...d, expenses: [...d.expenses, e] })); setExpenseOpen(false) }}
        />
      )}
      {customerSheet.open && (
        <CustomerSheet
          editing={customerSheet.editing}
          onClose={() => setCustomerSheet({ open: false, editing: null })}
          onSave={(c) => { updateCustomer(c); setCustomerSheet({ open: false, editing: null }) }}
        />
      )}
      {orderSheet.open && (
        <OrderSheet
          data={data}
          editing={orderSheet.editing}
          customerId={orderSheet.customerId}
          onClose={() => setOrderSheet({ open: false, editing: null, customerId: '' })}
          onSave={(o) => { updateOrder(o); setOrderSheet({ open: false, editing: null, customerId: '' }) }}
        />
      )}
      {paymentFor && (
        <PaymentSheet
          order={paymentFor}
          onClose={() => setPaymentFor(null)}
          onSave={(amount) => { payOrder(paymentFor.id, amount); setPaymentFor(null) }}
        />
      )}
      {settingsOpen && (
        <SettingsSheet
          data={data}
          onClose={() => setSettingsOpen(false)}
          onImport={(next) => { setData(next); setSettingsOpen(false) }}
          onDemo={() => { setData(demoData()); setSettingsOpen(false) }}
          onReset={() => { setData({ ...EMPTY }); setSettingsOpen(false) }}
        />
      )}
    </div>
  )
}

/* ── home ───────────────────────────────────────────────────────────────── */

function Home({
  data, month, spending, orders, customerBalance, low,
  onBuy, onRecipe, onCustomer, onOrder, onCustomers, onMaterials, onRecipes,
}: {
  data: AppData
  month: string
  spending: { purchases: number; other: number; total: number }
  orders: { count: number; value: number }
  customerBalance: number
  low: Array<{ material: Material; stock: number }>
  onBuy: () => void
  onRecipe: () => void
  onCustomer: () => void
  onOrder: () => void
  onCustomers: () => void
  onMaterials: () => void
  onRecipes: () => void
}) {
  const upcoming = data.orders
    .filter((o) => o.status === 'ordered' || o.status === 'ready')
    .sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date))
    .slice(0, 4)
  const recent = [...data.purchases.map((p) => ({ kind: 'purchase' as const, date: p.date, createdAt: p.createdAt, p })), ...data.productions.map((p) => ({ kind: 'production' as const, date: p.date, createdAt: p.createdAt, p }))]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-kicker">Spending in {monthLabel(month)}</div>
        <div className="hero-amount">{money(spending.total)}</div>
        <div className="hero-split">
          <span>Materials {money(spending.purchases)}</span>
          <span>Other {money(spending.other)}</span>
        </div>
      </section>

      <div className="kpi-grid">
        <button className="kpi" onClick={onMaterials}>
          <span className="kpi-label">Stock value</span>
          <strong>{money(totalStockValue(data))}</strong>
          <span className="kpi-sub">{data.materials.length} material(s)</span>
        </button>
        <button className="kpi" onClick={onCustomers}>
          <span className="kpi-label">Customers owe</span>
          <strong>{money(customerBalance)}</strong>
          <span className="kpi-sub">{data.customers.length} customer(s)</span>
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi static">
          <span className="kpi-label">Orders this month</span>
          <strong>{orders.count}</strong>
          <span className="kpi-sub">{money(orders.value)}</span>
        </div>
        <button className="kpi" onClick={onRecipes}>
          <span className="kpi-label">Recipes</span>
          <strong>{data.recipes.length}</strong>
          <span className="kpi-sub">{data.productions.length} production(s)</span>
        </button>
      </div>

      <div className="quick-grid four">
        <button className="quick" onClick={onBuy}><Icon name="cart" /><span>Buy</span></button>
        <button className="quick" onClick={onRecipe}><Icon name="book" /><span>Recipe</span></button>
        <button className="quick" onClick={onCustomer}><Icon name="users" /><span>Customer</span></button>
        <button className="quick" onClick={onOrder}><Icon name="cake" /><span>Order</span></button>
      </div>

      {low.length > 0 && (
        <section className="card warn-card">
          <div className="row-between">
            <div>
              <div className="section-title">Stock to watch</div>
              <div className="muted">{low.length} material(s) at or below minimum</div>
            </div>
            <button className="text-btn" onClick={onMaterials}>View</button>
          </div>
          <div className="low-list">
            {low.slice(0, 4).map((x) => (
              <div key={x.material.id} className="low-row">
                <span>{x.material.name}</span>
                <span className={x.stock <= 0 ? 'danger' : 'warn'}>{qty(x.stock)} {UNIT_LABEL[x.material.unit]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="card">
          <div className="row-between">
            <div className="section-title">Upcoming orders</div>
            <button className="text-btn" onClick={onCustomers}>All customers</button>
          </div>
          <div className="activity">
            {upcoming.map((o) => {
              const c = customerOf(data, o.customerId)
              return (
                <div key={o.id} className="activity-row">
                  <span className="pill">{dateFmt(o.dueDate || o.date)}</span>
                  <span className="activity-main">{c?.name || 'Customer'} · {o.description || 'Cake order'}</span>
                  <span className="activity-amount">{money(o.amount)}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="card">
        <div className="section-title">Recent activity</div>
        {recent.length === 0 ? (
          <div className="empty">No activity yet. Start with a material, a purchase or a recipe.</div>
        ) : (
          <div className="activity">
            {recent.map((r) => {
              if (r.kind === 'purchase') {
                const m = materialOf(data, r.p.materialId)
                return (
                  <div key={r.p.id} className="activity-row">
                    <span className="pill">{dateFmt(r.date)}</span>
                    <span className="activity-main">Bought {m?.name || 'material'}</span>
                    <span className="activity-amount">{money(purchaseTotal(r.p))}</span>
                  </div>
                )
              }
              const recipe = data.recipes.find((x) => x.id === r.p.recipeId)
              return (
                <div key={r.p.id} className="activity-row">
                  <span className="pill">{dateFmt(r.date)}</span>
                  <span className="activity-main">Made {recipe?.name || 'recipe'}</span>
                  <span className="activity-amount">{money(productionCost(data, r.p))}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

/* ── materials ─────────────────────────────────────────────────────────── */

function Materials({
  data, onNew, onEdit, onAdjust, onBuy,
}: {
  data: AppData
  onNew: () => void
  onEdit: (m: Material) => void
  onAdjust: (m: Material) => void
  onBuy: () => void
}) {
  const [q, setQ] = useState('')
  const filtered = data.materials.filter((m) => !q.trim() || `${m.name} ${m.category}`.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="stack">
      <div className="screen-head">
        <div><h1>Raw materials</h1><p>What you buy, what is left, what it costs.</p></div>
        <button className="primary-btn" onClick={onNew}>+ Add</button>
      </div>
      <div className="search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a material…" /></div>
      {filtered.length === 0 ? (
        <Empty text="No material yet. Add flour, sugar, butter, eggs…" action="Add a material" onAction={onNew} />
      ) : (
        <div className="list">
          {filtered.map((m) => {
            const stock = stockOf(data, m.id)
            const cost = materialCost(data, m.id)
            const low = m.minStock > 0 && stock <= m.minStock
            return (
              <div key={m.id} className="list-card">
                <div className="list-main">
                  <div className="list-title">{m.name}</div>
                  <div className="muted">{m.category || 'No category'} · {UNIT_LABEL[m.unit]}</div>
                  <div className="list-meta">
                    <span className={low ? 'danger' : ''}>{qty(stock)} {UNIT_LABEL[m.unit]}</span>
                    <span>{money(stockValueOf(data, m.id))}</span>
                  </div>
                </div>
                <div className="list-actions">
                  <button className="chip" onClick={onBuy}>Buy</button>
                  <button className="chip" onClick={() => onAdjust(m)}>Loss</button>
                  <button className="chip" onClick={() => onEdit(m)}>Edit</button>
                </div>
                <div className="list-foot">
                  <span>Last price: {cost ? `${money(cost)} / ${UNIT_LABEL[m.unit]}` : '—'}</span>
                  <span className={low ? 'warn' : 'ok'}>{low ? 'Low stock' : 'OK'}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function MaterialSheet({ editing, onClose, onSave }: { editing: Material | null; onClose: () => void; onSave: (m: Material) => void }) {
  const [name, setName] = useState(editing?.name || '')
  const [category, setCategory] = useState(editing?.category || '')
  const [unit, setUnit] = useState<Unit>(editing?.unit || 'kg')
  const [minStock, setMinStock] = useState(editing?.minStock || 0)
  function save() {
    if (!name.trim()) return
    onSave({ id: editing?.id || uid(), name: name.trim(), category: category.trim(), unit, minStock: Number(minStock) || 0, createdAt: editing?.createdAt || new Date().toISOString() })
  }
  return (
    <Sheet title={editing ? 'Edit material' : 'New material'} onClose={onClose} onSave={save} saveLabel="Save" disabled={!name.trim()}>
      <Field label="Name" value={name} onChange={setName} placeholder="e.g. Flour" autoFocus />
      <Field label="Category" value={category} onChange={setCategory} placeholder="Baking, dairy, packaging…" />
      <Select label="Purchase unit" value={unit} onChange={(v) => setUnit(v as Unit)}>
        {UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]} ({u})</option>)}
      </Select>
      <NumberField label="Low-stock alert" value={minStock} onChange={setMinStock} suffix={UNIT_LABEL[unit]} />
      <p className="hint">Stock is calculated from purchases, recipes produced and losses.</p>
    </Sheet>
  )
}

function AdjustSheet({ material, onClose, onSave }: { material: Material; onClose: () => void; onSave: (a: Adjustment) => void }) {
  const [qtyLost, setQtyLost] = useState(0)
  const [reason, setReason] = useState('Loss / breakage')
  const [date, setDate] = useState(todayStr())
  function save() {
    if (qtyLost <= 0) return
    onSave({ id: uid(), date, materialId: material.id, qty: Number(qtyLost), reason, createdAt: new Date().toISOString() })
  }
  return (
    <Sheet title={`Loss — ${material.name}`} onClose={onClose} onSave={save} saveLabel="Save loss" disabled={qtyLost <= 0}>
      <NumberField label="Quantity lost" value={qtyLost} onChange={setQtyLost} suffix={UNIT_LABEL[material.unit]} />
      <Field label="Reason" value={reason} onChange={setReason} />
      <Field label="Date" value={date} onChange={setDate} type="date" />
    </Sheet>
  )
}

/* ── purchases ─────────────────────────────────────────────────────────── */

function Purchases({ data, onNew, onDelete }: { data: AppData; onNew: () => void; onDelete: (id: string) => void }) {
  const rows = [...data.purchases].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const total = rows.reduce((a, p) => a + purchaseTotal(p), 0)
  return (
    <div className="stack">
      <div className="screen-head">
        <div><h1>Purchases</h1><p>{rows.length} purchase(s) · {money(total)}</p></div>
        <button className="primary-btn" onClick={onNew}>+ Purchase</button>
      </div>
      {rows.length === 0 ? (
        <Empty text="No purchase yet. Record your first material." action="Add a purchase" onAction={onNew} />
      ) : (
        <div className="list">
          {rows.map((p) => {
            const m = materialOf(data, p.materialId)
            return (
              <div key={p.id} className="list-card">
                <div className="list-main">
                  <div className="list-title">{m?.name || 'Deleted material'}</div>
                  <div className="muted">{dateFmt(p.date)} {p.supplier ? `· ${p.supplier}` : ''}</div>
                  <div className="list-meta">
                    <span>{qty(p.qty)} {m ? UNIT_LABEL[m.unit] : ''}</span>
                    <span>{p.unitCost ? `${money(p.unitCost)} / ${m ? UNIT_LABEL[m.unit] : ''}` : ''}</span>
                  </div>
                  {p.note && <div className="note">{p.note}</div>}
                </div>
                <div className="price-block">
                  <strong>{money(purchaseTotal(p))}</strong>
                  <button className="text-btn danger" onClick={() => { if (confirm('Delete this purchase? Stock will be recalculated.')) onDelete(p.id) }}>Delete</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PurchaseSheet({ data, onClose, onSave }: { data: AppData; onClose: () => void; onSave: (p: Purchase) => void }) {
  const [materialId, setMaterialId] = useState(data.materials[0]?.id || '')
  const [date, setDate] = useState(todayStr())
  const [qtyValue, setQtyValue] = useState(1)
  const [unitCost, setUnitCost] = useState(0)
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const material = materialOf(data, materialId)

  useEffect(() => {
    if (material) setUnitCost(lastPurchaseOf(data, material.id)?.unitCost || 0)
  }, [materialId])

  function save() {
    if (!materialId || qtyValue <= 0) return
    onSave({ id: uid(), date, materialId, qty: Number(qtyValue), unitCost: Math.round(Number(unitCost) || 0), supplier: supplier.trim(), note: note.trim(), createdAt: new Date().toISOString() })
  }
  return (
    <Sheet title="New purchase" onClose={onClose} onSave={save} saveLabel="Save purchase" disabled={!materialId || qtyValue <= 0}>
      {!data.materials.length ? (
        <div className="empty">Add a raw material first.</div>
      ) : (
        <>
          <Select label="Material" value={materialId} onChange={setMaterialId}>
            {data.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          <Field label="Date" value={date} onChange={setDate} type="date" />
          <NumberField label="Quantity bought" value={qtyValue} onChange={setQtyValue} suffix={material ? UNIT_LABEL[material.unit] : ''} />
          <NumberField label="Unit price" value={unitCost} onChange={setUnitCost} suffix="₦" />
          <Field label="Supplier (optional)" value={supplier} onChange={setSupplier} placeholder="Market, dairy shop…" />
          <Field label="Note (optional)" value={note} onChange={setNote} />
          <div className="total-box"><span>Purchase total</span><strong>{money(qtyValue * unitCost)}</strong></div>
        </>
      )}
    </Sheet>
  )
}

/* ── recipes ───────────────────────────────────────────────────────────── */

function Recipes({ data, onNew, onEdit, onProduce }: { data: AppData; onNew: () => void; onEdit: (r: Recipe) => void; onProduce: (r: Recipe) => void }) {
  return (
    <div className="stack">
      <div className="screen-head">
        <div><h1>Recipes</h1><p>The real cost of each cake, using your latest prices.</p></div>
        <button className="primary-btn" onClick={onNew}>+ Recipe</button>
      </div>
      {data.recipes.length === 0 ? (
        <Empty text="No recipe yet. Create your first cake." action="Create a recipe" onAction={onNew} />
      ) : (
        <div className="list">
          {data.recipes.map((r) => {
            const cost = recipeCost(data, r)
            const perUnit = recipeUnitCost(data, r)
            const suggested = recipeSuggested(data, r)
            return (
              <div key={r.id} className="recipe-card">
                <div className="recipe-head">
                  <div>
                    <div className="list-title">{r.name}</div>
                    <div className="muted">{r.ingredients.length} ingredient(s) · makes {qty(r.yieldQty)} {YIELD_LABEL[r.yieldUnit]}</div>
                  </div>
                  <div className="recipe-cost"><strong>{money(cost)}</strong><span>per batch</span></div>
                </div>
                {r.note && <div className="note">{r.note}</div>}
                <div className="recipe-stats">
                  <div><span>Cost / {YIELD_LABEL[r.yieldUnit]}</span><strong>{money(perUnit)}</strong></div>
                  <div><span>Suggested price ({r.margin}% margin)</span><strong>{money(suggested)}</strong></div>
                </div>
                <div className="recipe-actions">
                  <button className="primary-btn small" onClick={() => onProduce(r)}>Make</button>
                  <button className="chip" onClick={() => onEdit(r)}>Edit</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function RecipeSheet({ data, editing, onClose, onSave }: { data: AppData; editing: Recipe | null; onClose: () => void; onSave: (r: Recipe) => void }) {
  const [name, setName] = useState(editing?.name || '')
  const [note, setNote] = useState(editing?.note || '')
  const [yieldQtyValue, setYieldQtyValue] = useState(editing?.yieldQty || 1)
  const [yieldUnit, setYieldUnit] = useState<YieldUnit>(editing?.yieldUnit || 'pc')
  const [margin, setMargin] = useState(editing?.margin ?? 50)
  const [ingredients, setIngredients] = useState<Ingredient[]>(editing?.ingredients || [])
  const [materialId, setMaterialId] = useState(data.materials[0]?.id || '')
  const [ingQty, setIngQty] = useState(0)
  const [ingUnit, setIngUnit] = useState<Unit>(data.materials[0]?.unit || 'kg')

  useEffect(() => {
    const m = materialOf(data, materialId)
    if (m) setIngUnit(m.unit)
  }, [materialId])

  const draft: Recipe = { id: editing?.id || 'draft', name, note, yieldQty: Number(yieldQtyValue) || 1, yieldUnit, margin: Number(margin) || 0, ingredients, createdAt: editing?.createdAt || new Date().toISOString() }
  const cost = recipeCost(data, draft)
  const perUnit = recipeUnitCost(data, draft)
  const suggested = recipeSuggested(data, draft)

  function addIngredient() {
    if (!materialId || ingQty <= 0) return
    setIngredients([...ingredients, { id: uid(), materialId, qty: Number(ingQty), unit: ingUnit }])
    setIngQty(0)
  }
  function save() {
    if (!name.trim() || !ingredients.length) return
    onSave({ ...draft, id: editing?.id || uid(), name: name.trim() })
  }
  const selectedMaterial = materialOf(data, materialId)

  return (
    <Sheet title={editing ? 'Edit recipe' : 'New recipe'} onClose={onClose} onSave={save} saveLabel="Save recipe" disabled={!name.trim() || !ingredients.length}>
      <Field label="Recipe name" value={name} onChange={setName} placeholder="e.g. Chocolate cake" autoFocus />
      <div className="two-cols">
        <NumberField label="Makes" value={yieldQtyValue} onChange={setYieldQtyValue} />
        <Select label="Unit" value={yieldUnit} onChange={(v) => setYieldUnit(v as YieldUnit)}>
          {YIELD_UNITS.map((u) => <option key={u} value={u}>{YIELD_LABEL[u]}</option>)}
        </Select>
      </div>
      <NumberField label="Target margin" value={margin} onChange={setMargin} suffix="%" />
      <Field label="Note (optional)" value={note} onChange={setNote} />

      <div className="subhead">Ingredients</div>
      {data.materials.length === 0 ? (
        <div className="empty">Add raw materials first.</div>
      ) : (
        <>
          <div className="ingredient-add">
            <Select label="Material" value={materialId} onChange={setMaterialId}>
              {data.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
            <NumberField label="Quantity" value={ingQty} onChange={setIngQty} suffix={selectedMaterial ? UNIT_LABEL[ingUnit] : ''} />
            <Select label="Unit" value={ingUnit} onChange={(v) => setIngUnit(v as Unit)}>
              {selectedMaterial && compatibleUnits(selectedMaterial.unit).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
            </Select>
            <button className="primary-btn small add-btn" onClick={addIngredient}>Add</button>
          </div>
          <div className="ingredient-list">
            {ingredients.map((ing) => {
              const m = materialOf(data, ing.materialId)
              const lineCost = m ? convertQty(ing.qty, ing.unit, m.unit) * materialCost(data, m.id) : 0
              return (
                <div key={ing.id} className="ingredient-row">
                  <div><div>{m?.name || 'Deleted material'}</div><div className="muted">{qty(ing.qty)} {UNIT_LABEL[ing.unit]}</div></div>
                  <div className="ingredient-right">
                    <span>{money(lineCost)}</span>
                    <button className="text-btn danger" onClick={() => setIngredients(ingredients.filter((x) => x.id !== ing.id))}>×</button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
      <div className="total-box stacked">
        <div><span>Batch cost</span><strong>{money(cost)}</strong></div>
        <div><span>Cost / {YIELD_LABEL[yieldUnit]}</span><strong>{money(perUnit)}</strong></div>
        <div><span>Suggested price</span><strong className="accent">{money(suggested)}</strong></div>
      </div>
    </Sheet>
  )
}

function ProductionSheet({ data, recipe, onClose, onSave }: { data: AppData; recipe: Recipe; onClose: () => void; onSave: (p: Production) => void }) {
  const [batches, setBatches] = useState(1)
  const [date, setDate] = useState(todayStr())
  const [note, setNote] = useState('')
  const cost = recipeCost(data, recipe) * batches
  const missing = recipe.ingredients
    .map((ing) => {
      const m = materialOf(data, ing.materialId)
      if (!m) return null
      const needed = convertQty(ing.qty, ing.unit, m.unit) * batches
      const stock = stockOf(data, m.id)
      return needed > stock ? `${m.name} (short ${qty(needed - stock)} ${UNIT_LABEL[m.unit]})` : null
    })
    .filter(Boolean) as string[]
  function save() {
    if (batches <= 0) return
    onSave({ id: uid(), date, recipeId: recipe.id, batches: Number(batches), note: note.trim(), createdAt: new Date().toISOString() })
  }
  return (
    <Sheet title={`Make — ${recipe.name}`} onClose={onClose} onSave={save} saveLabel="Save production" disabled={batches <= 0}>
      <div className="two-cols">
        <NumberField label="Number of batches" value={batches} onChange={setBatches} />
        <Field label="Date" value={date} onChange={setDate} type="date" />
      </div>
      <Field label="Note (optional)" value={note} onChange={setNote} />
      <div className="total-box"><span>Material cost used</span><strong>{money(cost)}</strong></div>
      {missing.length > 0 && (
        <div className="warn-box">
          <strong>Not enough stock</strong>
          <div>{missing.join(' · ')}</div>
          <div className="muted">The production will still be saved and stock may go negative.</div>
        </div>
      )}
      <p className="hint">Production consumes materials from stock. The purchase of those materials is already counted in spending.</p>
    </Sheet>
  )
}

/* ── customers & orders ────────────────────────────────────────────────── */

function Customers({ data, onNew, onOpen }: { data: AppData; onNew: () => void; onOpen: (c: Customer) => void }) {
  const [q, setQ] = useState('')
  const list = data.customers.filter((c) => !q.trim() || `${c.name} ${c.phone} ${c.address}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="stack">
      <div className="screen-head">
        <div><h1>Customers</h1><p>Who they are, what they ordered, what they owe.</p></div>
        <button className="primary-btn" onClick={onNew}>+ Customer</button>
      </div>
      <div className="search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a customer…" /></div>
      {list.length === 0 ? (
        <Empty text="No customer yet. Add the people who order cakes." action="Add a customer" onAction={onNew} />
      ) : (
        <div className="list">
          {list.map((c) => {
            const s = customerStats(data, c.id)
            return (
              <button key={c.id} className="list-card customer-card" onClick={() => onOpen(c)}>
                <div className="avatar">{c.name.slice(0, 1).toUpperCase()}</div>
                <div className="list-main">
                  <div className="list-title">{c.name}</div>
                  <div className="muted">{c.phone || c.address || 'No contact details'}</div>
                  <div className="list-meta">
                    <span>{s.orders} order(s)</span>
                    <span className={s.balance > 0 ? 'danger' : 'ok'}>{s.balance > 0 ? `${money(s.balance)} due` : 'Paid'}</span>
                  </div>
                </div>
                <div className="chev">›</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CustomerDetail({
  data, customer, onBack, onEdit, onOrder, onPay, onDeleteOrder,
}: {
  data: AppData
  customer: Customer
  onBack: () => void
  onEdit: () => void
  onOrder: () => void
  onPay: (o: Order) => void
  onDeleteOrder: (id: string) => void
}) {
  const s = customerStats(data, customer.id)
  const orders = data.orders.filter((o) => o.customerId === customer.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  return (
    <div className="stack">
      <div className="screen-head">
        <button className="icon-btn back" onClick={onBack} aria-label="Back">‹</button>
        <div><h1>{customer.name}</h1><p>{customer.phone || 'No phone'} {customer.address ? `· ${customer.address}` : ''}</p></div>
        <button className="chip" onClick={onEdit}>Edit</button>
      </div>

      <div className="kpi-grid">
        <div className="kpi static"><span className="kpi-label">Orders</span><strong>{s.orders}</strong><span className="kpi-sub">{money(s.total)} total</span></div>
        <div className="kpi static"><span className="kpi-label">Balance due</span><strong className={s.balance > 0 ? 'danger-text' : 'accent'}>{money(s.balance)}</strong><span className="kpi-sub">{money(s.paid)} paid</span></div>
      </div>
      {customer.note && <div className="card note-card">{customer.note}</div>}
      <button className="primary-btn full" onClick={onOrder}>+ New order</button>

      <div className="subhead">Orders</div>
      {orders.length === 0 ? (
        <Empty text="No order for this customer yet." action="Add an order" onAction={onOrder} />
      ) : (
        <div className="list">
          {orders.map((o) => {
            const balance = Math.max(0, Number(o.amount) - Number(o.paid))
            return (
              <div key={o.id} className="order-card">
                <div className="order-head">
                  <div>
                    <div className="list-title">{o.description || 'Cake order'}</div>
                    <div className="muted">{dateFmt(o.date)} {o.dueDate ? `· due ${dateFmt(o.dueDate)}` : ''}</div>
                  </div>
                  <span className={`status ${o.status}`}>{ORDER_STATUS[o.status]}</span>
                </div>
                <div className="order-money">
                  <span>Total <strong>{money(o.amount)}</strong></span>
                  <span>Paid <strong>{money(o.paid)}</strong></span>
                  <span className={balance > 0 ? 'danger' : 'ok'}>Due <strong>{money(balance)}</strong></span>
                </div>
                {o.note && <div className="note">{o.note}</div>}
                <div className="order-actions">
                  {balance > 0 && <button className="chip" onClick={() => onPay(o)}>Record payment</button>}
                  <button className="text-btn danger" onClick={() => { if (confirm('Delete this order?')) onDeleteOrder(o.id) }}>Delete</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CustomerSheet({ editing, onClose, onSave }: { editing: Customer | null; onClose: () => void; onSave: (c: Customer) => void }) {
  const [name, setName] = useState(editing?.name || '')
  const [phone, setPhone] = useState(editing?.phone || '')
  const [address, setAddress] = useState(editing?.address || '')
  const [note, setNote] = useState(editing?.note || '')
  function save() {
    if (!name.trim()) return
    onSave({ id: editing?.id || uid(), name: name.trim(), phone: phone.trim(), address: address.trim(), note: note.trim(), createdAt: editing?.createdAt || new Date().toISOString() })
  }
  return (
    <Sheet title={editing ? 'Edit customer' : 'New customer'} onClose={onClose} onSave={save} saveLabel="Save customer" disabled={!name.trim()}>
      <Field label="Name" value={name} onChange={setName} placeholder="e.g. Ada" autoFocus />
      <Field label="Phone" value={phone} onChange={setPhone} placeholder="0803…" type="tel" />
      <Field label="Address / area" value={address} onChange={setAddress} placeholder="Lekki, Ikeja…" />
      <Field label="Note" value={note} onChange={setNote} placeholder="Birthday, prefers chocolate…" />
    </Sheet>
  )
}

function OrderSheet({
  data, editing, customerId, onClose, onSave,
}: {
  data: AppData
  editing: Order | null
  customerId: string
  onClose: () => void
  onSave: (o: Order) => void
}) {
  const [cid, setCid] = useState(editing?.customerId || customerId || data.customers[0]?.id || '')
  const [date, setDate] = useState(editing?.date || todayStr())
  const [dueDate, setDueDate] = useState(editing?.dueDate || todayStr())
  const [description, setDescription] = useState(editing?.description || '')
  const [amount, setAmount] = useState(editing?.amount || 0)
  const [paid, setPaid] = useState(editing?.paid || 0)
  const [status, setStatus] = useState<OrderStatus>(editing?.status || 'ordered')
  const [note, setNote] = useState(editing?.note || '')
  function save() {
    if (!cid || amount <= 0) return
    onSave({
      id: editing?.id || uid(),
      customerId: cid,
      date,
      dueDate,
      description: description.trim(),
      amount: Math.round(Number(amount) || 0),
      paid: Math.min(Math.round(Number(paid) || 0), Math.round(Number(amount) || 0)),
      status,
      note: note.trim(),
      createdAt: editing?.createdAt || new Date().toISOString(),
    })
  }
  return (
    <Sheet title={editing ? 'Edit order' : 'New order'} onClose={onClose} onSave={save} saveLabel="Save order" disabled={!cid || amount <= 0}>
      {!data.customers.length ? (
        <div className="empty">Add a customer first.</div>
      ) : (
        <>
          <Select label="Customer" value={cid} onChange={setCid}>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Field label="Order date" value={date} onChange={setDate} type="date" />
          <Field label="Due / pickup date" value={dueDate} onChange={setDueDate} type="date" />
          <Field label="What did they order?" value={description} onChange={setDescription} placeholder="Chocolate birthday cake" />
          <div className="two-cols">
            <NumberField label="Total price" value={amount} onChange={setAmount} suffix="₦" />
            <NumberField label="Deposit / paid" value={paid} onChange={setPaid} suffix="₦" />
          </div>
          <Select label="Status" value={status} onChange={(v) => setStatus(v as OrderStatus)}>
            {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <option key={s} value={s}>{ORDER_STATUS[s]}</option>)}
          </Select>
          <Field label="Note (optional)" value={note} onChange={setNote} />
          <div className="total-box"><span>Balance due</span><strong>{money(Math.max(0, amount - paid))}</strong></div>
        </>
      )}
    </Sheet>
  )
}

function PaymentSheet({ order, onClose, onSave }: { order: Order; onClose: () => void; onSave: (amount: number) => void }) {
  const due = Math.max(0, Number(order.amount) - Number(order.paid))
  const [amount, setAmount] = useState(due)
  function save() {
    if (amount <= 0) return
    onSave(Math.min(amount, due))
  }
  return (
    <Sheet title="Record payment" onClose={onClose} onSave={save} saveLabel="Save payment" disabled={amount <= 0}>
      <div className="total-box"><span>Balance due</span><strong>{money(due)}</strong></div>
      <NumberField label="Amount received" value={amount} onChange={setAmount} suffix="₦" />
    </Sheet>
  )
}

/* ── expenses ──────────────────────────────────────────────────────────── */

function Expenses({ data, month, onNew, onDelete }: { data: AppData; month: string; onNew: () => void; onDelete: (id: string) => void }) {
  const [selectedMonth, setSelectedMonth] = useState(month)
  const sums = monthExpenses(data, selectedMonth)
  const other = [...data.expenses].filter((e) => monthKey(e.date) === selectedMonth).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const purchases = [...data.purchases].filter((p) => monthKey(p.date) === selectedMonth)
  return (
    <div className="stack">
      <div className="screen-head">
        <div><h1>Spending</h1><p>Materials bought + other expenses.</p></div>
        <button className="primary-btn" onClick={onNew}>+ Expense</button>
      </div>
      <div className="month-nav">
        <button className="month-arrow" aria-label="Previous month" onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}>‹</button>
        <div>
          <span>Month</span>
          <strong>{monthLabel(selectedMonth)}</strong>
        </div>
        <button className="month-arrow" aria-label="Next month" onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}>›</button>
      </div>
      <div className="kpi-grid">
        <div className="kpi static"><span className="kpi-label">Material purchases</span><strong>{money(sums.purchases)}</strong><span className="kpi-sub">{purchases.length} purchase(s)</span></div>
        <div className="kpi static"><span className="kpi-label">Other expenses</span><strong>{money(sums.other)}</strong><span className="kpi-sub">{other.length} expense(s)</span></div>
      </div>
      <div className="hero small"><div className="hero-kicker">Total for the month</div><div className="hero-amount">{money(sums.total)}</div></div>
      <div className="subhead">Other expenses</div>
      {other.length === 0 ? (
        <Empty text="No other expense this month." action="Add an expense" onAction={onNew} />
      ) : (
        <div className="list">
          {other.map((e) => (
            <div key={e.id} className="list-card">
              <div className="list-main">
                <div className="list-title">{e.label || e.category || 'Expense'}</div>
                <div className="muted">{dateFmt(e.date)} {e.category ? `· ${e.category}` : ''}</div>
                {e.note && <div className="note">{e.note}</div>}
              </div>
              <div className="price-block">
                <strong>{money(e.amount)}</strong>
                <button className="text-btn danger" onClick={() => { if (confirm('Delete this expense?')) onDelete(e.id) }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ExpenseSheet({ onClose, onSave }: { onClose: () => void; onSave: (e: Expense) => void }) {
  const [date, setDate] = useState(todayStr())
  const [category, setCategory] = useState('')
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState(0)
  const [note, setNote] = useState('')
  function save() {
    if (amount <= 0) return
    onSave({ id: uid(), date, category: category.trim(), label: label.trim(), amount: Number(amount), note: note.trim(), createdAt: new Date().toISOString() })
  }
  return (
    <Sheet title="New expense" onClose={onClose} onSave={save} saveLabel="Save" disabled={amount <= 0}>
      <Field label="Date" value={date} onChange={setDate} type="date" />
      <Field label="Category" value={category} onChange={setCategory} placeholder="Gas, packaging, transport…" />
      <Field label="Label" value={label} onChange={setLabel} placeholder="e.g. gas refill" />
      <NumberField label="Amount" value={amount} onChange={setAmount} suffix="₦" />
      <Field label="Note (optional)" value={note} onChange={setNote} />
    </Sheet>
  )
}

/* ── settings / backup ─────────────────────────────────────────────────── */

function SettingsSheet({
  data, onClose, onImport, onDemo, onReset,
}: {
  data: AppData
  onClose: () => void
  onImport: (d: AppData) => void
  onDemo: () => void
  onReset: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  function exportJson() {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `bakery-backup-${todayStr()}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      setMsg('Backup exported.')
    } catch {
      setMsg('Export failed. Use Copy instead.')
    }
  }
  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data))
      setMsg('Backup copied. Paste it into WhatsApp or notes.')
    } catch {
      setMsg('Copy failed.')
    }
  }
  async function shareJson() {
    const json = JSON.stringify(data, null, 2)
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean }
    try {
      const file = new File([json], `bakery-backup-${todayStr()}.json`, { type: 'application/json' })
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'My Bakery backup' })
      } else if (nav.share) {
        await nav.share({ title: 'My Bakery backup', text: json })
      } else {
        await navigator.clipboard.writeText(json)
        setMsg('Backup copied. Paste it into WhatsApp or notes.')
        return
      }
      setMsg('Backup shared.')
    } catch {
      // The share sheet was cancelled.
    }
  }
  function importFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData
        if (!Array.isArray(parsed.materials) || !Array.isArray(parsed.recipes)) throw new Error('bad')
        onImport(parsed)
      } catch {
        setMsg('Invalid file.')
      }
    }
    reader.readAsText(file)
  }
  return (
    <Sheet title="Settings & backup" onClose={onClose} onSave={onClose} saveLabel="Close">
      <div className="settings-block">
        <div className="section-title">Backup</div>
        <p className="muted">Your data stays on this phone. Use “Share backup” to send a copy to WhatsApp or Files. Do this every week.</p>
        <div className="settings-actions">
          <button className="chip" onClick={shareJson}>Share backup</button>
          <button className="chip" onClick={exportJson}>Export file</button>
          <button className="chip" onClick={copyJson}>Copy backup</button>
          <button className="chip" onClick={() => fileRef.current?.click()}>Import</button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = '' }} />
        {msg && <div className="hint">{msg}</div>}
      </div>
      <div className="settings-block">
        <div className="section-title">Example data</div>
        <p className="muted">Loads materials, purchases, a chocolate cake recipe, a customer and an order.</p>
        <button className="chip" onClick={() => { if (confirm('Replace current data with the example?')) onDemo() }}>Load example</button>
      </div>
      <div className="settings-block">
        <div className="section-title">Erase everything</div>
        <p className="muted">Deletes all materials, purchases, recipes, customers and orders.</p>
        <button className="chip danger" onClick={() => { if (confirm('Erase all data? This cannot be undone.')) onReset() }}>Erase all data</button>
      </div>
      <div className="settings-block">
        <div className="section-title">About</div>
        <p className="muted">My Bakery 1.0.0 · offline · Naira (₦)</p>
        <p className="muted">{data.materials.length} materials · {data.recipes.length} recipes · {data.customers.length} customers · {data.orders.length} orders.</p>
      </div>
    </Sheet>
  )
}

/* ── shared UI ─────────────────────────────────────────────────────────── */

function Sheet({
  title, children, onClose, onSave, saveLabel, disabled,
}: {
  title: string
  children: React.ReactNode
  onClose: () => void
  onSave: () => void
  saveLabel: string
  disabled?: boolean
}) {
  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true">
      <div className="sheet">
        <div className="sheet-head">
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
          <h2>{title}</h2>
          <button className="primary-btn small" onClick={onSave} disabled={disabled}>{saveLabel}</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', autoFocus }: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  autoFocus?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} />
    </label>
  )
}

function NumberField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-suffix">
        <input inputMode="decimal" value={value === 0 ? '' : String(value)} onChange={(e) => onChange(Number(e.target.value.replace(/[^\d.,]/g, '').replace(',', '.')) || 0)} placeholder="0" />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  )
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </label>
  )
}

function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">🎂</div>
      <p>{text}</p>
      {action && onAction && <button className="primary-btn" onClick={onAction}>{action}</button>}
    </div>
  )
}

function BottomNav({ view, setView }: { view: View; setView: (v: View) => void }) {
  const items: Array<{ id: View; label: string; icon: string }> = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'materials', label: 'Materials', icon: 'bowl' },
    { id: 'recipes', label: 'Recipes', icon: 'book' },
    { id: 'customers', label: 'Customers', icon: 'users' },
    { id: 'purchases', label: 'Purchases', icon: 'cart' },
    { id: 'expenses', label: 'Spending', icon: 'wallet' },
  ]
  return (
    <nav className="bottom-nav">
      {items.map((it) => (
        <button key={it.id} className={view === it.id ? 'nav-btn active' : 'nav-btn'} onClick={() => setView(it.id)}>
          <Icon name={it.icon} />
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    home: 'M4 11l8-7 8 7v9H4zM9 20v-6h6v6',
    bowl: 'M4 12h16a8 8 0 0 1-16 0zM7 12c0-3 2-5 5-5s5 2 5 5M12 7V4',
    book: 'M4 5h7a3 3 0 0 1 3 3v11a4 4 0 0 0-4-4H4zM20 5h-3a3 3 0 0 0-3 3v11a4 4 0 0 1 4-4h2z',
    cart: 'M3 4h2l2.4 10.4A2 2 0 0 0 9.4 16h7.8a2 2 0 0 0 2-1.6L21 7H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    wallet: 'M3 7h18v12H3zM3 7l2-3h12l2 3M16 13h3',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L5.1 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h5l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z',
    search: 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
    cake: 'M4 20h16M6 20v-7h12v7M7 13c0-2 2-3 2-5M12 13c0-3 3-4 3-7M17 13c0-2 1-3 1-4',
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name] || paths.home} />
    </svg>
  )
}
