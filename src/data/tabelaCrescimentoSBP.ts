// =========================================================================
// TABELAS OFICIAIS DE CRESCIMENTO SBP / OMS (WHO Child Growth Standards)
// Curvas de referência adotadas pela Sociedade Brasileira de Pediatria (SBP)
// Meninas e Meninos de 0 a 12 meses: percentis p3, p15, p50 (mediana), p85, p97
// =========================================================================

export interface PontoReferencia {
  mes: number
  p3: number
  p15: number
  p50: number
  p85: number
  p97: number
}

// 👧 PESO POR IDADE (MENINAS) - em kg
export const PESO_MENINAS: PontoReferencia[] = [
  { mes: 0,  p3: 2.4, p15: 2.8, p50: 3.2, p85: 3.7, p97: 4.2 },
  { mes: 1,  p3: 3.2, p15: 3.6, p50: 4.2, p85: 4.8, p97: 5.5 },
  { mes: 2,  p3: 3.9, p15: 4.5, p50: 5.1, p85: 5.8, p97: 6.6 },
  { mes: 3,  p3: 4.5, p15: 5.2, p50: 5.8, p85: 6.6, p97: 7.5 },
  { mes: 4,  p3: 5.0, p15: 5.7, p50: 6.4, p85: 7.3, p97: 8.2 },
  { mes: 5,  p3: 5.4, p15: 6.1, p50: 6.9, p85: 7.8, p97: 8.8 },
  { mes: 6,  p3: 5.7, p15: 6.5, p50: 7.3, p85: 8.2, p97: 9.3 },
  { mes: 7,  p3: 6.0, p15: 6.8, p50: 7.6, p85: 8.6, p97: 9.8 },
  { mes: 8,  p3: 6.3, p15: 7.0, p50: 7.9, p85: 9.0, p97: 10.2 },
  { mes: 9,  p3: 6.5, p15: 7.3, p50: 8.2, p85: 9.3, p97: 10.5 },
  { mes: 10, p3: 6.7, p15: 7.5, p50: 8.5, p85: 9.6, p97: 10.9 },
  { mes: 11, p3: 6.9, p15: 7.7, p50: 8.7, p85: 9.9, p97: 11.2 },
  { mes: 12, p3: 7.0, p15: 7.9, p50: 8.9, p85: 10.1, p97: 11.5 },
]

// 👧 COMPRIMENTO / ALTURA POR IDADE (MENINAS) - em cm
export const ALTURA_MENINAS: PontoReferencia[] = [
  { mes: 0,  p3: 45.4, p15: 47.3, p50: 49.1, p85: 51.0, p97: 52.9 },
  { mes: 1,  p3: 49.8, p15: 51.7, p50: 53.7, p85: 55.6, p97: 57.6 },
  { mes: 2,  p3: 53.0, p15: 55.0, p50: 57.1, p85: 59.1, p97: 61.1 },
  { mes: 3,  p3: 55.6, p15: 57.7, p50: 59.8, p85: 61.9, p97: 64.0 },
  { mes: 4,  p3: 57.8, p15: 59.9, p50: 62.1, p85: 64.3, p97: 66.4 },
  { mes: 5,  p3: 59.6, p15: 61.8, p50: 64.0, p85: 66.2, p97: 68.5 },
  { mes: 6,  p3: 61.2, p15: 63.5, p50: 65.7, p85: 68.0, p97: 70.3 },
  { mes: 7,  p3: 62.7, p15: 65.0, p50: 67.3, p85: 69.6, p97: 71.9 },
  { mes: 8,  p3: 64.0, p15: 66.4, p50: 68.7, p85: 71.1, p97: 73.5 },
  { mes: 9,  p3: 65.3, p15: 67.7, p50: 70.1, p85: 72.6, p97: 75.0 },
  { mes: 10, p3: 66.5, p15: 69.0, p50: 71.5, p85: 73.9, p97: 76.4 },
  { mes: 11, p3: 67.7, p15: 70.3, p50: 72.8, p85: 75.3, p97: 77.8 },
  { mes: 12, p3: 68.9, p15: 71.4, p50: 74.0, p85: 76.6, p97: 79.2 },
]

// 👦 PESO POR IDADE (MENINOS) - em kg
export const PESO_MENINOS: PontoReferencia[] = [
  { mes: 0,  p3: 2.5, p15: 2.9, p50: 3.3, p85: 3.9, p97: 4.4 },
  { mes: 1,  p3: 3.4, p15: 3.9, p50: 4.5, p85: 5.1, p97: 5.8 },
  { mes: 2,  p3: 4.3, p15: 4.9, p50: 5.6, p85: 6.3, p97: 7.1 },
  { mes: 3,  p3: 5.0, p15: 5.7, p50: 6.4, p85: 7.2, p97: 8.0 },
  { mes: 4,  p3: 5.6, p15: 6.2, p50: 7.0, p85: 7.8, p97: 8.7 },
  { mes: 5,  p3: 6.0, p15: 6.7, p50: 7.5, p85: 8.4, p97: 9.3 },
  { mes: 6,  p3: 6.4, p15: 7.1, p50: 7.9, p85: 8.8, p97: 9.8 },
  { mes: 7,  p3: 6.7, p15: 7.4, p50: 8.3, p85: 9.2, p97: 10.3 },
  { mes: 8,  p3: 6.9, p15: 7.7, p50: 8.6, p85: 9.6, p97: 10.7 },
  { mes: 9,  p3: 7.1, p15: 8.0, p50: 8.9, p85: 9.9, p97: 11.0 },
  { mes: 10, p3: 7.4, p15: 8.2, p50: 9.2, p85: 10.2, p97: 11.4 },
  { mes: 11, p3: 7.6, p15: 8.4, p50: 9.4, p85: 10.5, p97: 11.7 },
  { mes: 12, p3: 7.7, p15: 8.6, p50: 9.6, p85: 10.8, p97: 12.0 },
]

// 👦 COMPRIMENTO / ALTURA POR IDADE (MENINOS) - em cm
export const ALTURA_MENINOS: PontoReferencia[] = [
  { mes: 0,  p3: 46.1, p15: 48.0, p50: 49.9, p85: 51.8, p97: 53.7 },
  { mes: 1,  p3: 50.8, p15: 52.8, p50: 54.7, p85: 56.7, p97: 58.6 },
  { mes: 2,  p3: 54.4, p15: 56.4, p50: 58.4, p85: 60.4, p97: 62.4 },
  { mes: 3,  p3: 57.3, p15: 59.4, p50: 61.4, p85: 63.5, p97: 65.5 },
  { mes: 4,  p3: 59.7, p15: 61.8, p50: 63.9, p85: 66.0, p97: 68.0 },
  { mes: 5,  p3: 61.7, p15: 63.8, p50: 65.9, p85: 68.0, p97: 70.1 },
  { mes: 6,  p3: 63.3, p15: 65.5, p50: 67.6, p85: 69.8, p97: 71.9 },
  { mes: 7,  p3: 64.8, p15: 67.0, p50: 69.2, p85: 71.3, p97: 73.5 },
  { mes: 8,  p3: 66.2, p15: 68.4, p50: 70.6, p85: 72.8, p97: 75.0 },
  { mes: 9,  p3: 67.5, p15: 69.7, p50: 72.0, p85: 74.2, p97: 76.5 },
  { mes: 10, p3: 68.7, p15: 71.0, p50: 73.3, p85: 75.6, p97: 77.9 },
  { mes: 11, p3: 69.9, p15: 72.2, p50: 74.5, p85: 76.9, p97: 79.2 },
  { mes: 12, p3: 71.0, p15: 73.4, p50: 75.7, p85: 78.1, p97: 80.5 },
]

export function obterTabelasReferencia(genero?: string | null) {
  const ehMenino = genero === 'menino'
  return {
    tabelaPeso: ehMenino ? PESO_MENINOS : PESO_MENINAS,
    tabelaAltura: ehMenino ? ALTURA_MENINOS : ALTURA_MENINAS,
    labelGenero: ehMenino ? 'Menino' : 'Menina',
  }
}

// Interpolação linear para meses decimais (ex: 0.8 meses) com proteção contra NaN
export function interpolarReferencia(tabela: PontoReferencia[], mesDec: number): PontoReferencia {
  if (!tabela || tabela.length === 0) {
    return { mes: 0, p3: 0, p15: 0, p50: 0, p85: 0, p97: 0 }
  }
  const safeMes = typeof mesDec === 'number' && !isNaN(mesDec) ? mesDec : 0
  const clamped = Math.max(0, Math.min(12, safeMes))
  const idx = Math.floor(clamped)
  if (idx >= 12 || idx >= tabela.length - 1) return tabela[Math.min(12, tabela.length - 1)]
  const prox = idx + 1
  const fracao = clamped - idx

  const p0 = tabela[idx] || tabela[0]
  const p1 = tabela[prox] || p0

  const lerp = (a: number, b: number) => a + (b - a) * fracao

  return {
    mes: clamped,
    p3: Number(lerp(p0.p3, p1.p3).toFixed(2)),
    p15: Number(lerp(p0.p15, p1.p15).toFixed(2)),
    p50: Number(lerp(p0.p50, p1.p50).toFixed(2)),
    p85: Number(lerp(p0.p85, p1.p85).toFixed(2)),
    p97: Number(lerp(p0.p97, p1.p97).toFixed(2)),
  }
}

// Avalia o percentil aproximado e mensagem de diagnóstico pediátrico com proteção
export function avaliarPercentil(valor: number, ref: PontoReferencia, tipo: 'peso' | 'altura') {
  let percentilAprox = 50
  let faixa: 'abaixo' | 'adequado_inferior' | 'ideal' | 'adequado_superior' | 'acima' = 'ideal'
  let mensagem = ''

  const safeVal = typeof valor === 'number' && !isNaN(valor) ? valor : 0
  const p3 = ref?.p3 ?? 0
  const p15 = ref?.p15 ?? 0
  const p85 = ref?.p85 ?? 0
  const p97 = ref?.p97 ?? 0

  if (safeVal < p3) {
    percentilAprox = 2
    faixa = 'abaixo'
    mensagem = `${tipo === 'peso' ? 'Peso' : 'Comprimento'} abaixo do percentil 3. Converse com o pediatra para avaliação.`
  } else if (safeVal < p15) {
    const divisor = p15 - p3 || 1
    percentilAprox = Math.round(3 + ((safeVal - p3) / divisor) * 12)
    faixa = 'adequado_inferior'
    mensagem = `${tipo === 'peso' ? 'Peso' : 'Comprimento'} entre os percentis 3 e 15. Crescimento dentro do esperado pela SBP.`
  } else if (safeVal <= p85) {
    const divisor = p85 - p15 || 1
    percentilAprox = Math.round(15 + ((safeVal - p15) / divisor) * 70)
    faixa = 'ideal'
    mensagem = `Excelente! ${tipo === 'peso' ? 'Peso' : 'Comprimento'} perfeitamente dentro da faixa recomendada pela SBP/OMS.`
  } else if (safeVal <= p97) {
    const divisor = p97 - p85 || 1
    percentilAprox = Math.round(85 + ((safeVal - p85) / divisor) * 12)
    faixa = 'adequado_superior'
    mensagem = `${tipo === 'peso' ? 'Peso' : 'Comprimento'} acima da média (p85-p97). Bebê forte com excelente desenvolvimento.`
  } else {
    percentilAprox = 98
    faixa = 'acima'
    mensagem = `${tipo === 'peso' ? 'Peso' : 'Comprimento'} acima do percentil 97. Converse com o pediatra para acompanhar.`
  }

  return {
    percentilAprox: isNaN(percentilAprox) ? 50 : percentilAprox,
    faixa,
    mensagem,
  }
}
