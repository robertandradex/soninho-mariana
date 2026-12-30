import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

// Páginas públicas de privacidade e termos.
// O Soninho Mariana é um app privado, de uso familiar, sem empresa,
// sem CNPJ e sem venda ao público — por isso o texto não inventa
// razão social, endereço comercial nem canal de contato que não exista.
// Quem responde pelos dados é a família que mantém o app; o contato é
// o responsável que convidou cada pessoa.

const ATUALIZADO_EM = '30 de dezembro de 2026'

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="legal-secao">
      <h2>{titulo}</h2>
      {children}
    </section>
  )
}

function Privacidade() {
  return (
    <>
      <Secao titulo="O que é este app">
        <p>
          O Soninho Mariana é um aplicativo privado, feito para a família acompanhar o sono,
          a alimentação e a saúde da bebê. Não é um produto vendido ao público, não tem empresa
          nem CNPJ por trás e não exibe publicidade. Só entra quem recebe convite de um
          responsável da família.
        </p>
      </Secao>

      <Secao titulo="Quais dados são guardados">
        <ul>
          <li><strong>Conta de quem cuida:</strong> nome, e-mail e senha (a senha fica sob custódia do serviço de autenticação, nunca em texto aberto no app).</li>
          <li><strong>Dados da bebê inseridos pela família:</strong> nome, data de nascimento, sexo, tipo de alimentação, peso e altura.</li>
          <li><strong>Registros do dia a dia:</strong> sono, mamadas, fraldas, medicamentos, temperatura, medidas, consultas, lembretes e documentos ou fotos que a família decidir anexar.</li>
          <li><strong>Notificações:</strong> se você ativar os avisos, o navegador gera um endereço de entrega (inscrição push) que fica guardado para o lembrete chegar no seu aparelho.</li>
        </ul>
        <p>
          Nada além disso é pedido: o cadastro solicita apenas nome, e-mail e senha, e cada
          formulário pede só o necessário para aquele registro. Dados de saúde da criança são
          inseridos pelos próprios responsáveis, para uso da família.
        </p>
      </Secao>

      <Secao titulo="Para que os dados são usados">
        <p>
          Somente para o app funcionar: mostrar o histórico, sincronizar entre os aparelhos dos
          cuidadores convidados, gerar relatórios para a consulta pediátrica e enviar os
          lembretes que você mesmo ativar. Os dados não são vendidos, não são usados para
          publicidade e não alimentam perfil de comportamento.
        </p>
      </Secao>

      <Secao titulo="Cookies e rastreamento">
        <p>
          Este app <strong>não usa cookies de rastreamento, analytics, pixel de publicidade nem
          ferramentas de marketing</strong>. Por isso não há banner de cookies para aceitar.
        </p>
        <p>
          O que existe é armazenamento essencial no seu aparelho (localStorage e
          sessionStorage): a sessão de login, uma cópia dos dados para o app abrir rápido e
          funcionar offline, suas preferências de notificação e rascunhos de formulário.
          Apagar os dados do site no navegador remove essa cópia local; sair da conta também
          limpa o cache do perfil.
        </p>
      </Secao>

      <Secao titulo="Quem mais processa os dados">
        <ul>
          <li><strong>Supabase</strong> — autenticação, banco de dados, sincronização em tempo real e armazenamento dos documentos anexados (bucket privado, acessado por links temporários assinados).</li>
          <li><strong>Vercel</strong> — hospedagem do app.</li>
          <li><strong>Google Fonts</strong> — fonte tipográfica; ao carregar, o navegador informa seu endereço IP ao Google, como em qualquer site que usa esse serviço.</li>
        </ul>
        <p>
          Fora esses serviços técnicos, os dados só são visíveis para as pessoas da família que
          receberam convite e entraram com a própria conta.
        </p>
      </Secao>

      <Secao titulo="Segurança">
        <p>
          O acesso exige login, cada conta só enxerga os dados da bebê à qual está vinculada e
          os documentos ficam em área privada, aberta por links temporários. Mesmo assim,
          nenhum sistema é infalível: proteja sua senha, não compartilhe o código de convite
          fora da família e avise o responsável se perder o aparelho.
        </p>
      </Secao>

      <Secao titulo="Por quanto tempo">
        <p>
          Enquanto a família usar o app. Registros podem ser apagados dentro do próprio app, e
          a família pode exportar uma cópia completa (CSV ou JSON) em Configurações antes de
          apagar qualquer coisa.
        </p>
      </Secao>

      <Secao titulo="Seus direitos (LGPD)">
        <p>
          Pela Lei Geral de Proteção de Dados, você pode pedir acesso, correção, exportação ou
          exclusão dos seus dados e dos registros da bebê. Parte disso você faz direto no app
          (editar em Configurações e exportar em CSV/JSON); para o restante — inclusive excluir
          a conta — fale com o responsável da família que mantém o app e te convidou, pelo canal
          que vocês já usam. Não há empresa nem encarregado formal porque não há operação
          comercial: o responsável é a própria família.
        </p>
      </Secao>

      <Secao titulo="Mudanças nesta página">
        <p>
          Se algo mudar no funcionamento do app, esta página é atualizada e a data no topo muda
          junto.
        </p>
      </Secao>
    </>
  )
}

function Termos() {
  return (
    <>
      <Secao titulo="Uso privado e familiar">
        <p>
          O Soninho Mariana é um app privado, mantido pela família para acompanhar a rotina da
          bebê. Não é um serviço oferecido ao público, não tem empresa nem CNPJ e o acesso é só
          por convite de um responsável. Se você recebeu um convite, use apenas para cuidar da
          criança junto da família.
        </p>
      </Secao>

      <Secao titulo="Não substitui orientação médica">
        <p>
          As previsões de soneca, janelas de sono, curvas e relatórios são estimativas geradas a
          partir dos registros que a família insere. Elas servem como apoio à rotina e{' '}
          <strong>não são diagnóstico, prescrição nem garantia de resultado</strong>. Decisões
          de saúde — medicamento, dose, febre, crescimento — são sempre com o pediatra. Em
          emergência, procure atendimento médico, não o app.
        </p>
      </Secao>

      <Secao titulo="Sua conta e seus registros">
        <ul>
          <li>Mantenha sua senha em sigilo e não compartilhe o código de convite fora da família.</li>
          <li>Registre apenas informações verdadeiras sobre a rotina da criança; os relatórios e previsões dependem disso.</li>
          <li>Anexe somente documentos e fotos que você tem direito de guardar e compartilhar com os cuidadores convidados.</li>
          <li>Não tente acessar dados de outra família, burlar o login ou sobrecarregar o serviço.</li>
        </ul>
      </Secao>

      <Secao titulo="Disponibilidade">
        <p>
          Por ser um app familiar mantido sem fins comerciais, não há garantia de disponibilidade
          contínua: pode ficar fora do ar para manutenção ou por falha dos serviços que o
          hospedam. A família pode exportar os dados em CSV ou JSON em Configurações para ter
          uma cópia própria.
        </p>
      </Secao>

      <Secao titulo="Conteúdo e imagens">
        <p>
          O app não usa fotos de bancos de imagem nem avaliações de usuários. Os ícones são de
          bibliotecas abertas (Lucide e Phosphor) e os documentos exibidos são os que a própria
          família anexou.
        </p>
      </Secao>

      <Secao titulo="Privacidade">
        <p>
          Como os dados são tratados está descrito na{' '}
          <Link to="/privacidade">política de privacidade</Link>, que faz parte destes termos.
        </p>
      </Secao>

      <Secao titulo="Mudanças nestes termos">
        <p>
          Se o funcionamento do app mudar, esta página é atualizada e a data no topo muda junto.
          Continuar usando o app depois da mudança significa concordar com a nova versão.
        </p>
      </Secao>
    </>
  )
}

export default function LegalPage({ tipo }: { tipo: 'privacidade' | 'termos' }) {
  const titulo = tipo === 'privacidade' ? 'Política de privacidade' : 'Termos de uso'
  return (
    <div className="legal-page">
      <main className="legal-card">
        <Link to="/" className="legal-voltar">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar ao app
        </Link>
        <h1>{titulo}</h1>
        <p className="legal-atualizado">Atualizado em {ATUALIZADO_EM} · Soninho Mariana, app privado de uso familiar</p>
        {tipo === 'privacidade' ? <Privacidade /> : <Termos />}
        <nav className="legal-nav" aria-label="Documentos do app">
          <Link to="/privacidade" aria-current={tipo === 'privacidade' ? 'page' : undefined}>
            Privacidade
          </Link>
          <Link to="/termos" aria-current={tipo === 'termos' ? 'page' : undefined}>
            Termos de uso
          </Link>
        </nav>
      </main>
    </div>
  )
}
