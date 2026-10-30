// Tipos do domínio — espelham o schema do Supabase

export interface Usuario {
  id: string
  nome: string
  email: string | null
  criado_em: string
}

export interface Bebe {
  id: string
  nome: string
  data_nascimento: string // YYYY-MM-DD
  genero: 'menino' | 'menina' | null
  aleitamento: 'exclusivo' | 'misto' | 'formula' | 'nenhum' | null
  peso_kg: number | null
  altura_cm: number | null
  primeiro_filho: boolean
  criado_em: string
}

export interface UsuarioBebe {
  usuario_id: string
  bebe_id: string
  papel: 'mae' | 'pai' | 'outro'
  vinculado_em: string
}

export interface RegistroSono {
  id: string
  bebe_id: string
  inicio: string // ISO datetime
  fim: string | null // null = bebê ainda dormindo
  tipo: 'soneca' | 'noite'
  onde: string | null
  como?: string | null
  humor?: string | null
  como_acordou?: string | null
  dificuldade?: string | null
  observacao?: string | null
  registrado_por: string
  criado_em: string
}

export interface RegistroAmamentacao {
  id: string
  bebe_id: string
  tipo: 'peito' | 'mamadeira' | 'solidos'
  lado: 'esquerdo' | 'direito' | 'ambos' | null
  duracao_min: number | null
  volume_ml: number | null
  origem: 'formula' | 'ordenhado' | null
  horario: string
  registrado_por: string
  criado_em: string
}

export interface Convite {
  id: string
  bebe_id: string
  codigo: string
  criado_por: string
  expira_em: string
  usado: boolean
  criado_em: string
}

export interface RegistroFralda {
  id: string
  bebe_id: string
  tipo: 'xixi' | 'coco' | 'ambos'
  horario: string
  observacao: string | null
  registrado_por: string
  criado_em: string
}

export interface RegistroOrdenha {
  id: string
  bebe_id: string
  volume_ml: number | null
  lado: 'esquerdo' | 'direito' | 'ambos' | null
  duracao_min: number | null
  horario: string
  observacao: string | null
  registrado_por: string
  criado_em: string
}
export type CategoriaDocumento = 'exame' | 'receita' | 'atestado' | 'relatorio' | 'outro'

export interface DocumentoBebe {
  id: string
  bebe_id: string
  titulo: string
  categoria: CategoriaDocumento
  data_documento: string // YYYY-MM-DD
  medico_clinica?: string | null
  observacoes?: string | null
  arquivo_url: string
  arquivo_path: string
  arquivo_nome: string
  arquivo_tipo?: string | null
  arquivo_tamanho?: number | null
  registrado_por?: string | null
  criado_em: string
  atualizado_em?: string
}

export type TipoConsulta = 'periodica' | 'emergencia' | 'especialista' | 'retorno'

export interface RegistroConsulta {
  id: string
  bebe_id: string
  tipo: TipoConsulta // 'periodica' | 'emergencia' | 'especialista' | 'retorno'
  titulo: string
  data_hora: string // ISO string
  medico_clinica?: string | null
  motivo?: string | null
  diagnostico?: string | null
  observacoes?: string | null
  peso_kg?: number | null
  altura_cm?: number | null
  perimetro_cefalico_cm?: number | null
  documento_id?: string | null
  documento_url?: string | null
  documento_nome?: string | null
  documento_tipo?: string | null
  registrado_por?: string | null
  criado_em?: string
  atualizado_em?: string
}


export type EventoTimeline =
  | { evento: 'acordou'; hora: string }
  | {
      evento: 'soneca'
      horaInicioPrevista: string
      duracaoPrevistaMin: number
      confiancaPercentual: number
      fonte: 'tabela_padrao' | 'misto' | 'padrao_pessoal'
    }
  | { evento: 'hora_de_dormir_prevista'; hora: string }

export interface RespostaPrever {
  idadeSemanas: number
  timeline: EventoTimeline[]
  estadoAtual: Record<string, unknown>
}

// Estado do onboarding (dados coletados passo a passo)
export interface DadosOnboarding {
  nomeBebe: string
  dataNascimento: string
  genero: 'menino' | 'menina' | ''
  nomeResponsavel: string
  papel: 'mae' | 'pai' | 'outro' | ''
  primeiroFilho: boolean | null
  aleitamento: 'exclusivo' | 'misto' | 'formula' | 'nenhum' | ''
  pesoKg: string
  alturaCm: string
  horaAcordouHoje: string // HH:mm
}
