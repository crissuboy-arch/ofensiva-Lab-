import React, { useRef, useState } from 'react';
import {
  DeliverableItem,
  ProductHubRecord,
  SalesPageTemplateId,
} from '../../types/radar';
import { formatProductPrice, TEMPLATE_LIBRARY } from '../../utils/salesPageEngine';

interface NewSalesPageModalProps {
  isOpen: boolean;
  products: ProductHubRecord[];
  deliverables: DeliverableItem[];
  onClose: () => void;
  onCreateFromProduct: (productId: string, templateId: SalesPageTemplateId) => void;
  onCreateManual: (title: string) => void;
  onCreateFromTemplate: (title: string, templateId: SalesPageTemplateId) => void;
  onImportHtmlOrZip: (fileName: string, content: string, isZip: boolean) => void;
}

type CreationOption = 'A' | 'B' | 'C' | 'D';

export const NewSalesPageModal: React.FC<NewSalesPageModalProps> = ({
  isOpen,
  products,
  deliverables,
  onClose,
  onCreateFromProduct,
  onCreateManual,
  onCreateFromTemplate,
  onImportHtmlOrZip,
}) => {
  const [selectedOption, setSelectedOption] = useState<CreationOption>('A');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id || ''
  );
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<SalesPageTemplateId>('template-01-visual');
  const [manualTitle, setManualTitle] = useState('');
  const [templateTitle, setTemplateTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const activeProduct =
    products.find((p) => p.id === selectedProductId) || products[0];
  const linkedDeliverableCount = activeProduct
    ? deliverables.filter(
        (d) => d.productId === activeProduct.id || d.projectId === activeProduct.id
      ).length
    : 0;

  const handleSubmit = () => {
    setErrorMsg(null);
    if (selectedOption === 'A') {
      if (!activeProduct) {
        setErrorMsg('Nenhum produto disponível na base central.');
        return;
      }
      onCreateFromProduct(activeProduct.id, selectedTemplateId);
      onClose();
      return;
    }

    if (selectedOption === 'B') {
      if (!manualTitle.trim()) {
        setErrorMsg('Indique um nome para a nova página manual.');
        return;
      }
      onCreateManual(manualTitle.trim());
      setManualTitle('');
      onClose();
      return;
    }

    if (selectedOption === 'C') {
      if (!templateTitle.trim()) {
        setErrorMsg('Indique um título inicial para a página baseada no template.');
        return;
      }
      onCreateFromTemplate(templateTitle.trim(), selectedTemplateId);
      setTemplateTitle('');
      onClose();
    }
  };

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isZip = file.name.toLowerCase().endsWith('.zip');
    if (isZip) {
      onImportHtmlOrZip(file.name, '', true);
      onClose();
      return;
    }
    const text = await file.text();
    onImportHtmlOrZip(file.name, text, false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-page-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-surface-container border border-outline-variant rounded-md shadow-2xl flex flex-col">
        <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-4 sticky top-0 bg-surface-container z-10">
          <div>
            <span className="font-mono text-mono-sm text-primary uppercase">
              Fábrica de Páginas de Vendas
            </span>
            <h2
              id="new-page-modal-title"
              className="font-headline text-headline-lg text-on-surface"
            >
              + Criar nova página
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="w-9 h-9 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* 4 Options selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                setSelectedOption('A');
                setErrorMsg(null);
              }}
              className={`text-left p-gutter-md rounded-md border transition-colors ${
                selectedOption === 'A'
                  ? 'bg-surface-container-high border-primary'
                  : 'bg-surface-container-low border-outline-variant hover:border-outline'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  A) Recomendado
                </span>
                <span className="font-mono text-mono-sm text-positive">
                  Automático
                </span>
              </div>
              <p className="font-title text-title-md text-on-surface mt-1">
                Selecionar produto existente e montar página automaticamente
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Puxa nome, promessa, benefícios, preço, entregáveis, bónus, mockups e checkout.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedOption('B');
                setErrorMsg(null);
              }}
              className={`text-left p-gutter-md rounded-md border transition-colors ${
                selectedOption === 'B'
                  ? 'bg-surface-container-high border-primary'
                  : 'bg-surface-container-low border-outline-variant hover:border-outline'
              }`}
            >
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                B) Estrutura livre
              </span>
              <p className="font-title text-title-md text-on-surface mt-1">
                Criar página manualmente
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Comece com blocos editáveis em branco e preencha cada secção sem código.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedOption('C');
                setErrorMsg(null);
              }}
              className={`text-left p-gutter-md rounded-md border transition-colors ${
                selectedOption === 'C'
                  ? 'bg-surface-container-high border-primary'
                  : 'bg-surface-container-low border-outline-variant hover:border-outline'
              }`}
            >
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                C) Modelos visuais
              </span>
              <p className="font-title text-title-md text-on-surface mt-1">
                Criar página a partir de um template
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Escolha o Template 01 (Visual Infoproduto) ou Template 02 (Premium Editorial).
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedOption('D');
                setErrorMsg(null);
              }}
              className={`text-left p-gutter-md rounded-md border transition-colors ${
                selectedOption === 'D'
                  ? 'bg-surface-container-high border-primary'
                  : 'bg-surface-container-low border-outline-variant hover:border-outline'
              }`}
            >
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                D) Ficheiro externo
              </span>
              <p className="font-title text-title-md text-on-surface mt-1">
                Importar página própria em HTML/ZIP para editar
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Carregue um ficheiro HTML ou pacote ZIP para adaptar textos e blocos.
              </p>
            </button>
          </div>

          {/* Option A: Product + Template */}
          {selectedOption === 'A' && (
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div>
                <label className="block font-label text-label-lg text-on-surface mb-1.5">
                  1. Selecionar produto da Base Central
                </label>
                <select
                  value={activeProduct?.id || ''}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  aria-label="Selecionar produto existente"
                  className="w-full rounded bg-surface-container border border-outline-variant px-3 py-2.5 font-body text-body-lg text-on-surface focus:border-primary focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.countryFlag} {p.name} ({p.niche}) · {p.productionStatus}
                    </option>
                  ))}
                </select>
              </div>

              {activeProduct && (
                <div className="p-gutter-md rounded bg-surface-container border border-outline-variant flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      {activeProduct.name}
                    </span>
                    <span className="font-mono text-mono-sm text-positive tabular-nums">
                      {formatProductPrice(
                        activeProduct.promoPrice ?? activeProduct.normalPrice,
                        activeProduct.currencySymbol
                      )}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {activeProduct.approvedPromise}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-outline-variant font-mono text-mono-sm text-on-surface-variant">
                    <span>Entregáveis: {activeProduct.mainDeliverables.length}</span>
                    <span>Bónus grátis: {activeProduct.bonuses.length}</span>
                    <span>Order Bumps: {activeProduct.orderBumps.length}</span>
                    <span>
                      Imagens: {activeProduct.visualAssets.length + linkedDeliverableCount}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <span className="block font-label text-label-lg text-on-surface mb-2">
                  2. Escolher template da biblioteca
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                  {TEMPLATE_LIBRARY.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`text-left p-gutter-md rounded-md border transition-colors ${
                        selectedTemplateId === tpl.id
                          ? 'bg-surface-container-high border-primary'
                          : 'bg-surface-container border-outline-variant hover:border-outline'
                      }`}
                    >
                      <span className="font-mono text-mono-sm text-primary uppercase">
                        {tpl.code}
                      </span>
                      <h3 className="font-title text-title-md text-on-surface mt-0.5">
                        {tpl.name}
                      </h3>
                      <p className="font-body text-body-md text-on-surface-variant mt-1">
                        {tpl.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Option B: Manual */}
          {selectedOption === 'B' && (
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-on-surface">
                  Nome da nova página manual
                </span>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Ex.: Guia Prático de Organização Semanal"
                  className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-lg text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
            </div>
          )}

          {/* Option C: From Template */}
          {selectedOption === 'C' && (
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-on-surface">
                  Título da página
                </span>
                <input
                  type="text"
                  value={templateTitle}
                  onChange={(e) => setTemplateTitle(e.target.value)}
                  placeholder="Ex.: Baralho de Perguntas para Casais"
                  className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-lg text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                {TEMPLATE_LIBRARY.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`text-left p-gutter-md rounded-md border transition-colors ${
                      selectedTemplateId === tpl.id
                        ? 'bg-surface-container-high border-primary'
                        : 'bg-surface-container border-outline-variant hover:border-outline'
                    }`}
                  >
                    <span className="font-mono text-mono-sm text-primary uppercase">
                      {tpl.code}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface mt-0.5">
                      {tpl.name}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant mt-1">
                      {tpl.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Option D: Import HTML/ZIP */}
          {selectedOption === 'D' && (
            <div className="bg-surface-container-low border border-dashed border-outline rounded-md p-gutter-lg text-center flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[32px] text-primary">
                upload_file
              </span>
              <p className="font-title text-title-md text-on-surface">
                Importar página em HTML (.html, .htm) ou pacote (.zip)
              </p>
              <p className="font-body text-body-md text-on-surface-variant max-w-lg">
                Ficheiros HTML são lidos localmente no navegador para extrair títulos e blocos
                editáveis. Pacotes ZIP ficam registados para carregamento do HTML principal.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,.zip"
                onChange={(e) => handleFileChange(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Escolher ficheiro HTML ou ZIP
              </button>
            </div>
          )}

          {errorMsg && (
            <p className="text-body-md text-error font-medium">{errorMsg}</p>
          )}
        </div>

        <div className="px-gutter-lg py-gutter-md border-t border-outline-variant flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg"
          >
            Cancelar
          </button>
          {selectedOption !== 'D' && (
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              {selectedOption === 'A'
                ? 'Montar página automaticamente'
                : 'Criar página'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
