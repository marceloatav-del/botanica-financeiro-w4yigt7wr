import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { brl, dataBr, rpc } from '@/lib/fin'
import { useLoja } from '@/components/Layout'

type Instituicao = {
  codigo: string
  nome: string
  tipo: string
  natureza: string
  contas: number
  conectado: boolean
}

type Conta = {
  apelido: string
  loja: string | null
  lancamentos: number
  ultimo: string | null
}

type Sincronizacao = {
  fonte: string
  status: string
  fim: string | null
  registros: number
  mensagem: string | null
}

type Painel = {
  instituicoes: Instituicao[]
  contas: Conta[]
  sincronizacoes: Sincronizacao[]
}

const ROTULO_STATUS: Record<string, string> = {
  ok: 'conectado',
  rodando: 'sincronizando',
  erro: 'atenção',
}

export default function Bancos() {
  const { lojaId } = useLoja()
  const pLoja = lojaId === 'todas' ? null : lojaId
  const [painel, setPainel] = useState<Painel | null>(null)
  const [posicao, setPosicao] = useState<{
    saldo_contas: number
    nao_classificados: number
  } | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        const [p, pos] = await Promise.all([
          rpc<Painel>('fin_painel'),
          rpc<{ saldo_contas: number; nao_classificados: number }>('fin_posicao', {
            p_loja: pLoja,
          }),
        ])
        setPainel(p)
        setPosicao(pos)
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar.')
      } finally {
        setCarregando(false)
      }
    })()
  }, [pLoja])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Bancos e adquirentes</h1>
        <p className="text-sm text-slate-500">
          Cada conta alimenta o fluxo de caixa. Só leitura: o app nunca movimenta dinheiro.
        </p>
      </div>

      {erro && (
        <Card>
          <CardContent className="py-4 text-sm text-red-600">{erro}</CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase tracking-wide text-slate-500">Saldo somado</div>
            {carregando ? (
              <Skeleton className="h-8 w-40 mt-2" />
            ) : (
              <div className="text-2xl font-semibold tabular-nums mt-1">
                {brl(posicao?.saldo_contas)}
              </div>
            )}
            <div className="text-xs text-slate-500 mt-1">
              {painel?.contas?.length ?? 0} contas cadastradas
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase tracking-wide text-slate-500">A classificar</div>
            {carregando ? (
              <Skeleton className="h-8 w-24 mt-2" />
            ) : (
              <div className="text-2xl font-semibold tabular-nums mt-1">
                {posicao?.nao_classificados ?? 0}
              </div>
            )}
            <div className="text-xs text-slate-500 mt-1">lançamentos sem categoria no DRE</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fontes</CardTitle>
          <CardDescription>Bancos e maquininhas que alimentam o caixa.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {carregando && <Skeleton className="h-32 w-full" />}
          {!carregando &&
            (painel?.instituicoes ?? []).map((i) => {
              const ok = i.conectado
              return (
                <div
                  key={i.codigo}
                  className="flex items-center justify-between rounded-lg border px-3 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ background: ok ? '#16a34a' : '#cbd5e1' }}
                    />
                    <div>
                      <div className="text-sm font-medium">{i.nome}</div>
                      <div className="text-xs text-slate-500">
                        {i.tipo === 'caixa'
                          ? 'dinheiro em espécie'
                          : i.tipo === 'adquirente'
                            ? 'maquininha de cartão'
                            : 'conta bancária'}
                        {i.contas > 0 ? ` · ${i.contas} conta(s)` : ''}
                      </div>
                    </div>
                  </div>
                  <Badge variant={ok ? 'default' : 'outline'}>
                    {ok ? 'conectado' : 'aguardando credenciais'}
                  </Badge>
                </div>
              )
            })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contas</CardTitle>
          <CardDescription>Uma conta por loja quando o banco tiver.</CardDescription>
        </CardHeader>
        <CardContent>
          {(painel?.contas ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhuma conta cadastrada ainda. A primeira entra com a integração do Inter.
            </p>
          ) : (
            <div className="space-y-2">
              {(painel?.contas ?? []).map((c) => (
                <div
                  key={c.apelido}
                  className="flex items-center justify-between text-sm border-b last:border-0 pb-2"
                >
                  <span>
                    {c.apelido}
                    {c.loja ? ` · ${c.loja}` : ''}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {c.lancamentos} lançamentos · último {dataBr(c.ultimo)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimas sincronizações</CardTitle>
          <CardDescription>
            Registro de cada leitura, para você saber se o dado está fresco.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(painel?.sincronizacoes ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">Nenhuma sincronização registrada.</p>
          ) : (
            <div className="space-y-2">
              {(painel?.sincronizacoes ?? []).map((s) => (
                <div key={s.fonte} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{s.fonte}</span>
                  <span className="text-xs text-slate-500">
                    {ROTULO_STATUS[s.status] ?? s.status} · {s.registros} registros · {s.fim ?? '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
