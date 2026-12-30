// Validação no cliente (item 5 — ganhos seguros, 29/12/2026).
//
// Defesa em profundidade: a UI valida antes de salvar e a camada de serviço
// valida de novo antes de qualquer escrita. Isto NÃO substitui constraints
// CHECK / RLS / limites do bucket no Supabase — quem chamar a API direto com
// a anon key continua fora do alcance do cliente (ver relatório do item 5).
//
// Valores fora da faixa são REJEITADOS com mensagem, nunca "clampados" em
// silêncio: truncar um dado de saúde (ex.: 6500 g digitado no campo de kg)
// gravaria um número errado sem a pessoa perceber.

export interface FaixaNumerica {
  rotulo: string
  unidade: string
  min: number
  max: number
  inteiro?: boolean
}

// Faixas generosas de propósito: só barram erro de digitação grosseiro,
// zero/negativo e valores absurdos — nunca um registro legítimo de bebê.
export const FAIXAS = {
  volumeMl: { rotulo: 'Volume', unidade: 'ml', min: 1, max: 1000, inteiro: true },
  duracaoMin: { rotulo: 'Duração', unidade: 'min', min: 1, max: 480, inteiro: true },
  pesoKg: { rotulo: 'Peso', unidade: 'kg', min: 0.3, max: 30 },
  alturaCm: { rotulo: 'Altura', unidade: 'cm', min: 25, max: 120 },
  perimetroCefalicoCm: { rotulo: 'Perímetro cefálico', unidade: 'cm', min: 20, max: 70 },
} satisfies Record<string, FaixaNumerica>

export type ResultadoNumero =
  | { ok: true; valor: number | null }
  | { ok: false; erro: string }

function formatarLimite(n: number): string {
  return String(n).replace('.', ',')
}

function erroFaixa(faixa: FaixaNumerica): string {
  return `${faixa.rotulo} deve ficar entre ${formatarLimite(faixa.min)} e ${formatarLimite(faixa.max)} ${faixa.unidade}. Confira o valor digitado.`
}

/**
 * Converte texto de input ("6,5" ou "6.5") em número validado.
 * Vazio => null (campo opcional, como antes). Qualquer outra coisa fora da
 * faixa — zero, negativo, NaN, infinito, texto — é erro, não null silencioso.
 */
export function validarNumeroTexto(
  texto: string | null | undefined,
  faixa: FaixaNumerica
): ResultadoNumero {
  const limpo = (texto ?? '').trim()
  if (!limpo) return { ok: true, valor: null }
  // Só dígitos com um separador decimal: barra "1e9", "0x10", "12abc", "-5".
  if (!/^\d+([.,]\d+)?$/.test(limpo)) return { ok: false, erro: erroFaixa(faixa) }
  const numero = Number(limpo.replace(',', '.'))
  return validarNumero(numero, faixa)
}

/** Valida um número já convertido (camada de serviço). null/undefined => null. */
export function validarNumero(
  numero: number | null | undefined,
  faixa: FaixaNumerica
): ResultadoNumero {
  if (numero == null) return { ok: true, valor: null }
  if (typeof numero !== 'number' || !Number.isFinite(numero)) {
    return { ok: false, erro: erroFaixa(faixa) }
  }
  const valor = faixa.inteiro ? Math.round(numero) : numero
  if (valor < faixa.min || valor > faixa.max) return { ok: false, erro: erroFaixa(faixa) }
  return { ok: true, valor }
}

/** Lança Error com a mensagem pt-BR se o número estiver fora da faixa. */
export function garantirNumeroValido(
  numero: number | null | undefined,
  faixa: FaixaNumerica
): number | null {
  const r = validarNumero(numero, faixa)
  if (!r.ok) throw new Error(r.erro)
  return r.valor
}

// ---------------------------------------------------------------------------
// arquivo_url: só https no host do próprio projeto Supabase pode virar
// href / src de <img> / <iframe> / fetch / compartilhamento. Uma linha
// plantada no banco com javascript:, data: ou host de terceiros não abre.
// ---------------------------------------------------------------------------

function hostSupabaseEsperado(): string | null {
  try {
    const url = import.meta.env?.VITE_SUPABASE_URL as string | undefined
    return url ? new URL(url).host : null
  } catch {
    return null
  }
}

export function urlDocumentoSegura(
  url: string | null | undefined,
  hostEsperado: string | null = hostSupabaseEsperado()
): string | null {
  if (!url || !hostEsperado) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return null
    if (parsed.host !== hostEsperado) return null
    if (parsed.username || parsed.password) return null
    return parsed.toString()
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Upload: allowlist fechada PDF/JPEG/PNG/WEBP/HEIC (sem SVG, sem HTML),
// tamanho até 20 MB (limite que a UI já anunciava) e assinatura do arquivo
// conferida no serviço — extensão e MIME declarados não bastam.
// ---------------------------------------------------------------------------

export const TAMANHO_MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const ACCEPT_UPLOAD =
  'application/pdf,image/jpeg,image/png,image/webp,image/heic,.pdf,.jpg,.jpeg,.png,.webp,.heic'
export const ACCEPT_UPLOAD_IMAGEM =
  'image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic'

const TIPOS_PERMITIDOS: Record<string, { mime: string; extensao: string }> = {
  pdf: { mime: 'application/pdf', extensao: 'pdf' },
  jpg: { mime: 'image/jpeg', extensao: 'jpg' },
  jpeg: { mime: 'image/jpeg', extensao: 'jpg' },
  png: { mime: 'image/png', extensao: 'png' },
  webp: { mime: 'image/webp', extensao: 'webp' },
  heic: { mime: 'image/heic', extensao: 'heic' },
}

const MIMES_PERMITIDOS = new Set(Object.values(TIPOS_PERMITIDOS).map((t) => t.mime))

export type ResultadoArquivo =
  | { ok: true; mimeCanonico: string; extensaoCanonica: string }
  | { ok: false; erro: string }

const ERRO_TIPO_ARQUIVO =
  'Tipo de arquivo não permitido. Envie PDF, JPG, PNG, WEBP ou HEIC.'

export function validarArquivoUpload(arquivo: {
  name: string
  type: string
  size: number
}): ResultadoArquivo {
  if (!arquivo || !(arquivo.size > 0)) {
    return { ok: false, erro: 'O arquivo selecionado está vazio.' }
  }
  if (arquivo.size > TAMANHO_MAX_UPLOAD_BYTES) {
    return { ok: false, erro: 'O arquivo é maior que o limite de 20MB.' }
  }

  const extensao = (arquivo.name.split('.').pop() || '').toLowerCase()
  const porExtensao = TIPOS_PERMITIDOS[extensao]
  if (!porExtensao) return { ok: false, erro: ERRO_TIPO_ARQUIVO }

  // MIME declarado, quando existe, precisa ser o da extensão (image/jpg é
  // alias antigo de JPEG). SVG/HTML disfarçado de .jpg cai aqui; câmera que
  // entrega type vazio/octet-stream passa e é conferida pela assinatura.
  const mimeDeclarado = (arquivo.type || '').toLowerCase().split(';')[0].trim()
  const mimeNormalizado = mimeDeclarado === 'image/jpg' ? 'image/jpeg' : mimeDeclarado
  if (
    mimeNormalizado &&
    mimeNormalizado !== 'application/octet-stream' &&
    (!MIMES_PERMITIDOS.has(mimeNormalizado) || mimeNormalizado !== porExtensao.mime)
  ) {
    return { ok: false, erro: ERRO_TIPO_ARQUIVO }
  }

  return { ok: true, mimeCanonico: porExtensao.mime, extensaoCanonica: porExtensao.extensao }
}

/**
 * Confere os primeiros bytes do arquivo contra o tipo canônico, para um
 * SVG/HTML renomeado para .jpg/.pdf não subir como imagem/documento.
 */
export async function validarAssinaturaArquivo(
  arquivo: Blob,
  mimeCanonico: string
): Promise<boolean> {
  const cabeca = new Uint8Array(await arquivo.slice(0, 1024).arrayBuffer())
  const ascii = (inicio: number, fim: number) =>
    String.fromCharCode(...cabeca.slice(inicio, fim))

  switch (mimeCanonico) {
    case 'application/pdf':
      // A especificação tolera lixo antes do %PDF (dentro dos 1ºs 1024 bytes).
      return ascii(0, cabeca.length).includes('%PDF-')
    case 'image/jpeg':
      return cabeca[0] === 0xff && cabeca[1] === 0xd8 && cabeca[2] === 0xff
    case 'image/png':
      return (
        cabeca[0] === 0x89 && ascii(1, 4) === 'PNG' &&
        cabeca[4] === 0x0d && cabeca[5] === 0x0a && cabeca[6] === 0x1a && cabeca[7] === 0x0a
      )
    case 'image/webp':
      return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'
    case 'image/heic': {
      if (ascii(4, 8) !== 'ftyp') return false
      const marca = ascii(8, 12)
      return ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].includes(marca)
    }
    default:
      return false
  }
}
