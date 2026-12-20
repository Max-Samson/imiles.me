'use client';

import { type AnimationPlaybackControls, animate } from 'motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Locale, useTranslations } from '@/lib/i18n';
import LineSidebar from '@/registry/react-bits/line-sidebar';

interface SearchItem {
  title: string;
  description: string;
  href: string;
}

export default function HomeInteractions({ lang, items }: { lang: Locale; items: SearchItem[] }) {
  const { t } = useTranslations(lang);
  const [active, setActive] = useState('hero-section');
  const [query, setQuery] = useState('');

  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const isZh = lang === 'zh';
  const sections = useMemo(
    () => [
      ['hero-section', isZh ? 'Ming' : 'Miles'],
      ['projects-section', isZh ? '工程作品' : 'Projects'],
      ['experience-section', isZh ? '我的航线🛩️' : 'Journey🛩️'],
      ['blog-section', isZh ? '深度长文' : 'Essays'],
      ['tech-section', isZh ? '技术矩阵' : 'Tech Stack'],
      ['garden-section', isZh ? '数字花园' : 'Garden'],
    ],
    [isZh],
  );
  const sectionLinks = useMemo(
    () => sections.map(([id, label]) => ({ label, href: `#${id}` })),
    [sections],
  );

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.home-page section[id]'));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-30% 0px -60% 0px', threshold: 0 },
    );
    for (const element of elements) observer.observe(element);
    const keydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else {
          dialog.current?.showModal();
          searchInput.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', keydown);
    };
  }, []);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const cleanups: (() => void)[] = [];
    const controls = new Set<AnimationPlaybackControls>();
    const reveal = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, index) => {
          if (!entry.isIntersecting) return;
          if (!preference.matches) {
            const element = entry.target as HTMLElement;
            const slide = element.dataset.homeReveal === 'slide';
            const keyframes = slide ? { y: [24, 0] } : { opacity: [0, 1], y: [24, 0] };
            controls.add(
              animate(element, keyframes, { duration: 0.55, delay: slide ? 0 : index * 0.08 }),
            );
          }
          reveal.unobserve(entry.target);
        });
      },
      { threshold: 0.1 },
    );

    const revealStart = window.innerHeight * 0.85;
    for (const element of Array.from(
      document.querySelectorAll<HTMLElement>('[data-home-reveal]'),
    )) {
      const shouldReveal =
        !preference.matches && element.getBoundingClientRect().top >= revealStart;
      if (element.dataset.homeReveal !== 'slide') {
        element.style.opacity = shouldReveal ? '0' : '1';
      }
      element.style.transform = shouldReveal ? 'translateY(24px)' : 'none';
      if (shouldReveal) reveal.observe(element);
    }

    if (finePointer.matches && !preference.matches) {
      for (const element of Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic]'))) {
        let rafId = 0;
        let cachedRect: DOMRect | null = null;
        const getRect = () => {
          if (!cachedRect) cachedRect = element.getBoundingClientRect();
          return cachedRect;
        };
        const move = (event: MouseEvent) => {
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            const rect = getRect();
            const x = (event.clientX - (rect.left + rect.width / 2)) * 0.2;
            const y = (event.clientY - (rect.top + rect.height / 2)) * 0.2;
            element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          });
        };
        const leave = () => {
          cancelAnimationFrame(rafId);
          cachedRect = null;
          element.style.transform = 'translate3d(0, 0, 0)';
        };
        element.addEventListener('mousemove', move, { passive: true });
        element.addEventListener('mouseleave', leave, { passive: true });
        cleanups.push(() => {
          cancelAnimationFrame(rafId);
          element.removeEventListener('mousemove', move);
          element.removeEventListener('mouseleave', leave);
        });
      }
    }

    return () => {
      reveal.disconnect();
      controls.forEach((control) => {
        control.stop();
      });
      cleanups.forEach((cleanup) => {
        cleanup();
      });
    };
  }, []);

  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const results = items.filter((item) =>
    terms.every((term) => `${item.title} ${item.description}`.toLocaleLowerCase().includes(term)),
  );
  const activeIndex = sections.findIndex(([id]) => id === active);

  return (
    <>
      <div className="home-section-nav fixed left-1 xl:left-6 top-1/2 -translate-y-1/2 z-30 select-none hidden md:flex">
        <LineSidebar
          ariaLabel={t('HomeNavigation')}
          items={sectionLinks}
          activeIndex={activeIndex >= 0 ? activeIndex : 0}
          hoverToRevealText={true}
          accentColor="var(--line-sidebar-accent)"
          textColor="var(--line-sidebar-text)"
          markerColor="var(--line-sidebar-marker)"
          showMarker={true}
          proximityRadius={100}
          maxShift={8}
          falloff="smooth"
          markerLength={24}
          markerGap={0}
          tickScale={0.5}
          scaleTick={true}
          itemGap={20}
          fontSize={1.1}
          smoothing={100}
        />
      </div>
      <dialog ref={dialog} className="home-search-dialog" aria-labelledby="home-search-title">
        <div className="home-search-heading">
          <h2 id="home-search-title">{t('HomeSearch')}</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            {t('HomeClose')} · Esc
          </button>
        </div>
        <input
          ref={searchInput}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('HomeSearch')}
          placeholder={t('HomeSearch')}
        />
        <ul>
          {results.map((item) => (
            <li key={item.href}>
              <a href={item.href}>
                {item.title}
                <small>{item.description}</small>
              </a>
            </li>
          ))}
        </ul>
        {results.length === 0 && <output>{t('HomeSearchEmpty')}</output>}
      </dialog>
    </>
  );
}
