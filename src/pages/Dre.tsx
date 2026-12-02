import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { brl, nomeMes, rpc } from '@/lib/fin'

type Posicao = {
  data: string
  saldo_contas: number
  a_pagar_7: number
  a_pagar_30: number
  a_pagar_vencidas: number
  a_receber_7: number
  a_receber_30: number
  nao_classificados: number
}

type ResumoPagar = {
  total: number
  duplicatas: number
  vencidas: number
  fornecedores: number
}

type TopForn = { fornecedor: string; valor: number; duplicatas: number }

type FormaPg = { t_pag: string; nome: string; tipo: string; valor: number; dias: number }

/* abre no mes corrente; se nao houver, no ultimo mes fechado com movimento */
export function mesInicial(meses: string[]): string {
  const agora = new Date()
  const atual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`
  if (meses.includes(atual)) return atual
  return meses[0]
}

const GRUPOS: Record<string, string> = {
  receita_operacional: 'Receitas',
  deducao: 'Deduções',
  custo: 'Custo dos produtos vendidos',
  despesa_pessoal: 'Despesas com pessoal',
  despesa_administrativa: 'Despesas administrativas',
  despesa_comercial: 'Despesas comerciais',
  despesa_financeira: 'Despesas financeiras',
  investimento: 'Investimentos',
  socio: 'Sócios',
  nao_operacional: 'Impostos e outras operações',
}

export default function Dre() {
  const [meses, setMeses] = useState<string[]>([])
  const [mes, setMes] = useState<string>('')
  const [posicao, setPosicao] = useState<Posicao | null>(null)
  const [pagar, setPagar] = useState<ResumoPagar | null>(null)
  const [topForn, setTopForn] = useState<TopForn[]>([])
  const [formas, setFormas] = useState<FormaPg[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        const lista = await rpc<string[]>('fin_meses')
        setMeses(lista ?? [])
        if (lista?.length) setMes(mesInicial(lista))
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar.')
        setCarregando(false)
      }
    })()
  }, [])

  useEffect(() => {
    if (!mes) return
    ;(async () => {
      setCarregando(true)
      setErro('')
      try {
        const [p, cp, tf, fp] = await Promise.all([
          rpc<Posicao>('fin_posicao', {}),
          rpc<ResumoPagar>('fin_resumo_pagar', { p_mes: mes }),
          rpc<TopForn[]>('fin_top_fornecedores', { p_mes: mes, p_limite: 10 }),
          rpc<FormaPg[]>('fin_vendas_formas', { p_mes: mes }),
        ])
        setPosicao(p)
        setPagar(cp)
        setTopForn(tf ?? [])
        setFormas(fp ?? [])
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar o mês.')
      } finally {
        setCarregando(false)
      }
    })()
  }, [mes])

  const dinheiro = useMemo(
    () => formas.filter((f) => f.tipo === 'dinheiro').reduce((s, f) => s + Number(f.valor), 0),
    [formas],
  )
  const cartao = useMemo(
    () => formas.filter((f) => f.tipo === 'cartao').reduce((s, f) => s + Number(f.valor), 0),
    [formas],
  )
  const totalVendas = useMemo(() => formas.reduce((s, f) => s + Number(f.valor), 0), [formas])

  const aPagar = Number(pagar?.total ?? 0)
  const saldoProjetado = Number(posicao?.saldo_contas ?? 0) + aPagar * -1
  const maxForn = Math.max(...topForn.map((t) => Number(t.valor)), 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">DRE de caixa</h1>
          <p className="text-sm text-slate-500">
            Regime de caixa: entra quando o dinheiro entra, sai quando o dinheiro sai.
          </p>
        </div>
        <div className="w-[180px]">
          <Select value={mes} onValueChange={setMes}>
            <SelectTrigger>
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {meses.map((m) => (
                <SelectItem key={m} value={m}>
                  {nomeMes(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {erro && (
        <Card>
          <CardContent className="py-4 text-sm text-red-600">{erro}</CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          titulo="Saldo em contas"
          valor={brl(posicao?.saldo_contas)}
          nota={posicao?.saldo_contas ? 'extrato importado' : 'conecte os bancos'}
          carregando={carregando}
        />
        <Indicador
          titulo="A pagar no mês"
          valor={brl(aPagar)}
          nota={`${pagar?.duplicatas ?? 0} duplicatas · ${pagar?.fornecedores ?? 0} fornecedores`}
          carregando={carregando}
        />
        <Indicador
          titulo="Vencidas"
          valor={brl(pagar?.vencidas)}
          nota={Number(pagar?.vencidas ?? 0) > 0 ? 'precisa de atenção' : 'nada atrasado'}
          destaque={Number(pagar?.vencidas ?? 0) > 0}
          carregando={carregando}
        />
        <Indicador
          titulo="Saldo projetado"
          valor={brl(saldoProjetado)}
          nota="saldo em contas menos o a pagar"
          carregando={carregando}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Entradas do mês por forma de pagamento</CardTitle>
            <CardDescription>
              Vendas registradas no PDV — o que deveria entrar no caixa.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {carregando ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="space-y-3">
                {formas.length === 0 && (
                  <p className="text-sm text-slate-500">Sem vendas registradas neste mês.</p>
                )}
                {formas.map((f) => {
                  const pct = totalVendas ? (Number(f.valor) / totalVendas) * 100 : 0
                  return (
                    <div key={f.t_pag}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="flex items-center gap-2">
                          {f.nome}
                          {f.tipo === 'dinheiro' && <Badge variant="outline">caixa</Badge>}
                        </span>
                        <span className="tabular-nums font-medium">{brl(f.valor)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-slate-900"
                          style={{ width: `${Math.max(pct, 1)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                {formas.length > 0 && (
                  <div className="grid grid-cols-3 gap-3 pt-3 border-t text-sm">
                    <div>
                      <div className="text-slate-500 text-xs">Total</div>
                      <div className="font-semibold tabular-nums">{brl(totalVendas)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 text-xs">Dinheiro</div>
                      <div className="font-semibold tabular-nums">{brl(dinheiro)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 text-xs">Cartão / vale</div>
                      <div className="font-semibold tabular-nums">{brl(cartao)}</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Maiores a pagar</CardTitle>
            <CardDescription>Por fornecedor, vencimento no mês.</CardDescription>
          </CardHeader>
          <CardContent>
            {carregando ? (
              <Skeleton className="h-40 w-full" />
            ) : topForn.length === 0 ? (
              <p className="text-sm text-slate-500">Nada a pagar neste mês.</p>
            ) : (
              <div className="space-y-2.5">
                {topForn.map((t) => (
                  <div key={t.fornecedor}>
                    <div className="flex items-center justify-between text-sm gap-2">
                      <span className="truncate">{t.fornecedor ?? 'Sem fornecedor'}</span>
                      <span className="tabular-nums shrink-0">{brl(t.valor)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1">
                      <div
                        className="h-full bg-slate-400"
                        style={{ width: `${(Number(t.valor) / maxForn) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Estrutura do DRE de caixa</CardTitle>
          <CardDescription>
            Realizado vem do extrato bancário; comprometido é o que já tem data para sair.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grupo</TableHead>
                <TableHead className="text-right">Realizado</TableHead>
                <TableHead className="text-right">Comprometido</TableHead>
                <TableHead className="text-right">A receber</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(GRUPOS).map(([chave, nome]) => {
                const realizado = chave === 'receita_operacional' ? totalVendas : 0
                const comprometido = chave === 'custo' ? aPagar : 0
                return (
                  <TableRow key={chave}>
                    <TableCell>{nome}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {realizado ? brl(realizado) : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {comprometido ? brl(comprometido) : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-400">—</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            A coluna Realizado fica completa quando o extrato dos bancos entrar. Hoje ela mostra as
            vendas do PDV; o que já saiu aparece em <strong>Bancos</strong>.
            {posicao?.nao_classificados ? (
              <> Há {posicao.nao_classificados} lançamentos sem categoria para classificar.</>
            ) : null}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Indicador({
  titulo,
  valor,
  nota,
  destaque,
  carregando,
}: {
  titulo: string
  valor: string
  nota?: string
  destaque?: boolean
  carregando?: boolean
}) {
  return (
    <Card className={destaque ? 'border-red-200' : undefined}>
      <CardContent className="pt-5">
        <div className="text-xs uppercase tracking-wide text-slate-500">{titulo}</div>
        {carregando ? (
          <Skeleton className="h-8 w-32 mt-2" />
        ) : (
          <div
            className={`text-2xl font-semibold tabular-nums mt-1 ${destaque ? 'text-red-600' : ''}`}
          >
            {valor}
          </div>
        )}
        {nota && <div className="text-xs text-slate-500 mt-1">{nota}</div>}
      </CardContent>
    </Card>
  )
}
