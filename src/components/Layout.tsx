import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { encerrar, sessaoAtual } from '@/lib/fin'
import { Button } from '@/components/ui/button'

const abas = [
  { para: '/dre', rotulo: 'DRE de caixa' },
  { para: '/pagar', rotulo: 'A pagar' },
  { para: '/bancos', rotulo: 'Bancos' },
]

export default function Layout() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')

  useEffect(() => {
    const s = sessaoAtual()
    if (!s) {
      nav('/login', { replace: true })
      return
    }
    setEmail(s.email)
  }, [nav])

  function sair() {
    encerrar()
    nav('/login', { replace: true })
  }

  const iniciais = useMemo(() => email.split('@')[0].slice(0, 2).toUpperCase() || 'BT', [email])

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="container mx-auto flex items-center gap-6 px-4 h-14">
          <span className="font-semibold tracking-tight">Botânica Financeiro</span>
          <nav className="flex items-center gap-1 flex-1 overflow-x-auto">
            {abas.map((a) => (
              <NavLink
                key={a.para}
                to={a.para}
                className={({ isActive }) =>
                  cn(
                    'px-3 py-1.5 rounded-md text-sm whitespace-nowrap transition-colors',
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
                  )
                }
              >
                {a.rotulo}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-500">{email}</span>
            <span className="h-8 w-8 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center">
              {iniciais}
            </span>
            <Button variant="ghost" size="sm" onClick={sair}>
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
