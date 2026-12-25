import { memo, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SLIDER_ITEMS } from '../data/lotteryData';
import { useLanguage } from '../i18n/LanguageContext';

const AUTO_SLIDE_INTERVAL_MS = 3000;

export const ImageSlider = memo(function ImageSlider() {
  const { language, t } = useLanguage();

  // If multiple slides are configured for the active language, rotate through those;
  // otherwise rotate through all available original slides starting with the active language's slide.
  const activeSlides = useMemo(() => {
    const languageSpecific = SLIDER_ITEMS.filter(
      (item) => item.language === language,
    );
    if (languageSpecific.length > 1) {
      return languageSpecific;
    }
    const startIndex = SLIDER_ITEMS.findIndex(
      (item) => item.language === language,
    );
    if (startIndex <= 0) {
      return SLIDER_ITEMS;
    }
    return [
      ...SLIDER_ITEMS.slice(startIndex),
      ...SLIDER_ITEMS.slice(0, startIndex),
    ];
  }, [language]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const slideCount = activeSlides.length;

  // Immediately show the selected language's starting slide and restart the 3-second timer
  useEffect(() => {
    setActiveIndex(0);
    setTimerResetKey((prev) => prev + 1);
  }, [language]);

  // Continuous automatic 3-second sliding across all languages with strict interval cleanup
  useEffect(() => {
    if (slideCount <= 1) {
      return;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [slideCount, timerResetKey]);

  const goToPrevious = () => {
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
    setTimerResetKey((prev) => prev + 1);
  };

  const goToNext = () => {
    setActiveIndex((prev) => (prev + 1) % slideCount);
    setTimerResetKey((prev) => prev + 1);
  };

  const goToSlide = (idx: number) => {
    setActiveIndex(idx);
    setTimerResetKey((prev) => prev + 1);
  };

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section
      aria-label={t.slider.sectionAriaLabel}
      className="w-full bg-[#0A192F]"
    >
      <div className="mx-auto max-w-6xl px-0 sm:px-6 sm:py-6">
        <div className="relative overflow-hidden sm:rounded-2xl border-y sm:border border-white/10 bg-[#0A192F] shadow-xl">
          {/* Exact 16:9 track guarantees original aspect ratio without cropping or distortion */}
          <div className="aspect-[16/9] w-full overflow-hidden">
            <div
              className="flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
              style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
            >
              {activeSlides.map((slide) => (
                <div
                  key={slide.id}
                  className="relative h-full w-full shrink-0 bg-[#0A192F]"
                >
                  {!failedImages[slide.id] ? (
                    <img
                      src={slide.imageSrc}
                      alt={slide.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError(slide.id)}
                      className="h-full w-full object-contain bg-[#0A192F]"
                    />
                  ) : (
                    <div
                      className="h-full w-full bg-gradient-to-br from-[#0A192F] via-[#122B50] to-[#0A192F]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Previous / Next controls */}
          <button
            type="button"
            onClick={goToPrevious}
            aria-label={t.slider.previousSlideAriaLabel}
            className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#0A192F]/65 text-white backdrop-blur-sm transition-colors duration-150 hover:bg-[#0A192F]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] sm:left-3 sm:h-11 sm:w-11"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={goToNext}
            aria-label={t.slider.nextSlideAriaLabel}
            className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#0A192F]/65 text-white backdrop-blur-sm transition-colors duration-150 hover:bg-[#0A192F]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] sm:right-3 sm:h-11 sm:w-11"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Slide indicators positioned cleanly below the image so banner content stays unobstructed */}
        <div
          className="flex items-center justify-center gap-2 py-2.5 sm:pt-3 sm:pb-0"
          role="tablist"
          aria-label={t.slider.tablistAriaLabel}
        >
          {activeSlides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={t.slider.slideDotAriaLabel(idx + 1)}
                onClick={() => goToSlide(idx)}
                className="flex h-6 items-center justify-center px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169]"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-7 bg-[#E5C169]'
                      : 'w-2 bg-white/40 hover:bg-white/75'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
});
