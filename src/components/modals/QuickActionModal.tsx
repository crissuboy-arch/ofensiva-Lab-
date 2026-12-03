import React, { useState } from 'react';
import { REGION_CONFIG } from '../../data/radarData';
import { RegionCode, WatchedOffer } from '../../types/radar';

interface QuickActionModalProps {
  mode: 'mining' | 'url' | null;
  region: RegionCode;
  onClose: () => void;
  onAddOffer: (offer: WatchedOffer) => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  mode,
  region,
  onClose,
  onAddOffer,
}) => {
  const [keyword, setKeyword] = useState('Planilhas de IA para PMEs');
  const [niche, setNiche] = useState('IA & Automação');
  const [urlInput, setUrlInput] = useState('https://metodoprodutivo.exemplo.pt/oferta-express');
  const [priceDisplay, setPriceDisplay] = useState(() =>
    region === 'BR-BRL' ? 'BR · R$ 37' : region === 'US-USD' ? 'US · $ 27' : 'PT · € 24'
  );
  const [isProcessing, setIsProcessing] = useState(false);

  if (!mode) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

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
            }
          : {
              id: `oferta-${Date.now()}`,
              title: 'Funil Extraído · Oferta Express',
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
            };

      onAddOffer(newOffer);
      setIsProcessing(false);
      onClose();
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
            onClick={onClose}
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
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          )}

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
        </div>

        <footer className="px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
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
              : 'Extrair e monitorizar'}
          </button>
        </footer>
      </form>
    </div>
  );
};
