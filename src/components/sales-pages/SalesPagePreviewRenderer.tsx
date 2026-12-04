import React, { useState } from 'react';
import {
  ProductTestimonial,
  SalesPageBlock,
  SalesPageRecord,
} from '../../types/radar';
import { formatProductPrice } from '../../utils/salesPageEngine';

interface SalesPagePreviewRendererProps {
  page: SalesPageRecord;
  viewportMode: 'desktop' | 'tablet' | 'mobile';
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onRequestUploadForBlock?: (blockId: string) => void;
}

export const SalesPagePreviewRenderer: React.FC<SalesPagePreviewRendererProps> = ({
  page,
  viewportMode,
  selectedBlockId,
  onSelectBlock,
  onRequestUploadForBlock,
}) => {
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(
    page.faqs.length > 0 ? [page.faqs[0].id] : []
  );

  const isPremium = page.templateId === 'template-02-premium';
  const isMobile = viewportMode === 'mobile';
  const accent = page.style.primaryAccent || (isPremium ? '#15171C' : '#1F7A4C');
  const highlight = page.style.highlightSurface || (isPremium ? '#EFECE6' : '#E7F5EC');
  const canvas = page.style.canvasSurface || (isPremium ? '#FAF9F6' : '#F8FAF7');
  const ink = page.style.textColor || '#15171C';

  const headingFontStyle = {
    fontFamily: `"${page.style.headingFont}", Georgia, serif`,
  };
  const bodyFontStyle = {
    fontFamily: `"${page.style.bodyFont}", system-ui, sans-serif`,
  };

  const activePrice =
    page.commercialConfig.promoPrice ?? page.commercialConfig.originalPrice;
  const promoStr = formatProductPrice(
    activePrice,
    page.commercialConfig.currencySymbol
  );
  const originalStr =
    page.commercialConfig.originalPrice !== null &&
    page.commercialConfig.promoPrice !== null &&
    page.commercialConfig.originalPrice > page.commercialConfig.promoPrice
      ? formatProductPrice(
          page.commercialConfig.originalPrice,
          page.commercialConfig.currencySymbol
        )
      : null;

  const hasCheckout = page.commercialConfig.checkoutUrl.trim().length > 0;
  // M8: um bloco pode ter o seu próprio link; senão usa o checkout.
  const linkOf = (b: SalesPageBlock) => b.ctaUrl?.trim() || (hasCheckout ? page.commercialConfig.checkoutUrl : '');
  const blockGap = page.style.spacing === 'compact' ? 'gap-3' : page.style.spacing === 'airy' ? 'gap-10' : 'gap-5';
  const visibleOrderBumps = page.orderBumps.filter((ob) =>
    page.commercialConfig.associatedOrderBumpIds.includes(ob.id)
  );

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const renderMissingMediaBox = (block: SalesPageBlock) => (
    <div
      className="rounded-xl border border-dashed p-6 text-center flex flex-col items-center justify-center gap-2"
      style={{
        borderColor: 'rgba(21,23,28,0.22)',
        backgroundColor: 'rgba(255,255,255,0.65)',
      }}
    >
      <span className="material-symbols-outlined text-[28px] opacity-60">
        add_photo_alternate
      </span>
      <p className="text-sm font-semibold">Espaço visual disponível para este bloco</p>
      <p className="text-xs opacity-75 max-w-sm">
        {block.customNote ||
          'Nenhuma imagem carregada ainda nos Entregáveis. Carregue manualmente no editor para preencher esta área.'}
      </p>
      {onRequestUploadForBlock && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRequestUploadForBlock(block.id);
          }}
          className="mt-1 px-3 py-1.5 rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: accent }}
        >
          Carregar imagem manualmente
        </button>
      )}
    </div>
  );

  const renderTestimonialItem = (t: ProductTestimonial) => (
    <article
      key={t.id}
      className="rounded-2xl p-4 bg-white border flex flex-col justify-between gap-3 text-left"
      style={{
        borderColor: t.isFictionalDemo
          ? 'rgba(255,90,78,0.45)'
          : 'rgba(21,23,28,0.1)',
      }}
    >
      <div className="flex flex-col gap-2">
        {t.isFictionalDemo && (
          <span className="text-[11px] font-bold uppercase tracking-wide text-[#C24136]">
            Exemplo visual fictício (não publicar)
          </span>
        )}
        {t.format === 'video-cards' && (
          <div className="rounded-lg bg-[#15171C] text-white p-3 flex items-center justify-between text-xs">
            <span>Relato em vídeo</span>
            <span className="material-symbols-outlined text-[18px]">play_circle</span>
          </div>
        )}
        {t.format === 'message-captures' && (
          <div
            className="rounded-lg p-2.5 text-xs italic"
            style={{ backgroundColor: highlight }}
          >
            Captura de mensagem autorizada
          </div>
        )}
        {(t.format === 'rating-cards' || t.format === 'review-grid') &&
          t.rating && (
            <div className="text-xs font-semibold" style={{ color: accent }}>
              {'★'.repeat(Math.min(5, Math.max(1, t.rating)))}{' '}
              <span className="opacity-70">{t.rating}/5</span>
            </div>
          )}
        <p className="text-sm leading-relaxed opacity-90">&ldquo;{t.text}&rdquo;</p>
      </div>
      <div className="flex items-center gap-2.5 pt-2 border-t border-black/5">
        {t.photoUrl ? (
          <img
            src={t.photoUrl}
            alt={t.authorName}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover shrink-0"
          />
        ) : (
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ backgroundColor: accent }}
          >
            {t.authorName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-bold truncate">{t.authorName}</p>
          <p className="text-[11px] opacity-70 truncate">{t.context}</p>
        </div>
      </div>
    </article>
  );

  const renderBlock = (block: SalesPageBlock) => {
    if (!block.visible) return null;
    const isSelected = selectedBlockId === block.id;
    const wrapClass = `group relative transition-all rounded-2xl ${
      onSelectBlock ? 'cursor-pointer' : ''
    } ${
      isSelected
        ? 'ring-2 ring-[#FF5A4E] ring-offset-2'
        : onSelectBlock
        ? 'hover:ring-1 hover:ring-black/20'
        : ''
    }`;

    const selectHandler = () => onSelectBlock?.(block.id);

    switch (block.type) {
      case 'hero':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} px-5 ${isMobile ? 'py-6' : 'py-9'} text-center`}
            style={{
              backgroundColor: isPremium ? '#15171C' : 'transparent',
              color: isPremium ? '#F5F5F2' : ink,
            }}
          >
            {block.eyebrow && (
              <p
                className="text-xs font-bold uppercase tracking-widest mb-3"
                style={{ color: isPremium ? '#B8FF65' : accent }}
              >
                {block.eyebrow}
              </p>
            )}
            <h1
              style={headingFontStyle}
              className={`${
                isMobile ? 'text-2xl' : 'text-4xl'
              } font-bold tracking-tight leading-tight max-w-2xl mx-auto text-balance`}
            >
              {block.heading || page.pageTitle}
            </h1>
            {block.subheading && (
              <p
                className={`${
                  isMobile ? 'text-sm' : 'text-base'
                } mt-4 max-w-xl mx-auto leading-relaxed ${
                  isPremium ? 'text-white/80' : 'opacity-80'
                }`}
              >
                {block.subheading}
              </p>
            )}
          </section>
        );

      case 'benefit-tags':
        return (
          <section key={block.id} onClick={selectHandler} className={`${wrapClass} px-4 py-2`}>
            <div className="flex flex-wrap justify-center gap-2">
              {(block.items || []).map((tag, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                  style={{
                    backgroundColor: highlight,
                    color: isPremium ? '#15171C' : accent,
                    borderColor: 'rgba(21,23,28,0.08)',
                  }}
                >
                  <span aria-hidden="true">✓</span>
                  <span>{tag}</span>
                </span>
              ))}
            </div>
          </section>
        );

      case 'hero-media':
        return (
          <section key={block.id} onClick={selectHandler} className={`${wrapClass} px-4 py-3`}>
            {block.imageUrl ? (
              <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm">
                <img
                  src={block.imageUrl}
                  alt={block.imageAlt || page.pageTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[420px] object-cover"
                />
              </div>
            ) : (
              renderMissingMediaBox(block)
            )}
          </section>
        );

      case 'primary-cta':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} px-4 py-4 text-center flex flex-col items-center gap-2`}
          >
            <a
              href={linkOf(block) || '#oferta'}
              target={linkOf(block) ? '_blank' : undefined}
              rel={linkOf(block) ? 'noopener noreferrer' : undefined}
              onClick={(e) => {
                if (!linkOf(block)) {
                  e.preventDefault();
                }
                onSelectBlock?.(block.id);
              }}
              className="inline-flex items-center justify-center px-8 py-3.5 rounded-full font-bold text-sm md:text-base text-white shadow-sm transition-transform hover:scale-[1.01]"
              style={{ backgroundColor: accent }}
            >
              {block.ctaLabel || page.commercialConfig.primaryCtaText}
            </a>
            {block.subheading && (
              <p className="text-xs opacity-70">{block.subheading}</p>
            )}
            {!linkOf(block) && (
              <p className="text-[11px] font-semibold text-[#C24136]">
                Aviso: adicione um URL de checkout real no painel comercial antes de publicar.
              </p>
            )}
          </section>
        );

      case 'product-demo':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-5 md:p-7 rounded-2xl border bg-white`}
            style={{ borderColor: 'rgba(21,23,28,0.09)' }}
          >
            <div
              className={`grid gap-6 items-center ${
                isMobile ? 'grid-cols-1' : 'grid-cols-12'
              }`}
            >
              <div className={isMobile ? '' : 'col-span-6'}>
                {block.eyebrow && (
                  <span
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: accent }}
                  >
                    {block.eyebrow}
                  </span>
                )}
                <h2
                  style={headingFontStyle}
                  className="text-xl md:text-2xl font-bold mt-1.5 leading-snug"
                >
                  {block.heading}
                </h2>
                {block.body && (
                  <p className="text-sm opacity-80 mt-3 leading-relaxed">{block.body}</p>
                )}
              </div>
              <div className={isMobile ? '' : 'col-span-6'}>
                {block.imageUrl ? (
                  <img
                    src={block.imageUrl}
                    alt={block.imageAlt || block.heading || page.pageTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-xl border border-black/10 object-cover"
                  />
                ) : (
                  renderMissingMediaBox(block)
                )}
              </div>
            </div>
          </section>
        );

      case 'usage-gallery':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-5 md:p-7 rounded-2xl`}
            style={{ backgroundColor: highlight }}
          >
            <div className="flex flex-col gap-3">
              <div className="text-center max-w-xl mx-auto">
                <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold">
                  {block.heading}
                </h2>
                {block.subheading && (
                  <p className="text-sm opacity-80 mt-1.5">{block.subheading}</p>
                )}
              </div>
              {block.imageUrl ? (
                <img
                  src={block.imageUrl}
                  alt={block.imageAlt || page.pageTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto rounded-xl border border-black/10 object-cover mt-2"
                />
              ) : (
                renderMissingMediaBox(block)
              )}
            </div>
          </section>
        );

      case 'problem-block':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl border bg-white`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            {block.eyebrow && (
              <span className="text-xs font-bold uppercase tracking-wider text-[#C24136]">
                {block.eyebrow}
              </span>
            )}
            <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold mt-1">
              {block.heading}
            </h2>
            {block.body && (
              <p className="text-sm md:text-base opacity-85 mt-3 leading-relaxed">
                {block.body}
              </p>
            )}
            {block.subheading && (
              <p
                className="text-sm font-semibold mt-4 p-3 rounded-xl"
                style={{ backgroundColor: highlight }}
              >
                {block.subheading}
              </p>
            )}
          </section>
        );

      case 'benefit-cards':
        return (
          <section key={block.id} onClick={selectHandler} className={`${wrapClass} py-3`}>
            <h2
              style={headingFontStyle}
              className="text-xl md:text-2xl font-bold text-center mb-4"
            >
              {block.heading}
            </h2>
            <div
              className={`grid gap-3 ${
                isMobile ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {(block.items || []).map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl p-4 bg-white border flex items-start gap-3"
                  style={{ borderColor: 'rgba(21,23,28,0.09)' }}
                >
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    0{idx + 1}
                  </span>
                  <p className="text-sm font-medium leading-snug">{item}</p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'material-samples':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl text-white`}
            style={{ backgroundColor: isPremium ? '#1F2229' : accent }}
          >
            {block.eyebrow && (
              <span className="text-xs font-bold uppercase tracking-widest opacity-80">
                {block.eyebrow}
              </span>
            )}
            <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold mt-1">
              {block.heading}
            </h2>
            <div className="mt-4">
              {block.imageUrl ? (
                <img
                  src={block.imageUrl}
                  alt={block.imageAlt || page.pageTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto rounded-xl border border-white/20 bg-white"
                />
              ) : (
                <div className="rounded-xl border border-white/30 p-5 text-center text-sm bg-black/15">
                  Espaço para amostras visuais do material — carregue uma imagem de kit no editor.
                </div>
              )}
            </div>
          </section>
        );

      case 'main-product':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl bg-white border`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <div
              className={`grid gap-5 items-center ${
                isMobile ? 'grid-cols-1' : 'grid-cols-12'
              }`}
            >
              <div className={isMobile ? '' : 'col-span-5'}>
                {block.imageUrl ? (
                  <img
                    src={block.imageUrl}
                    alt={block.imageAlt || page.pageTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-xl border border-black/10"
                  />
                ) : (
                  renderMissingMediaBox(block)
                )}
              </div>
              <div className={isMobile ? '' : 'col-span-7'}>
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: accent }}
                >
                  Produto Principal
                </span>
                <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold mt-1">
                  {block.heading}
                </h2>
                {block.body && (
                  <p className="text-sm opacity-80 mt-2.5 leading-relaxed">{block.body}</p>
                )}
              </div>
            </div>
          </section>
        );

      case 'what-you-get':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl border bg-white`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <h2 style={headingFontStyle} className="text-xl font-bold mb-4">
              {block.heading}
            </h2>
            <ul className="flex flex-col gap-2.5">
              {(block.items || []).map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 p-3 rounded-xl"
                  style={{ backgroundColor: highlight }}
                >
                  <span
                    className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                    style={{ color: accent }}
                  >
                    check_circle
                  </span>
                  <span className="text-sm font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </section>
        );

      case 'bonuses':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl border`}
            style={{ backgroundColor: highlight, borderColor: 'rgba(21,23,28,0.08)' }}
          >
            <div className="text-center max-w-xl mx-auto mb-5">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: accent }}
              >
                Bónus Incluídos Gratuitamente
              </span>
              <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold mt-1">
                {block.heading}
              </h2>
              {block.subheading && (
                <p className="text-xs md:text-sm opacity-75 mt-1">{block.subheading}</p>
              )}
            </div>

            {page.bonuses.length === 0 ? (
              <div className="rounded-xl bg-white/80 border border-dashed border-black/15 p-4 text-center text-xs opacity-75">
                Nenhum bónus registado para este produto. Adicione bónus gratuitos na aba
                “Bónus, Bumps & Prova” apenas se forem realmente oferecidos.
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  isMobile ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {page.bonuses.map((bonus) => (
                  <article
                    key={bonus.id}
                    className="rounded-2xl bg-white p-4 border border-black/10 flex flex-col gap-2.5"
                  >
                    {bonus.coverUrl && (
                      <img
                        src={bonus.coverUrl}
                        alt={bonus.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover rounded-xl border border-black/5"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-bold uppercase"
                        style={{ color: accent }}
                      >
                        Incluído grátis
                      </span>
                    </div>
                    <h3 className="text-base font-bold leading-snug">{bonus.name}</h3>
                    <p className="text-xs opacity-80 leading-relaxed">{bonus.description}</p>
                    {bonus.benefits.length > 0 && (
                      <ul className="text-xs flex flex-col gap-1 pt-1">
                        {bonus.benefits.map((bf, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <span style={{ color: accent }}>•</span>
                            <span>{bf}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        );

      case 'order-bumps':
        if (visibleOrderBumps.length === 0) return null;
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-5 rounded-2xl border-2 border-dashed bg-white`}
            style={{ borderColor: '#FF5A4E' }}
          >
            <div className="mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C24136]">
                Opcional Pago no Checkout (Order Bump)
              </span>
              <h2 style={headingFontStyle} className="text-lg font-bold mt-0.5">
                {block.heading}
              </h2>
              <p className="text-xs opacity-75">
                Adicional pago separado do produto base — não incluído gratuitamente.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {visibleOrderBumps.map((ob) => (
                <div
                  key={ob.id}
                  className="rounded-xl p-3.5 bg-[#FFF6F5] border border-[#FF5A4E]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="text-sm font-bold">{ob.name}</h3>
                    <p className="text-xs opacity-80 mt-0.5">{ob.description}</p>
                    <p className="text-[11px] opacity-70 mt-1">{ob.relatedToMain}</p>
                  </div>
                  <div className="shrink-0 font-bold text-sm text-[#C24136] tabular-nums">
                    + {formatProductPrice(ob.priceNumeric, page.commercialConfig.currencySymbol)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      case 'testimonials': {
        const displayItems = page.testimonials.map((t) => ({
          ...t,
          format: page.testimonialLayout || t.format,
        }));
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl bg-white border`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <div className="text-center max-w-xl mx-auto mb-4">
              <h2 style={headingFontStyle} className="text-xl font-bold">
                {block.heading}
              </h2>
              {block.subheading && (
                <p className="text-xs opacity-75 mt-1">{block.subheading}</p>
              )}
            </div>

            {displayItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-black/15 p-5 text-center bg-black/[0.02]">
                <p className="text-sm font-semibold">
                  Espaço reservado para depoimentos reais autorizados
                </p>
                <p className="text-xs opacity-75 mt-1 max-w-md mx-auto">
                  Por rigor editorial, este espaço permanece sem avaliações inventadas até que
                  importe relatos reais autorizados pelos compradores.
                </p>
              </div>
            ) : (
              <div
                className={`grid gap-3 ${
                  isMobile
                    ? 'grid-cols-1'
                    : page.testimonialLayout === 'review-grid'
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                {displayItems.map(renderTestimonialItem)}
              </div>
            )}
          </section>
        );
      }

      case 'offer-price':
        return (
          <section
            key={block.id}
            id="oferta"
            onClick={selectHandler}
            className={`${wrapClass} p-7 rounded-2xl text-center border-2 bg-white shadow-sm`}
            style={{ borderColor: accent }}
          >
            <span
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: accent }}
            >
              Oferta Comercial
            </span>
            <h2 style={headingFontStyle} className="text-2xl font-bold mt-1">
              {block.heading}
            </h2>
            <div className="mt-4 flex items-baseline justify-center gap-3 tabular-nums">
              {originalStr && (
                <span className="text-base line-through opacity-45">{originalStr}</span>
              )}
              <span className="text-4xl font-extrabold" style={{ color: accent }}>
                {promoStr}
              </span>
            </div>
            {(page.commercialConfig.offerConditions || block.subheading) && (
              <p className="text-xs md:text-sm opacity-80 mt-2 max-w-md mx-auto">
                {page.commercialConfig.offerConditions || block.subheading}
              </p>
            )}
            <div className="mt-5">
              <a
                href={linkOf(block) || '#oferta'}
                target={linkOf(block) ? '_blank' : undefined}
                rel={linkOf(block) ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!linkOf(block)) e.preventDefault();
                  onSelectBlock?.(block.id);
                }}
                className="inline-flex items-center justify-center px-8 py-3.5 rounded-full font-bold text-sm md:text-base text-white"
                style={{ backgroundColor: accent }}
              >
                {page.commercialConfig.primaryCtaText}
              </a>
            </div>
          </section>
        );

      case 'guarantee':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-5 rounded-2xl border bg-white flex items-start gap-4`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: accent }}
            >
              <span className="material-symbols-outlined text-[22px]">verified_user</span>
            </div>
            <div>
              <h3 style={headingFontStyle} className="text-base md:text-lg font-bold">
                {page.commercialConfig.guaranteeTitle || block.heading}
              </h3>
              <p className="text-xs md:text-sm opacity-80 mt-1 leading-relaxed">
                {page.commercialConfig.guaranteeConditions || block.body}
              </p>
            </div>
          </section>
        );

      case 'faq':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl bg-white border`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <h2 style={headingFontStyle} className="text-xl font-bold mb-4 text-center">
              {block.heading}
            </h2>
            {page.faqs.length === 0 ? (
              <p className="text-xs text-center opacity-70">
                Nenhuma pergunta frequente registada. Adicione perguntas reais no editor.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-black/10">
                {page.faqs.map((faq) => {
                  const isOpen = openFaqIds.includes(faq.id);
                  return (
                    <div key={faq.id} className="py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFaq(faq.id);
                        }}
                        className="w-full flex items-center justify-between gap-3 text-left font-semibold text-sm"
                      >
                        <span>{faq.question}</span>
                        <span className="material-symbols-outlined text-[18px] shrink-0">
                          {isOpen ? 'expand_less' : 'expand_more'}
                        </span>
                      </button>
                      {isOpen && (
                        <p className="text-xs md:text-sm opacity-80 mt-2 leading-relaxed">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'final-cta':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-7 rounded-2xl text-center`}
            style={{ backgroundColor: highlight }}
          >
            <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold">
              {block.heading}
            </h2>
            {block.subheading && (
              <p className="text-sm opacity-80 mt-2 max-w-lg mx-auto">{block.subheading}</p>
            )}
            <div className="mt-4">
              <a
                href={linkOf(block) || '#oferta'}
                target={linkOf(block) ? '_blank' : undefined}
                rel={linkOf(block) ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!linkOf(block)) e.preventDefault();
                  onSelectBlock?.(block.id);
                }}
                className="inline-flex items-center justify-center px-8 py-3.5 rounded-full font-bold text-sm md:text-base text-white"
                style={{ backgroundColor: accent }}
              >
                {block.ctaLabel || page.commercialConfig.primaryCtaText}
              </a>
            </div>
          </section>
        );

      case 'mechanism':
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-6 rounded-2xl text-center`}
            style={{ backgroundColor: highlight }}
          >
            {block.eyebrow && (
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                {block.eyebrow}
              </span>
            )}
            <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold mt-1">
              {block.heading}
            </h2>
            {block.body && <p className="text-sm md:text-base opacity-85 mt-3 leading-relaxed max-w-xl mx-auto">{block.body}</p>}
          </section>
        );

      case 'how-it-works':
        return (
          <section key={block.id} onClick={selectHandler} className={`${wrapClass} py-3`}>
            <h2 style={headingFontStyle} className="text-xl md:text-2xl font-bold text-center mb-4">
              {block.heading}
            </h2>
            <ol className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
              {(block.items || []).map((item, idx) => (
                <li key={idx} className="rounded-2xl p-4 bg-white border flex flex-col gap-2" style={{ borderColor: 'rgba(21,23,28,0.09)' }}>
                  <span className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: accent }}>
                    {idx + 1}
                  </span>
                  <p className="text-sm font-medium leading-snug">{item}</p>
                </li>
              ))}
            </ol>
          </section>
        );

      case 'custom-block':
      default:
        return (
          <section
            key={block.id}
            onClick={selectHandler}
            className={`${wrapClass} p-5 rounded-2xl bg-white border`}
            style={{ borderColor: 'rgba(21,23,28,0.1)' }}
          >
            <h3 style={headingFontStyle} className="text-lg font-bold">
              {block.heading || block.label}
            </h3>
            {block.body && <p className="text-sm opacity-80 mt-2">{block.body}</p>}
            {block.imageUrl && (
              <img
                src={block.imageUrl}
                alt={block.imageAlt || block.heading || 'Bloco personalizado'}
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-xl mt-3"
              />
            )}
          </section>
        );
    }
  };

  return (
    <div
      style={{ ...bodyFontStyle, backgroundColor: canvas, color: ink }}
      className={`rounded-xl border border-black/15 overflow-hidden shadow-inner transition-all mx-auto ${
        isMobile ? 'max-w-[390px]' : viewportMode === 'tablet' ? 'max-w-[768px]' : 'w-full'
      }`}
    >
      {/* Clean landing preview top bar */}
      <div
        className="px-4 py-2.5 border-b border-black/10 flex items-center justify-between text-xs"
        style={{ backgroundColor: isPremium ? '#15171C' : '#FFFFFF', color: isPremium ? '#F5F5F2' : ink }}
      >
        <span className="font-semibold truncate">{page.pageTitle}</span>
        <span className="opacity-65 shrink-0">
          {isMobile ? 'Preview Telemóvel' : viewportMode === 'tablet' ? 'Preview Tablet' : 'Preview Desktop'}
        </span>
      </div>

      <div className={`p-4 md:p-6 flex flex-col ${blockGap}`}>
        {page.blocks.map((b) => {
          const el = renderBlock(b);
          if (!el || !b.needsWriting || !onSelectBlock) return el;
          return (
            <div key={b.id} className="relative">
              {el}
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#FFF4D6] text-[#7A5200] border border-[#E8C56A] pointer-events-none">
                Por escrever
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
