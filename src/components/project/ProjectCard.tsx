'use client';

import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  FolderCode,
  Monitor,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import StatusBadge from '@/components/common/StatusBadge';
import { MacOSFolder } from '@/components/ui/macos-folder';
import { getProjectCategory, type Project } from '@/data/projects';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { type Locale, localizePathname, useTranslations } from '@/lib/i18n';

const TOUCH_OPEN_EVENT = 'macos-folder-touch-open';
const TOUCH_NAV_DELAY_MS = 240;

interface ProjectCardProps {
  project: Project;
  index: number;
  lang?: Locale;
}

const categoryEmblems = {
  desktop: Monitor,
  桌面应用: Monitor,
  dshplugin: BarChart3,
  'DSH 插件': BarChart3,
  web: Bot,
  'Web 应用': Bot,
  'ui-component': Sparkles,
  'UI 组件': Sparkles,
} as const;

function LiveParticlePreview() {
  const dots = [
    { left: '18%', top: '28%', size: 4, opacity: 0.45 },
    { left: '34%', top: '58%', size: 6, opacity: 0.7 },
    { left: '48%', top: '34%', size: 8, opacity: 0.95 },
    { left: '63%', top: '64%', size: 5, opacity: 0.6 },
    { left: '76%', top: '30%', size: 7, opacity: 0.85 },
    { left: '28%', top: '72%', size: 3, opacity: 0.35 },
    { left: '82%', top: '68%', size: 4, opacity: 0.45 },
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-slate-950 p-2.5 text-sky-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_38%,rgba(56,189,248,0.28),transparent_65%)]" />
      {dots.map((dot) => (
        <span
          key={`${dot.left}-${dot.top}`}
          style={{
            left: dot.left,
            top: dot.top,
            width: `${dot.size}px`,
            height: `${dot.size}px`,
            opacity: dot.opacity,
          }}
          className="absolute rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.8)]"
        />
      ))}
      <div className="relative flex items-center justify-between text-[9px] font-mono text-sky-200/80">
        <span>Canvas 2D</span>
        <span className="rounded bg-sky-400/20 px-1 py-0.5 text-[8px] text-sky-200">Live</span>
      </div>
      <div className="relative rounded bg-white/8 px-1.5 py-1 font-mono text-[8px] text-sky-100/90 backdrop-blur-xs">
        scale = fov / (fov + pd + sin(θ))
      </div>
    </div>
  );
}

/**
 * macOS Finder-inspired project showcase card with interactive folder preview sheets,
 * single-tap delayed navigation preview on touch devices, and an accessible stretched link.
 */
export default function ProjectCard({ project, index, lang = 'en' }: ProjectCardProps) {
  const { t } = useTranslations(lang);
  const reducedMotion = useReducedMotion();
  const [isTouchOpen, setIsTouchOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const lastPointerTypeRef = useRef('');
  const navTimerRef = useRef<number | null>(null);
  const detailHref = localizePathname(`/projects/${project.slug}`, lang);
  const primaryHref = project.hasDetailPage ? detailHref : project.githubUrl;
  const categoryLabel = getProjectCategory(project.category, lang);

  const clearNavTimer = useCallback(() => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onAnotherOpen = (event: Event) => {
      const activeSlug = (event as CustomEvent<string>).detail;
      if (activeSlug !== project.slug) {
        clearNavTimer();
        setIsTouchOpen(false);
      }
    };
    const onPageShow = () => {
      clearNavTimer();
      setIsTouchOpen(false);
    };
    window.addEventListener(TOUCH_OPEN_EVENT, onAnotherOpen);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      clearNavTimer();
      window.removeEventListener(TOUCH_OPEN_EVENT, onAnotherOpen);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [project.slug, clearNavTimer]);

  useEffect(() => {
    if (!isTouchOpen) return;
    const onOutsidePointerDown = (event: globalThis.PointerEvent) => {
      if (!cardRef.current?.contains(event.target as Node)) {
        clearNavTimer();
        setIsTouchOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown);
  }, [isTouchOpen, clearNavTimer]);

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    lastPointerTypeRef.current = event.pointerType;
  };

  const handlePrimaryClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const pointerType = lastPointerTypeRef.current;
    lastPointerTypeRef.current = '';

    if (
      reducedMotion ||
      !project.hasDetailPage ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const isTouchTap =
      pointerType === 'touch' ||
      (event.detail > 0 &&
        typeof window !== 'undefined' &&
        window.matchMedia('(hover: none), (pointer: coarse)').matches);

    if (!isTouchTap) return;

    if (isTouchOpen) {
      clearNavTimer();
      return;
    }

    event.preventDefault();
    setIsTouchOpen(true);
    window.dispatchEvent(new CustomEvent(TOUCH_OPEN_EVENT, { detail: project.slug }));
    navTimerRef.current = window.setTimeout(() => {
      navTimerRef.current = null;
      window.location.assign(primaryHref);
    }, TOUCH_NAV_DELAY_MS);
  };

  const previewImageSrc =
    project.coverImage ??
    (project.demo?.kind === 'image' ? project.demo.images[0]?.src : undefined);
  const EmblemIcon =
    categoryEmblems[project.category as keyof typeof categoryEmblems] ?? FolderCode;

  return (
    <motion.article
      ref={cardRef}
      data-touch-open={isTouchOpen ? 'true' : undefined}
      onPointerDown={handlePointerDown}
      className="project-folder-card group flex flex-col items-center rounded-2xl border border-transparent p-2 transition-[transform,background-color,border-color,box-shadow] duration-200 active:scale-[0.98] sm:p-5 sm:active:scale-100"
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={reducedMotion ? undefined : { duration: 0.35, delay: index * 0.05 }}
    >
      <div className="w-full pt-3 pb-0.5 sm:pt-8 sm:pb-1">
        <MacOSFolder
          className="max-w-[134px] sm:max-w-[216px]"
          reducedMotion={reducedMotion}
          previewImage={previewImageSrc ? { src: previewImageSrc } : undefined}
          previewFallback={<LiveParticlePreview />}
          emblem={
            <EmblemIcon className="h-7 w-7 sm:h-10 sm:w-10" strokeWidth={1.65} aria-hidden="true" />
          }
          cornerBadge={
            categoryLabel ? (
              <span className="hidden items-center gap-1 rounded-full border border-white/30 bg-white/24 px-2 py-0.5 text-[10px] font-medium tracking-wide text-sky-950/82 backdrop-blur-xs sm:inline-flex dark:border-sky-200/18 dark:bg-sky-950/38 dark:text-sky-100/88">
                {categoryLabel}
              </span>
            ) : null
          }
          leftSheetContent={
            <div className="flex h-full flex-col justify-between text-[9px] text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1 font-mono font-semibold text-sky-700 dark:text-sky-300">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                <span>Stack</span>
              </div>
              <div className="space-y-1">
                {project.tech.slice(0, 3).map((tech) => (
                  <div
                    key={tech.name}
                    className="truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[8px] dark:bg-slate-800"
                  >
                    {tech.name}
                  </div>
                ))}
              </div>
            </div>
          }
          rightSheetContent={
            <div className="flex h-full flex-col justify-between text-[9px] text-slate-600 dark:text-slate-300">
              <div className="font-mono font-semibold text-sky-700 dark:text-sky-300">
                {project.role
                  ? t(
                      project.role === 'maintainer'
                        ? 'ProjectRoleMaintainer'
                        : 'ProjectRoleContributor',
                    )
                  : t(project.status === 'completed' ? 'HomeCompleted' : 'HomeActive')}
              </div>
              <div className="space-y-1">
                {(project.highlights ?? project.features.map((f) => f.title))
                  .slice(0, 2)
                  .map((item) => (
                    <div
                      key={item}
                      className="truncate rounded bg-sky-50 px-1.5 py-0.5 text-[8px] text-sky-900 dark:bg-sky-950/60 dark:text-sky-200"
                    >
                      {item}
                    </div>
                  ))}
              </div>
            </div>
          }
        />
      </div>

      {/* Finder-style folder label + concise summary */}
      <h2 className="mt-2 text-center text-sm font-semibold tracking-tight text-foreground sm:mt-3 sm:text-base">
        <a
          href={primaryHref}
          target={project.hasDetailPage ? undefined : '_blank'}
          rel={project.hasDetailPage ? undefined : 'noopener noreferrer'}
          onClick={handlePrimaryClick}
          className="card-link inline-flex max-w-full items-center justify-center gap-1 rounded-md px-2 py-0.5 transition-colors focus-visible:outline-none sm:px-2.5"
        >
          <span className="truncate sm:whitespace-normal">{project.title}</span>
          {project.hasDetailPage ? (
            <ArrowRight
              className={
                isTouchOpen
                  ? 'inline-block h-3.5 w-3.5 shrink-0 translate-x-0 opacity-90 transition-all'
                  : 'hidden h-3.5 w-3.5 shrink-0 -translate-x-0.5 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-80 group-has-[a.card-link:focus-visible]:translate-x-0 group-has-[a.card-link:focus-visible]:opacity-80 sm:inline-block'
              }
              aria-hidden="true"
            />
          ) : (
            <ArrowUpRight
              className={
                isTouchOpen
                  ? 'inline-block h-3.5 w-3.5 shrink-0 opacity-90 transition-all'
                  : 'hidden h-3.5 w-3.5 shrink-0 opacity-0 transition-all group-hover:opacity-80 group-has-[a.card-link:focus-visible]:opacity-80 sm:inline-block'
              }
              aria-hidden="true"
            />
          )}
        </a>
      </h2>

      <p className="mt-1 line-clamp-2 text-center text-[11px] leading-snug text-muted-foreground sm:mt-1.5 sm:max-w-[34ch] sm:text-[13px] sm:leading-relaxed">
        {project.tagline}
      </p>

      {/* Compact status/role and tech pills */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1 sm:mt-3 sm:gap-1.5">
        {project.role ? (
          <span className="whitespace-nowrap rounded-full border border-border bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground sm:px-2.5 sm:text-[11px]">
            {t(project.role === 'maintainer' ? 'ProjectRoleMaintainer' : 'ProjectRoleContributor')}
          </span>
        ) : (
          <StatusBadge
            status={project.status}
            lang={lang}
            className="whitespace-nowrap bg-background/80 px-2 py-0.5 text-[10px] sm:px-2.5 sm:text-[11px]"
          />
        )}
        {project.tech.slice(0, 3).map((tech, techIndex) => (
          <span
            key={tech.name}
            className={`tech-badge whitespace-nowrap bg-background/60 text-[10px] sm:text-[11px] ${
              techIndex > 0 || project.role ? 'hidden sm:inline-flex' : ''
            }`}
          >
            {tech.name}
          </span>
        ))}
        {project.tech.length > 3 && (
          <span className="tech-badge hidden bg-background/60 text-[11px] sm:inline-flex">
            +{project.tech.length - 3}
          </span>
        )}
      </div>
    </motion.article>
  );
}
