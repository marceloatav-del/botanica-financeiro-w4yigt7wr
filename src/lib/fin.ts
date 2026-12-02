/* Cliente do botânica financeiro: fala direto com o Supabase do app de compras
   (mesmo banco, schema fin). Sem dependência externa: usa fetch. */

const URL_BASE = (import.meta.env.VITE_SUPABASE_URL as string) ?? ''
const ANON = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? ''

const CHAVE_TOKEN = 'fin_token'
const CHAVE_EMAIL = 'fin_email'
const CHAVE_EXP = 'fin_exp'

export type Sessao = { token: string; email: string; exp: number }

export function sessaoAtual(): Sessao | null {
  const token = localStorage.getItem(CHAVE_TOKEN)
  const email = localStorage.getItem(CHAVE_EMAIL)
  const exp = Number(localStorage.getItem(CHAVE_EXP) ?? 0)
  if (!token || !email) return null
  if (exp && exp * 1000 < Date.now()) {
    encerrar()
    return null
  }
  return { token, email, exp }
}

export function encerrar() {
  localStorage.removeItem(CHAVE_TOKEN)
  localStorage.removeItem(CHAVE_EMAIL)
  localStorage.removeItem(CHAVE_EXP)
}

export async function entrar(email: string, senha: string): Promise<Sessao> {
  const r = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password: senha }),
  })
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) {
    const msg =
      corpo?.error_description || corpo?.msg || corpo?.message || 'Não foi possível entrar.'
    throw new Error(/invalid/i.test(msg) ? 'E-mail ou senha incorretos.' : msg)
  }
  const s: Sessao = {
    token: corpo.access_token,
    email: corpo.user?.email ?? email,
    exp: corpo.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
  }
  localStorage.setItem(CHAVE_TOKEN, s.token)
  localStorage.setItem(CHAVE_EMAIL, s.email)
  localStorage.setItem(CHAVE_EXP, String(s.exp))
  return s
}

export async function rpc<T = unknown>(
  funcao: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const s = sessaoAtual()
  if (!s) throw new Error('Sessão expirada. Entre novamente.')
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/${funcao}`, {
    method: 'POST',
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${s.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  })
  if (r.status === 401 || r.status === 403) {
    throw new Error('Sem permissão para ver estes dados.')
  }
  const corpo = await r.json().catch(() => null)
  if (!r.ok) {
    throw new Error((corpo && (corpo.message || corpo.hint)) || 'Falha ao consultar o banco.')
  }
  return corpo as T
}

export const brl = (v: number | string | null | undefined) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v ?? 0))

export const dataBr = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export const nomeMes = (chave: string) => {
  const [a, m] = chave.split('-')
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${nomes[Number(m) - 1]}/${a.slice(2)}`
}
