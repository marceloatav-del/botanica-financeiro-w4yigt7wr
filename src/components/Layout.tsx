/* Layout do Botânica Financeiro.
   Mesma linguagem visual do Botânica Compras (pedido do dono, 02/12/2026):
   menu lateral fixo com marca, cartão do usuário e botão Sair no topo do menu,
   grupos com subtítulo, item ativo em verde escuro; no celular o menu abre
   numa gaveta (Sheet). O filtro de loja fica no cabeçalho, visível em toda tela. */
import * as React from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  Wallet,
  ReceiptText,
  Landmark,
  LogOut,
  Menu,
  Loader2,
  UserCheck,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { brl, encerrar, rpc, sessaoAtual } from '@/lib/fin'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export type Loja = { id: string; nome: string }

/* O filtro de loja é UM estado global: o que a pessoa escolhe aqui vale para
   todas as telas. "Todas as lojas" = consolidado da rede. */
const LojaCtx = React.createContext<{
  lojaId: string
  setLojaId: (v: string) => void
}>({ lojaId: 'todas', setLojaId: () => {} })

export function useLoja() {
  return React.useContext(LojaCtx)
}

const abas = [
  { para: '/dre', rotulo: 'DRE de caixa', icon: Wallet },
  { para: '/pagar', rotulo: 'A pagar', icon: ReceiptText },
  { para: '/bancos', rotulo: 'Bancos', icon: Landmark },
]

export default function Layout() {
  const nav = useNavigate()
  const location = useLocation()
  const [email, setEmail] = React.useState('')
  const [lojas, setLojas] = React.useState<Loja[]>([])
  const [lojaId, setLojaId] = React.useState('todas')
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [saindo, setSaindo] = React.useState(false)

  React.useEffect(() => {
    const s = sessaoAtual()
    if (!s) {
      nav('/login', { replace: true })
      return
    }
    setEmail(s.email)
    ;(async () => {
      try {
        const lista = await rpc<Loja[]>('fin_lojas')
        setLojas(lista ?? [])
      } catch {
        setLojas([])
      }
    })()
  }, [nav])

  React.useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  function sair() {
    setSaindo(true)
    encerrar()
    nav('/login', { replace: true })
  }

  const iniciais = React.useMemo(
    () => email.split('@')[0].slice(0, 2).toUpperCase() || 'BT',
    [email],
  )

  const nomeLoja =
    lojaId === 'todas'
      ? 'Todas as lojas'
      : (lojas.find((l) => l.id === lojaId)?.nome ?? 'Todas as lojas')

  const menu = (
    <div className="flex h-full flex-col bg-white text-slate-800 border-r border-slate-200">
      {/* Marca — igual ao Compras */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <NavLink to="/dre" className="flex items-center gap-3 transition-opacity hover:opacity-90">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#194631] to-[#245b43] text-white font-bold text-lg shadow-sm shadow-emerald-950/20">
            B
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-slate-900 leading-tight">
              Botânica <span className="text-[#245b43]">Financeiro</span>
            </span>
            <span className="text-[11px] font-medium text-slate-500">Fluxo de caixa</span>
          </div>
        </NavLink>
      </div>

      {/* Cartão do usuário com Sair no topo, visível sem rolar */}
      <div className="px-3 pt-3 pb-2 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-slate-200/80">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#245b43]">
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {email.split('@')[0] || 'Usuário'}
                </span>
                <Badge
                  variant="outline"
                  className="text-[9px] px-1.5 py-0 font-bold shrink-0 uppercase tracking-wide bg-purple-100 text-purple-900 border-purple-200"
                >
                  Master
                </Badge>
              </div>
              <p className="text-[10px] text-slate-400 truncate">{email}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={sair}
            disabled={saindo}
            title="Sair do sistema"
            className="h-8 w-8 p-0 text-slate-500 hover:text-red-700 hover:bg-red-50 shrink-0"
          >
            {saindo ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span className="sr-only">Sair</span>
          </Button>
        </div>
      </div>

      {/* Navegação */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        <div>
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Caixa
          </div>
          <nav className="space-y-1">
            {abas.map((a) => {
              const Icon = a.icon
              const ativo = location.pathname === a.para
              return (
                <NavLink
                  key={a.para}
                  to={a.para}
                  className={cn(
                    'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
                    ativo
                      ? 'bg-[#245b43] text-white shadow-sm font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      ativo ? 'text-white' : 'text-slate-500 group-hover:text-slate-900',
                    )}
                  />
                  <span className="truncate">{a.rotulo}</span>
                  {ativo && <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-white/80" />}
                </NavLink>
              )
            })}
          </nav>
        </div>

        {/* Resumo da loja escolhida, para não perder de vista o recorte */}
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Recorte em uso
          </div>
          <div className="mt-1 text-xs font-bold text-emerald-900 truncate">{nomeLoja}</div>
          {lojaId !== 'todas' && (
            <button
              type="button"
              onClick={() => setLojaId('todas')}
              className="mt-1.5 text-[11px] font-semibold text-[#194631] underline decoration-emerald-400 underline-offset-2 hover:text-black"
            >
              voltar para todas
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <LojaCtx.Provider value={{ lojaId, setLojaId }}>
      <div className="min-h-screen bg-slate-50">
        <div className="flex">
          {/* Menu fixo no desktop */}
          <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0">{menu}</aside>

          <div className="flex-1 md:pl-64">
            {/* Cabeçalho */}
            <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden text-slate-600 hover:text-slate-900"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Abrir menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-slate-800 hidden sm:inline">
                    Botânica Financeiro
                  </span>
                  <span className="hidden sm:inline-block text-slate-300">|</span>
                  <span className="text-xs text-slate-500 truncate">{nomeLoja}</span>
                </div>
              </div>

              {/* FILTRO DE LOJA — vale para todas as telas */}
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Loja
                </span>
                <div className="w-[190px] sm:w-[230px]">
                  <Select value={lojaId} onValueChange={setLojaId}>
                    <SelectTrigger className="h-9 text-sm border-slate-200">
                      <SelectValue placeholder="Todas as lojas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas as lojas</SelectItem>
                      {lojas.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <span className="hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white text-[11px] font-semibold">
                  {iniciais}
                </span>
              </div>
            </header>

            <main className="p-4 sm:p-6 lg:p-8">
              <Outlet />
            </main>
          </div>
        </div>

        {/* Gaveta no celular */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="p-0 w-[280px]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            {menu}
          </SheetContent>
        </Sheet>
      </div>
    </LojaCtx.Provider>
  )
}

export { brl }
