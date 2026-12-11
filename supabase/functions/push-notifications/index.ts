// @ts-nocheck
// Supabase Edge Function — Deno runtime
// Envia notificações push personalizadas para todos os usuários ativos
// Disparada pelo pg_cron a cada 2 horas (das 7h às 22h)

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Conteúdo variado das notificações
const LEMBRETES_REGISTRO = [
  { titulo: '🍼 Hora do registro!', corpo: 'Passaram algumas horas. A Mariana mamou ou fez xixi recentemente?' },
  { titulo: '📝 Não esqueça de registrar', corpo: 'Manter o registro em dia ajuda a entender os padrões da Mariana.' },
  { titulo: '💤 Como está o sono hoje?', corpo: 'Abra o app e registre a última soneca da Mariana.' },
  { titulo: '🌙 Tudo anotado?', corpo: 'Um registro agora ajuda a prever o próximo sono.' },
  { titulo: '👶 Oi! Tudo bem com a Mariana?', corpo: 'Lembre de registrar mamadas e fraldas para um histórico completo.' },
]

const DICAS_GERAIS = [
  { titulo: '💡 Dica do dia', corpo: 'Rotinas previsíveis ajudam o bebê a dormir melhor. Tente manter os mesmos horários.' },
  { titulo: '🌟 Você está arrasando!', corpo: 'Cada registro é um passo para entender melhor o seu bebê. Continue assim!' },
  { titulo: '💜 Cuide de você também', corpo: 'Dormir quando o bebê dorme pode fazer diferença. Não esqueça do autocuidado!' },
  { titulo: '📊 Sabia que...', corpo: 'Bebês de até 3 meses dormem em média 14-17h por dia, em ciclos de 2-3h.' },
  { titulo: '🤱 Amamentação', corpo: 'Bebês amamentados podem mamar a cada 1h30-3h. O padrão é único para cada bebê.' },
  { titulo: '☀️ Bom dia!', corpo: 'Como foi a noite? Registre o sono da madrugada enquanto ainda lembra.' },
  { titulo: '🌙 Boa noite!', corpo: 'Hora da rotina noturna. Um banho morno e ambiente escuro ajudam a sinalizar o sono.' },
]

function escolherAleatorio<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function horaAtual(): number {
  return new Date().getUTCHours() - 3 // BRT (UTC-3)
}

async function gerarConteudo(supabase: any, bebeId: string, nascimento: string) {
  // Calcula semana de vida
  const semanas = Math.floor(
    (Date.now() - new Date(nascimento).getTime()) / (1000 * 60 * 60 * 24 * 7)
  )

  // Busca o salto atual
  const { data: salto } = await supabase
    .from('saltos_referencia')
    .select('nome, como_ajudar, sinais')
    .lte('semana_ini', semanas)
    .gte('semana_fim', semanas)
    .maybeSingle()

  // Busca uma atividade aleatória do salto atual
  const { data: saltoRef } = await supabase
    .from('saltos_referencia')
    .select('id')
    .lte('semana_ini', semanas)
    .gte('semana_fim', semanas)
    .maybeSingle()

  let atividade = null
  if (saltoRef?.id) {
    const { data: ativs } = await supabase
      .from('atividades_referencia')
      .select('nome, descricao, duracao_min')
      .eq('salto_id', saltoRef.id)

    if (ativs?.length) {
      atividade = ativs[Math.floor(Math.random() * ativs.length)]
    }
  }

  const hora = horaAtual()

  // Manhã (7-10h): dica do salto ou boa dia
  if (hora >= 7 && hora < 10) {
    if (salto?.como_ajudar?.length) {
      const dica = salto.como_ajudar[Math.floor(Math.random() * salto.como_ajudar.length)]
      return {
        titulo: `🌱 Semana ${semanas} — ${salto.nome}`,
        corpo: dica,
        tag: 'dica-salto',
        url: '/insights',
      }
    }
    return { ...escolherAleatorio(DICAS_GERAIS), tag: 'dica-geral', url: '/' }
  }

  // Tarde (14-17h): sugestão de atividade
  if (hora >= 14 && hora < 17 && atividade) {
    return {
      titulo: `🎮 Atividade: ${atividade.nome}`,
      corpo: atividade.descricao?.slice(0, 100) + (atividade.descricao?.length > 100 ? '...' : ''),
      tag: 'atividade',
      url: '/insights',
    }
  }

  // Noite (20-22h): resumo / boa noite
  if (hora >= 20 && hora < 22) {
    return {
      titulo: '🌙 Boa noite!',
      corpo: 'Hora da rotina noturna. Um ambiente escuro e silencioso ajuda o bebê a dormir mais.',
      tag: 'boa-noite',
      url: '/',
    }
  }

  // Outros horários: lembrete de registro
  return {
    ...escolherAleatorio(LEMBRETES_REGISTRO),
    tag: 'lembrete',
    url: '/',
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const vapidPublic  = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
    const supabaseUrl  = Deno.env.get('SUPABASE_URL')
    const supabaseKey  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY')!

    if (!vapidPublic || !vapidPrivate || !supabaseUrl || !supabaseKey) {
      throw new Error('Variaveis VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nao definidas nos secrets da Edge Function')
    }

    webpush.setVapidDetails('mailto:robert.nandrade@gmail.com', vapidPublic, vapidPrivate)

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Busca todas as subscrições ativas com dados do bebê
    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth, bebe_id, bebes(nome, data_nascimento)')
      .eq('ativo', true)

    if (error) throw error
    if (!subs?.length) {
      return new Response(JSON.stringify({ enviados: 0, motivo: 'sem subscrições' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let enviados = 0
    let falhas = 0

    for (const sub of subs) {
      const bebe = (sub as any).bebes
      if (!bebe) continue

      const conteudo = await gerarConteudo(supabase, sub.bebe_id, bebe.data_nascimento)

      const subscription = {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      }

      try {
        await webpush.sendNotification(subscription, JSON.stringify({
          titulo: conteudo.titulo,
          corpo:  conteudo.corpo,
          tag:    conteudo.tag,
          url:    conteudo.url,
        }))
        enviados++
      } catch (err: any) {
        // 410 Gone = subscrição expirada, desativa
        if (err.statusCode === 410 || err.statusCode === 404) {
          await supabase
            .from('push_subscriptions')
            .update({ ativo: false })
            .eq('endpoint', sub.endpoint)
        }
        falhas++
      }
    }

    return new Response(JSON.stringify({ enviados, falhas }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ erro: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
