import React, { useState } from 'react';
import { REGION_CONFIG } from '../../data/radarData';
import { MiningAnalysisEntry, RegionCode, WatchedOffer } from '../../types/radar';
import { analyzeUrlForReal } from '../../lib/mining/analyzeUrlClient';
import { offerFromAnalysis } from '../../lib/mining/offerFromAnalysis';

const URL_FALLBACK_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrCd_pOqopO2Opdo2dqEujYDOOtkQbE2UnHZLswsFKT8ffFu-7XX4bLbDQslXhoYsgwDM9XHTCZElxaPa37273IOCM9GH3YYOYwu3mjMfZxK8O61fswgdw2iD9UpthyeDYTt4WuuTETKI1O11NIGROSh1qHhUpw-JC-CZMW6s25LFm5Qjg3U6_kklhknNEWbDmffzI6kCWsVmymQDXyoW1G3IHkLHUASnVZAIBWM8IcMbOkuzjEMMcoQzk0bg6ua05ApV4hz';

interface QuickActionModalProps {
  mode: 'mining' | 'url' | null;
  region: RegionCode;
  onClose: () => void;
  onAddOffer: (offer: WatchedOffer) => void;
  /** Regista a leitura real no histórico da Mineração. */
  onAddHistoryEntry?: (entry: MiningAnalysisEntry) => void;
  /** Abre a Mineração com a oferta acabada de ler. */
  onOpenMining?: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  mode,
  region,
  onClose,
  onAddOffer,
  onAddHistoryEntry,
  onOpenMining,
}) => {
  const [keyword, setKeyword] = useState('Planilhas de IA para PMEs');
  const [niche, setNiche] = useState('IA & Automação');
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [priceDisplay, setPriceDisplay] = useState(() =>
    region === 'BR-BRL' ? 'BR · R$ 37' : region === 'US-USD' ? 'US · $ 27' : 'PT · € 24'
  );
  const [isProcessing, setIsProcessing] = useState(false);

  if (!mode) return null;

  const close = () => {
    setUrlError(null);
    onClose();
  };

  /** Leitura real da página (servidor + IA), igual à da Mineração. */
  const analyzeRealUrl = async (): Promise<'done' | 'demo' | 'error'> => {
    const rawUrl = urlInput.trim();
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocolo');
    } catch {
      setUrlError('URL inválido. Use o endereço completo com https:// (ex.: https://exemplo.pt/oferta).');
      return 'error';
    }
    const real = await analyzeUrlForReal(rawUrl);
    if (!real.ok) {
      if (real.canFallBackToDemo) return 'demo';
      setUrlError(real.reason);
      return 'error';
    }
    const id = `oferta-real-${Date.now()}`;
    const offer = offerFromAnalysis(real.data, { id, fallbackImageUrl: URL_FALLBACK_IMAGE });
    onAddOffer(offer);
    onAddHistoryEntry?.({
      id: `hist-${Date.now()}`,
      type: 'url',
      query: rawUrl,
      country: offer.countryName || offer.countryCode,
      category: offer.niche,
      platform: offer.platform || 'Página Direta / SEO',
      timestamp: 'Agora mesmo',
      createdAt: new Date().toISOString(),
      resultCount: 1,
      modeLabel: real.data.ai ? 'Leitura real + IA' : 'Leitura real (sem IA)',
      offerId: id,
    });
    close();
    onOpenMining?.();
    return 'done';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    setIsProcessing(true);
    if (mode === 'url') {
      const outcome = await analyzeRealUrl();
      if (outcome !== 'demo') {
        setIsProcessing(false);
        return;
      }
    }

    setTimeout(() => {
      const cfg = REGION_CONFIG[region];
      const newOffer: WatchedOffer =
        mode === 'mining'
          ? {
              id: `oferta-${Date.now()}`,
              title: keyword.trim() || 'Nova Oferta Minerada',
              niche,
              countryCode: cfg.countryCode,
              priceDisplay,
              priceNumericEur: 24,
              activeAds: 76,
              daysRunning: 16,
              isHot: true,
              imageUrl:
                'https://lh3.googleusercontent.com/aida/ALJJyrD6SA62G8N4iEIXJ1VtJtN6RWNvqE7PkEymWM8ykMHk18yPZPWxX-JddWz77Fw5fvYHQOl_Cx1rTClKC8FxoFLhnL9eS5AjUqztymyiHUjXkPsDziUMXxg0__RWUmeblzYOZ91LZS3dDFMpb8xa_4guZalHEe7TNQUrYPXM-iI8Z-bZvIKU0QDsd5k47elywsUPyv1XqERghqChbvWvKHKoHb8xCKSnEHm6wDzAjD-cl-7E6hYStR_Y',
              imageAlt: keyword,
              url: `https://adlibrary.exemplo.com/${Date.now().toString().slice(-4)}`,
              promise: `Resolva ${keyword.toLowerCase()} em menos de 30 minutos com estrutura pronta.`,
              mechanism: 'Sistema Modular Plug-and-Play em 3 passos.',
              funnelSteps: ['Criativo Vídeo Curto', 'Página Direta', `Checkout ${priceDisplay}`],
              adHook: `O atalho prático para dominar ${keyword.toLowerCase()} sem perder semanas.`,
              isWatched: true,
              isFictionalDemo: true,
            }
          : {
              id: `oferta-${Date.now()}`,
              title: `Exemplo fictício · ${(() => {
                try {
                  return new URL(urlInput.trim()).hostname.replace(/^www\./, '');
                } catch {
                  return 'página';
                }
              })()}`,
              niche,
              countryCode: cfg.countryCode,
              priceDisplay,
              priceNumericEur: 24,
              activeAds: 62,
              daysRunning: 21,
              isHot: true,
              imageUrl:
                'https://lh3.googleusercontent.com/aida/ALJJyrCd_pOqopO2Opdo2dqEujYDOOtkQbE2UnHZLswsFKT8ffFu-7XX4bLbDQslXhoYsgwDM9XHTCZElxaPa37273IOCM9GH3YYOYwu3mjMfZxK8O61fswgdw2iD9UpthyeDYTt4WuuTETKI1O11NIGROSh1qHhUpw-JC-CZMW6s25LFm5Qjg3U6_kklhknNEWbDmffzI6kCWsVmymQDXyoW1G3IHkLHUASnVZAIBWM8IcMbOkuzjEMMcoQzk0bg6ua05ApV4hz',
              imageAlt: 'Funil extraído via URL',
              url: urlInput.trim() || 'https://exemplo.com/oferta',
              promise: 'Promessa extraída automaticamente da dobra principal da página analisada.',
              mechanism: 'Mecanismo de Execução Guiada com templates incluídos.',
              funnelSteps: [
                'Página de Vendas Analisada',
                `Checkout ${priceDisplay}`,
                'Order Bump Digital',
              ],
              adHook: 'Descubra como reduzir 4 horas de trabalho manual todas as semanas.',
              isWatched: true,
              isFictionalDemo: true,
              source: 'Exemplo fictício: a leitura real precisa de sessão iniciada na conta.',
            };

      onAddOffer(newOffer);
      setIsProcessing(false);
      close();
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface/80 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-surface-container border border-outline-variant rounded-md overflow-hidden shadow-2xl flex flex-col"
      >
        <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px] text-primary">
              {mode === 'mining' ? 'manage_search' : 'link'}
            </span>
            <h2 id="quick-modal-title" className="font-headline text-headline-md text-on-surface">
              {mode === 'mining' ? 'Nova Mineração de Ofertas' : 'Analisar URL Concorrente'}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fechar janela"
            className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          {mode === 'mining' ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">
                Palavra-chave ou tema da oferta
              </span>
              <input
                type="text"
                required
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Ex.: Planilha fluxo de caixa, prompts B2B..."
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">
                URL da página de vendas ou anúncio
              </span>
              <input
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://..."
                disabled={isProcessing}
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
              />
              <span className="font-body text-body-md text-on-surface-variant">
                {isProcessing
                  ? 'A ler a página e a analisar com IA (pode demorar até um minuto)…'
                  : 'Lê a página no servidor e analisa a oferta com IA. Preços e plataformas vêm da página; nada é inventado. Sem sessão iniciada, cria um exemplo fictício.'}
              </span>
              {urlError && (
                <span role="alert" className="font-body text-body-md text-error">
                  {urlError}
                </span>
              )}
            </label>
          )}

          {mode === 'mining' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Nicho</span>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="IA & Automação">IA &amp; Automação</option>
                <option value="Finanças pessoais">Finanças pessoais</option>
                <option value="Produtividade">Produtividade</option>
                <option value="Saúde & Bem-estar">Saúde &amp; Bem-estar</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Ticket observado</span>
              <input
                type="text"
                value={priceDisplay}
                onChange={(e) => setPriceDisplay(e.target.value)}
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md font-mono text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          )}
        </div>

        <footer className="px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={close}
            className="px-4 py-2 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high font-label text-label-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isProcessing}
            className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity disabled:opacity-60"
          >
            {isProcessing
              ? 'A analisar...'
              : mode === 'mining'
              ? 'Adicionar à observação'
              : 'Analisar página'}
          </button>
        </footer>
      </form>
    </div>
  );
};
