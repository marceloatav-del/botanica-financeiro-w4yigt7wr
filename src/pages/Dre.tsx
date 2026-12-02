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
import { useLoja } from '@/components/Layout'

type Posicao = {
  saldo_contas: number
  saldo_investimentos: number
  a_pagar_7: number
  a_pagar_30: number
  a_pagar_vencidas: number
  a_receber_30: number
  nao_classificados: number
  contas_ligadas: number
}

type ResumoPagar = { total: number; duplicatas: number; vencidas: number; fornecedores: number }
type TopForn = { fornecedor: string; valor: number; duplicatas: number }
type FormaPg = { t_pag: string; nome: string; tipo: string; valor: number; dias: number }

type Grupo = { grupo: string; entradas: number; saidas: number }
type Detalhe = { grupo: string; nome: string; valor: number }

type Dre = {
  mes: string
  entradas: number
  saidas: number
  resultado: number
  transferencias: number
  comprometido: number
  sem_categoria_qtd: number
  sem_categoria_valor: number
  grupos: Grupo[]
  detalhe: Detalhe[]
}

const NOMES_GRUPO: Record<string, string> = {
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
  transferencia: 'Transferências entre contas',
}

/* abre no mes corrente; se nao houver, no ultimo mes com movimento */
function mesInicial(meses: string[]): string {
  const agora = new Date()
  const atual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`
  if (meses.includes(atual)) return atual
  return meses[0]
}

export default function Dre() {
  const { lojaId } = useLoja()
  const pLoja = lojaId === 'todas' ? null : lojaId
  const [meses, setMeses] = useState<string[]>([])
  const [mes, setMes] = useState('')
  const [posicao, setPosicao] = useState<Posicao | null>(null)
  const [pagar, setPagar] = useState<ResumoPagar | null>(null)
  const [topForn, setTopForn] = useState<TopForn[]>([])
  const [formas, setFormas] = useState<FormaPg[]>([])
  const [dre, setDre] = useState<Dre | null>(null)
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
        const [p, cp, tf, fp, d] = await Promise.all([
          rpc<Posicao>('fin_posicao', { p_loja: pLoja }),
          rpc<ResumoPagar>('fin_resumo_pagar', { p_mes: mes, p_loja: pLoja }),
          rpc<TopForn[]>('fin_top_fornecedores', {
            p_mes: mes,
            p_limite: 10,
            p_loja: pLoja,
          }),
          rpc<FormaPg[]>('fin_vendas_formas', { p_mes: mes, p_loja: pLoja }),
          rpc<Dre>('fin_dre_mes', { p_mes: mes, p_loja: pLoja }),
        ])
        setPosicao(p)
        setPagar(cp)
        setTopForn(tf ?? [])
        setFormas(fp ?? [])
        setDre(d)
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar o mês.')
      } finally {
        setCarregando(false)
      }
    })()
  }, [mes, pLoja])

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
  const saldoProjetado = Number(posicao?.saldo_contas ?? 0) - aPagar
  const maxForn = Math.max(...topForn.map((t) => Number(t.valor)), 1)

  const gruposOrdenados = useMemo(() => {
    const ordem = Object.keys(NOMES_GRUPO)
    return [...(dre?.grupos ?? [])].sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo))
  }, [dre])

  const temExtrato = Number(dre?.entradas ?? 0) > 0 || Number(dre?.saidas ?? 0) > 0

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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Indicador
          titulo="Saldo em contas"
          valor={brl(posicao?.saldo_contas)}
          nota={`${posicao?.contas_ligadas ?? 0} conta(s) ligada(s)`}
          carregando={carregando}
        />
        <Indicador
          titulo="Investimentos"
          valor={brl(posicao?.saldo_investimentos)}
          nota="aplicações no C6 (CDB)"
          carregando={carregando}
        />
        <Indicador
          titulo="Entrou no mês"
          valor={brl(dre?.entradas)}
          nota="extrato, fora transferências"
          carregando={carregando}
        />
        <Indicador
          titulo="Saiu no mês"
          valor={brl(dre?.saidas)}
          nota="extrato, fora transferências"
          carregando={carregando}
        />
        <Indicador
          titulo="Caixa total"
          valor={brl(
            Number(posicao?.saldo_contas ?? 0) + Number(posicao?.saldo_investimentos ?? 0),
          )}
          nota="contas + investimentos"
          carregando={carregando}
        />
        <Indicador
          titulo="Resultado de caixa"
          valor={brl(dre?.resultado)}
          nota="entradas menos saídas"
          destaque={Number(dre?.resultado ?? 0) < 0}
          carregando={carregando}
        />
      </div>

      {(Number(dre?.sem_categoria_valor ?? 0) > 0 || Number(dre?.transferencias ?? 0) !== 0) && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="pt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            {Number(dre?.sem_categoria_valor ?? 0) > 0 && (
              <span>
                <strong className="text-amber-800">{brl(dre?.sem_categoria_valor)}</strong> em{' '}
                {dre?.sem_categoria_qtd} saídas ainda sem categoria
              </span>
            )}
            {Number(dre?.transferencias ?? 0) !== 0 && (
              <span>
                <strong>{brl(dre?.transferencias)}</strong> em transferências entre contas (não é
                receita nem despesa)
              </span>
            )}
          </CardContent>
        </Card>
      )}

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
            Realizado vem do extrato bancário; a pagar é o que já tem vencimento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <Skeleton className="h-40 w-full" />
          ) : !temExtrato ? (
            <div className="text-sm text-slate-600 leading-relaxed">
              Nenhum lançamento de extrato neste mês. Ligue os bancos em <strong>Bancos</strong>{' '}
              para o realizado aparecer aqui.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Grupo</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Saídas</TableHead>
                  <TableHead className="text-right">A pagar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gruposOrdenados.map((g) => (
                  <TableRow key={g.grupo}>
                    <TableCell>{NOMES_GRUPO[g.grupo] ?? g.grupo}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(g.entradas) ? brl(g.entradas) : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(g.saidas) ? brl(g.saidas) : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-400">
                      {g.grupo === 'custo' && Number(dre?.comprometido)
                        ? brl(dre?.comprometido)
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 font-semibold">
                  <TableCell>Resultado de caixa</TableCell>
                  <TableCell className="text-right tabular-nums">{brl(dre?.entradas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{brl(dre?.saidas)}</TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${
                      Number(dre?.resultado ?? 0) < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {brl(dre?.resultado)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            Vendas do PDV medem o que <em>deveria</em> entrar; o extrato mostra o que de fato
            entrou. Transferência entre contas da própria empresa fica de fora, para não inflar
            receita.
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
