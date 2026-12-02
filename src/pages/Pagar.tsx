import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { brl, dataBr, nomeMes, rpc } from '@/lib/fin'
import { useLoja } from '@/components/Layout'

type ContaPagar = {
  id: number
  vencimento: string
  valor: number
  numero_dup: string
  fornecedor: string | null
  loja: string | null
  nota: string | null
  emitida: string | null
  dias: number
}

/* abre no mes corrente; se nao houver, no ultimo mes com movimento */
function mesInicial(meses: string[]): string {
  const agora = new Date()
  const atual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`
  if (meses.includes(atual)) return atual
  return meses[0]
}

export default function Pagar() {
  const { lojaId } = useLoja()
  const pLoja = lojaId === 'todas' ? null : lojaId
  const [meses, setMeses] = useState<string[]>([])
  const [mes, setMes] = useState('')
  const [vencidas, setVencidas] = useState(false)
  const [linhas, setLinhas] = useState<ContaPagar[]>([])
  const [busca, setBusca] = useState('')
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
        const lista = await rpc<ContaPagar[]>('fin_contas_pagar', {
          p_mes: mes,
          p_vencidas: vencidas,
          p_loja: pLoja,
        })
        setLinhas(lista ?? [])
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar.')
      } finally {
        setCarregando(false)
      }
    })()
  }, [mes, vencidas, pLoja])

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return linhas
    return linhas.filter(
      (l) =>
        (l.fornecedor ?? '').toLowerCase().includes(t) ||
        (l.loja ?? '').toLowerCase().includes(t) ||
        String(l.nota ?? '').includes(t),
    )
  }, [linhas, busca])

  const total = useMemo(() => filtradas.reduce((s, l) => s + Number(l.valor), 0), [filtradas])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contas a pagar</h1>
          <p className="text-sm text-slate-500">
            Vencimentos tirados do XML das notas fiscais de compra.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-[160px]">
            <Select value={mes} onValueChange={setMes} disabled={vencidas}>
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
          <div className="w-[190px]">
            <Select
              value={vencidas ? 'vencidas' : 'mes'}
              onValueChange={(v) => setVencidas(v === 'vencidas')}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mes">Vencendo no mês</SelectItem>
                <SelectItem value="vencidas">Todas as vencidas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar fornecedor, loja ou nota"
            className="w-[260px]"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Resumo titulo="Total listado" valor={brl(total)} />
        <Resumo titulo="Duplicatas" valor={String(filtradas.length)} />
        <Resumo
          titulo="Vencidas"
          valor={String(filtradas.filter((l) => Number(l.dias) < 0).length)}
          destaque={filtradas.some((l) => Number(l.dias) < 0)}
        />
      </div>

      {erro && (
        <Card>
          <CardContent className="py-4 text-sm text-red-600">{erro}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Duplicatas</CardTitle>
          <CardDescription>
            Cada linha é uma parcela da nota. O pagamento é confirmado quando o débito aparece no
            extrato.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {carregando ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>Loja</TableHead>
                    <TableHead>Nota</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtradas.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-slate-500 py-8">
                        Nada encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                  {filtradas.map((l) => {
                    const dias = Number(l.dias)
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {dataBr(l.vencimento)}
                        </TableCell>
                        <TableCell>
                          {dias < 0 ? (
                            <Badge variant="destructive">vencida {Math.abs(dias)}d</Badge>
                          ) : dias === 0 ? (
                            <Badge>vence hoje</Badge>
                          ) : (
                            <span className="text-xs text-slate-500">em {dias}d</span>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[280px] truncate">
                          {l.fornecedor ?? '—'}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">{l.loja ?? '—'}</TableCell>
                        <TableCell className="text-xs tabular-nums">{l.nota ?? '—'}</TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {brl(l.valor)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Resumo({
  titulo,
  valor,
  destaque,
}: {
  titulo: string
  valor: string
  destaque?: boolean
}) {
  return (
    <Card className={destaque ? 'border-red-200' : undefined}>
      <CardContent className="pt-5">
        <div className="text-xs uppercase tracking-wide text-slate-500">{titulo}</div>
        <div
          className={`text-2xl font-semibold tabular-nums mt-1 ${destaque ? 'text-red-600' : ''}`}
        >
          {valor}
        </div>
      </CardContent>
    </Card>
  )
}
