import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { STUDIO_IMAGES } from '../data/seedData';
import { Link } from '../lib/router';

const SLIDE_IMAGES = {
  hero: STUDIO_IMAGES.hero,
  varanasi: STUDIO_IMAGES.varanasiLoom,
  pottery: STUDIO_IMAGES.nizamabadClay,
  chikankari: STUDIO_IMAGES.lucknowChikankari,
  brass: STUDIO_IMAGES.artisanHands,
} as const;

const AUTOPLAY_INTERVAL_MS = 6000;

export function HeroCarousel() {
  const { t } = useLanguage();
  const slides = t.heroSlides;
  const total = slides.length;

  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const goNext = useCallback(() => {
    setIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    setIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (userPaused || hoverPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(goNext, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [userPaused, hoverPaused, goNext]);

  const handleTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX;
    if (typeof endX === 'number') {
      const delta = endX - touchStartX.current;
      if (delta > 50) goPrev();
      else if (delta < -50) goNext();
    }
    touchStartX.current = null;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured heritage stories"
      className="relative w-full bg-[#FAF7F1] border-b border-[#DDD2C0] overflow-hidden"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setHoverPaused(true)}
      onBlurCapture={() => setHoverPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative overflow-hidden">
        {/* Horizontal sliding track */}
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((slide, slideIdx) => {
            const isActive = slideIdx === index;
            return (
              <div
                key={slide.title}
                aria-hidden={!isActive}
                className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                <div className="lg:col-span-5 px-5 py-8 sm:px-10 sm:py-12 lg:pl-[max(2.5rem,calc((100vw-80rem)/2+1.5rem))] lg:pr-12 flex flex-col justify-center bg-[#FAF7F1]">
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9E4B32] mb-3">
                    {slide.kicker}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-semibold text-[#1F1B18] leading-[1.08] tracking-tight [text-wrap:balance]">
                    {slide.title}
                  </h1>
                  <p className="mt-4 text-[15px] sm:text-base text-[#635A50] leading-relaxed max-w-md">
                    {slide.subtitle}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-4 sm:gap-5">
                    <Link
                      to={slide.ctaTo}
                      tabIndex={isActive ? 0 : -1}
                      className="min-h-[48px] px-6 py-2.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm tracking-wide font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
                    >
                      <span>{slide.cta}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to={slide.secondaryTo}
                      tabIndex={isActive ? 0 : -1}
                      className="min-h-[44px] py-2 text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] inline-flex items-center justify-center whitespace-nowrap transition-colors"
                    >
                      {slide.secondaryLabel}
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-[#ECE4D6] relative min-h-[240px] sm:min-h-[360px] lg:min-h-[480px]">
                  <img
                    src={SLIDE_IMAGES[slide.imageKey]}
                    alt={slide.title}
                    width={1200}
                    height={750}
                    referrerPolicy="no-referrer"
                    loading={slideIdx === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    fetchPriority={slideIdx === 0 ? 'high' : 'auto'}
                    className="w-full h-full object-cover aspect-[16/10] lg:aspect-auto"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Minimal hairline arrow controls */}
        <button
          type="button"
          onClick={goPrev}
          aria-label={t.heroPrevAria}
          className="hidden sm:inline-flex absolute left-4 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#FAF7F1]/90 hover:bg-[#FAF7F1] text-[#1F1B18] border border-[#DDD2C0] items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852]"
        >
          <ChevronLeft className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label={t.heroNextAria}
          className="hidden sm:inline-flex absolute right-4 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#FAF7F1]/90 hover:bg-[#FAF7F1] text-[#1F1B18] border border-[#DDD2C0] items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852]"
        >
          <ChevronRight className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
        </button>

        {/* Bottom Hairline Controls: Marigold active focal dash + Pause/Play */}
        <div className="border-t border-[#DDD2C0] bg-[#FAF7F1]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1" role="tablist" aria-label="Banner slides">
              {slides.map((slide, slideIdx) => {
                const active = slideIdx === index;
                return (
                  <button
                    key={slide.kicker}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`${t.heroSlideAria} ${slideIdx + 1}: ${slide.title}`}
                    onClick={() => setIndex(slideIdx)}
                    className="min-h-[40px] px-1.5 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E2852]"
                  >
                    <span
                      className={`block h-[3px] transition-all duration-300 ${
                        active ? 'w-8 bg-[#E09F24]' : 'w-4 bg-[#DDD2C0] hover:bg-[#9A7434]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setUserPaused((prev) => !prev)}
              aria-label={userPaused ? t.heroPlayAria : t.heroPauseAria}
              className="min-h-[40px] px-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#635A50] hover:text-[#1E2852] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E2852]"
            >
              {userPaused ? (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="tabular-nums tracking-wider">
                {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
