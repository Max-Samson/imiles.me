'use client';

import { ArrowUpRight, LayoutGrid, ListTree, Rss, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EssayKind } from '@/components/article/essayTopic';
import { type ManuscriptIcon, ManuscriptStack } from '@/components/ui/manuscript-stack';
import type { Locale } from '@/lib/i18n';
import './blog-archive.css';

export interface ArchiveBlogPost {
  id: string;
  title: string;
  description: string;
  href: string;
  pubDateIso: string;
  updatedDateIso?: string;
  readTimeLabel: string;
  tags: string[];
  topic: EssayKind;
  noteLink?: string;
}

type CategoryKey = 'all' | 'ai' | 'fullstack' | 'frontend' | 'seo' | 'essay';
type ViewMode = 'timeline' | 'grid';

const COVERS: Record<
  EssayKind,
  { icon: ManuscriptIcon; label: string; light: string; dark: string }
> = {
  design: { icon: 'lucide:panels-top-left', label: 'Design', light: '#327ea3', dark: '#86caea' },
  stack: { icon: 'lucide:layers', label: 'Stack', light: '#397c66', dark: '#86c6ad' },
  search: { icon: 'lucide:scan-search', label: 'Search', light: '#ad603d', dark: '#e7af88' },
  profile: { icon: 'lucide:user-round', label: 'Profile', light: '#8165a0', dark: '#c5afe3' },
  flow: { icon: 'lucide:workflow', label: 'Flow', light: '#4469a1', dark: '#a8c9ed' },
  book: { icon: 'lucide:book-open', label: 'Notes', light: '#846337', dark: '#d9bc8e' },
};

const TAG_ICONS: [RegExp, ManuscriptIcon][] = [
  [/^(ai|llm|ai agent|agent|machine learning|人工智能|大模型)$/i, 'lucide:brain-circuit'],
  [/^(sql|database|d1|postgresql|mysql|drizzle|数据库)$/i, 'lucide:database'],
  [/^(cloudflare|cloud|workers|edge|aws|deploy|云计算|部署)$/i, 'lucide:cloud'],
  [/^(cli|shell|terminal|终端)$/i, 'lucide:terminal'],
  [/^(queue|sse|workflow|pipeline|编排)$/i, 'lucide:workflow'],
  [/^(seo|geo|aeo|google search|search)$/i, 'lucide:scan-search'],
  [/^(design|ui|ux|open design|next\.js|react|vue|astro|nuxt|typescript)$/i, 'lucide:code-xml'],
];

const MONTHS_ZH = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
];
const MONTHS_EN = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

function classifyPost(post: ArchiveBlogPost): Exclude<CategoryKey, 'all'> {
  const hay = `${post.title} ${post.tags.join(' ')}`.toLowerCase();
  if (/\b(seo|geo|aeo|search)\b|搜索引擎/.test(hay)) return 'seo';
  if (/\b(ai|llm|mcp|agent|sse|queue)\b|智能体|后训练|大模型|初稿/.test(hay)) return 'ai';
  if (/\b(design|ui|ux|three\.js|webgl|animation|next\.js)\b|原型|界面|视觉/.test(hay))
    return 'frontend';
  if (
    /\b(astro|nuxt|cloudflare|d1|kv|go|wails|sqlite|fullstack|deploy|vue|react|ci)\b|全栈|部署/.test(
      hay,
    )
  )
    return 'fullstack';
  return 'essay';
}

function pickIcon(post: ArchiveBlogPost): ManuscriptIcon {
  if (post.topic === 'profile' || post.topic === 'search' || post.topic === 'flow') {
    return COVERS[post.topic].icon;
  }
  const matchedTag = TAG_ICONS.find(
    ([pattern]) => post.tags.some((tag) => pattern.test(tag)) || pattern.test(post.title),
  );
  return matchedTag?.[1] ?? COVERS[post.topic].icon;
}

function formatMonthDay(iso: string) {
  return iso.slice(5, 10).replace('-', '.');
}

function parseYearMonth(iso: string) {
  const [year, monthStr, day] = iso.split('-');
  const monthIndex = Math.max(0, Math.min(11, Number.parseInt(monthStr ?? '1', 10) - 1));
  return {
    year: year ?? '2026',
    monthIndex,
    monthZh: MONTHS_ZH[monthIndex] ?? '一月',
    monthEn: MONTHS_EN[monthIndex] ?? 'JAN',
    day: day ?? '01',
  };
}

function handleRulerMove(event: React.PointerEvent<HTMLParagraphElement>) {
  if (event.pointerType === 'touch') return;
  const el = event.currentTarget;
  const height = Number.parseFloat(getComputedStyle(el).lineHeight);
  if (!height || Number.isNaN(height)) return;
  const box = el.getBoundingClientRect();
  const line = Math.floor((event.clientY - box.top) / height);
  const row = Math.max(0, Math.min(line, Math.max(0, Math.round(box.height / height) - 1)));
  if (el.dataset.row === String(row)) return;
  el.style.setProperty('--row', String(row));
  el.dataset.row = String(row);
}

function clearRuler(event: React.PointerEvent<HTMLParagraphElement>) {
  delete event.currentTarget.dataset.row;
}

function TimelinePostRow({
  post,
  number,
  updatedLabel,
  noteLinkLabel,
}: {
  post: ArchiveBlogPost;
  number?: number;
  updatedLabel: string;
  noteLinkLabel: string;
}) {
  const cover = COVERS[post.topic];
  return (
    <article
      className="archive-post-row"
      style={
        {
          '--day-ink': cover.light,
          '--night-ink': cover.dark,
        } as React.CSSProperties
      }
    >
      <div className="archive-row-date">
        <time className="archive-row-day" dateTime={post.pubDateIso}>
          {formatMonthDay(post.pubDateIso)}
        </time>
        <span className="archive-row-read">{post.readTimeLabel}</span>
        {post.updatedDateIso && (
          <span className="archive-row-updated">
            {updatedLabel} {formatMonthDay(post.updatedDateIso)}
          </span>
        )}
      </div>

      <div className="archive-row-body">
        <h3 className="archive-row-title">
          <a href={post.href}>
            {post.title}
            <span className="archive-title-arrow" aria-hidden="true">
              ↗
            </span>
          </a>
        </h3>
        {post.description && (
          <p
            className="archive-row-summary archive-ruler"
            onPointerEnter={handleRulerMove}
            onPointerMove={handleRulerMove}
            onPointerLeave={clearRuler}
            onPointerCancel={clearRuler}
          >
            {post.description}
          </p>
        )}
        <div className="archive-row-meta">
          <div className="archive-tags">
            {post.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="archive-tag">
                #{tag}
              </span>
            ))}
            {post.tags.length > 3 && (
              <span className="archive-tag archive-tag-more">+{post.tags.length - 3}</span>
            )}
          </div>
          {post.noteLink && (
            <a
              href={post.noteLink}
              target="_blank"
              rel="noopener noreferrer"
              className="archive-ext-link"
              aria-label={`${post.title} ${noteLinkLabel}`}
            >
              {noteLinkLabel} <ArrowUpRight size={12} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      <div className="archive-row-cover" aria-hidden="true">
        <ManuscriptStack
          title={cover.label}
          number={number}
          icon={pickIcon(post)}
          accentColor="var(--ink)"
          variant="compact"
        />
      </div>
    </article>
  );
}

export default function BlogArchive({
  posts,
  lang,
  title,
  description,
  eyebrow,
  rssLabel,
  updatedLabel,
  noteLinkLabel,
}: {
  posts: ArchiveBlogPost[];
  lang: Locale;
  title: string;
  description: string;
  eyebrow: string;
  rssLabel: string;
  updatedLabel: string;
  noteLinkLabel: string;
}) {
  const isZh = lang === 'zh';
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all');
  const [query, setQuery] = useState('');

  const categories = useMemo(() => {
    const defs: { key: CategoryKey; label: string }[] = [
      { key: 'all', label: isZh ? '全部' : 'All' },
      { key: 'ai', label: isZh ? 'AI & Agent' : 'AI & Agents' },
      { key: 'fullstack', label: isZh ? '全栈 & 边缘' : 'Full-Stack & Edge' },
      { key: 'frontend', label: isZh ? '前端 & 设计' : 'Frontend & Design' },
      { key: 'seo', label: isZh ? 'SEO & 工程思考' : 'SEO & Engineering' },
      { key: 'essay', label: isZh ? '随笔 & 简介' : 'Essays & Intro' },
    ];
    return defs
      .map((def) => ({
        ...def,
        count:
          def.key === 'all'
            ? posts.length
            : posts.filter((post) => classifyPost(post) === def.key).length,
      }))
      .filter((item) => item.key === 'all' || item.count > 0);
  }, [isZh, posts]);

  const filteredPosts = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return posts.filter((post) => {
      if (activeCategory !== 'all' && classifyPost(post) !== activeCategory) return false;
      if (terms.length === 0) return true;
      const haystack = `${post.title} ${post.description} ${post.tags.join(' ')}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [activeCategory, posts, query]);

  const showFeatured = activeCategory === 'all' && query.trim() === '' && filteredPosts.length > 3;
  const featuredPost = showFeatured ? filteredPosts[0] : undefined;
  const archivePosts = useMemo(
    () => (featuredPost ? filteredPosts.slice(1) : filteredPosts),
    [featuredPost, filteredPosts],
  );

  const yearGroups = useMemo(() => {
    const map = new Map<string, ArchiveBlogPost[]>();
    for (const post of archivePosts) {
      const year = parseYearMonth(post.pubDateIso).year;
      const list = map.get(year) ?? [];
      list.push(post);
      map.set(year, list);
    }

    return Array.from(map.entries()).map(([year, groupPosts]) => {
      const showMonths = groupPosts.length >= 5;
      const monthMap = new Map<number, ArchiveBlogPost[]>();
      for (const post of groupPosts) {
        const { monthIndex } = parseYearMonth(post.pubDateIso);
        const list = monthMap.get(monthIndex) ?? [];
        list.push(post);
        monthMap.set(monthIndex, list);
      }

      const months = Array.from(monthMap.entries()).map(([monthIndex, monthPosts]) => ({
        monthIndex,
        monthZh: MONTHS_ZH[monthIndex] ?? '',
        monthEn: MONTHS_EN[monthIndex] ?? '',
        posts: monthPosts,
      }));

      return { year, posts: groupPosts, showMonths, months };
    });
  }, [archivePosts]);

  const numberById = useMemo(() => {
    const m = new Map<string, number>();
    for (const [idx, p] of filteredPosts.entries()) {
      m.set(p.id, idx + 1);
    }
    return m;
  }, [filteredPosts]);

  const featuredDate = featuredPost ? parseYearMonth(featuredPost.pubDateIso) : null;
  const featuredCover = featuredPost ? COVERS[featuredPost.topic] : null;
  const showToolbar = posts.length > 2;

  return (
    <div className="blog-archive">
      <header className="archive-head">
        <div className="archive-head-copy">
          <p className="archive-kicker">{eyebrow}</p>
          <h1 className="mb-2 text-4xl font-bold tracking-tight text-foreground/95">{title}</h1>
          <p className="text-muted-foreground leading-relaxed">{description}</p>
        </div>

        <div className="archive-head-meta">
          <span className="archive-stat-pill" aria-live="polite">
            {isZh
              ? `共 ${filteredPosts.length} 篇`
              : `${filteredPosts.length} ${filteredPosts.length === 1 ? 'essay' : 'essays'}`}
          </span>
          <a href="/rss.xml" target="_blank" rel="noopener noreferrer" className="archive-rss-link">
            <Rss size={13} aria-hidden="true" />
            <span>{rssLabel}</span>
          </a>
        </div>
      </header>

      {showToolbar && (
        <div className="archive-toolbar">
          <fieldset
            className="archive-filters"
            aria-label={isZh ? '按主题筛选文章' : 'Filter essays by topic'}
          >
            {categories.map((cat) => (
              <button
                key={cat.key}
                type="button"
                className="archive-filter-chip"
                aria-pressed={activeCategory === cat.key}
                onClick={() => setActiveCategory(cat.key)}
              >
                <span>{cat.label}</span>
                <span className="archive-filter-count">{cat.count}</span>
              </button>
            ))}
          </fieldset>

          <div className="archive-controls">
            <div className="archive-search-wrap">
              <Search size={14} className="archive-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="archive-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) setQuery('');
                }}
                placeholder={isZh ? '搜索标题或标签…' : 'Search essays…'}
                aria-label={isZh ? '搜索博客文章' : 'Search blog essays'}
              />
              {query && (
                <button
                  type="button"
                  className="archive-search-clear"
                  aria-label={isZh ? '清空搜索关键词' : 'Clear search'}
                  onClick={() => setQuery('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            <fieldset
              className="archive-view-toggle"
              aria-label={isZh ? '切换视图排版' : 'Switch layout mode'}
            >
              <button
                type="button"
                aria-pressed={viewMode === 'timeline'}
                onClick={() => setViewMode('timeline')}
              >
                <ListTree size={14} aria-hidden="true" />
                <span>{isZh ? '时间线' : 'Timeline'}</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={14} aria-hidden="true" />
                <span>{isZh ? '网格' : 'Grid'}</span>
              </button>
            </fieldset>
          </div>
        </div>
      )}

      {featuredPost && featuredDate && featuredCover && (
        <article
          className="archive-featured"
          style={
            {
              '--day-ink': featuredCover.light,
              '--night-ink': featuredCover.dark,
            } as React.CSSProperties
          }
        >
          <div className="archive-featured-date" aria-hidden="true">
            <span className="archive-featured-day">{featuredDate.day}</span>
            <span className="archive-featured-month">
              {featuredDate.monthEn} {featuredDate.year}
            </span>
          </div>

          <div className="archive-featured-body">
            <p className="archive-featured-eyebrow">
              <span>{isZh ? '最新收录 · LATEST' : 'LATEST ESSAY'}</span>
              {featuredPost.updatedDateIso && (
                <span>
                  · {updatedLabel} {featuredPost.updatedDateIso.replaceAll('-', '.')}
                </span>
              )}
            </p>
            <h2 className="archive-featured-title">
              <a href={featuredPost.href}>
                {featuredPost.title}
                <span className="archive-title-arrow" aria-hidden="true">
                  ↗
                </span>
              </a>
            </h2>
            {featuredPost.description && (
              <p
                className="archive-featured-summary archive-ruler"
                onPointerEnter={handleRulerMove}
                onPointerMove={handleRulerMove}
                onPointerLeave={clearRuler}
                onPointerCancel={clearRuler}
              >
                {featuredPost.description}
              </p>
            )}
            <div className="archive-featured-foot">
              <div className="archive-tags">
                {featuredPost.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="archive-tag">
                    #{tag}
                  </span>
                ))}
                {featuredPost.tags.length > 3 && (
                  <span className="archive-tag archive-tag-more">
                    +{featuredPost.tags.length - 3}
                  </span>
                )}
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {featuredPost.readTimeLabel}
              </span>
              {featuredPost.noteLink && (
                <a
                  href={featuredPost.noteLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="archive-ext-link"
                  aria-label={`${featuredPost.title} ${noteLinkLabel}`}
                >
                  {noteLinkLabel} <ArrowUpRight size={12} aria-hidden="true" />
                </a>
              )}
              <span className="archive-featured-cta" aria-hidden="true">
                {isZh ? '阅读全文 ↗' : 'Read essay ↗'}
              </span>
            </div>
          </div>

          <div className="archive-featured-cover" aria-hidden="true">
            <ManuscriptStack
              title={featuredCover.label}
              number={numberById.get(featuredPost.id) ?? 1}
              icon={pickIcon(featuredPost)}
              accentColor="var(--ink)"
            />
          </div>
        </article>
      )}

      {yearGroups.length === 0 && !featuredPost && (
        <div className="archive-empty">
          <p>
            {isZh ? '没有匹配该筛选条件或关键词的文章。' : 'No essays match your current filter.'}
          </p>
          {(activeCategory !== 'all' || query.trim() !== '') && (
            <button
              type="button"
              className="archive-reset-btn"
              onClick={() => {
                setActiveCategory('all');
                setQuery('');
              }}
            >
              {isZh ? '重置全部筛选' : 'Reset filters'}
            </button>
          )}
        </div>
      )}

      {yearGroups.map((group) => (
        <section
          key={group.year}
          className="archive-year-group"
          aria-labelledby={`archive-year-${group.year}`}
        >
          <div className="archive-year-head">
            <h2 id={`archive-year-${group.year}`} className="archive-year-ghost">
              {group.year}
            </h2>
            <span className="archive-year-count">
              {isZh
                ? `${group.posts.length} 篇`
                : `${group.posts.length} ${group.posts.length === 1 ? 'essay' : 'essays'}`}
            </span>
            <div className="archive-year-rule" aria-hidden="true" />
          </div>

          {viewMode === 'timeline' ? (
            <div className="archive-card">
              {group.showMonths
                ? group.months.map((month) => (
                    <div key={month.monthIndex} className="archive-month-group">
                      <div className="archive-month-sep" aria-hidden="true">
                        <span className="archive-month-zh">
                          {isZh ? month.monthZh : month.monthEn}
                        </span>
                        {isZh && <span className="archive-month-en">{month.monthEn}</span>}
                        <span className="archive-month-line" />
                      </div>
                      {month.posts.map((post) => (
                        <TimelinePostRow
                          key={post.id}
                          post={post}
                          number={numberById.get(post.id)}
                          updatedLabel={updatedLabel}
                          noteLinkLabel={noteLinkLabel}
                        />
                      ))}
                    </div>
                  ))
                : group.posts.map((post) => (
                    <TimelinePostRow
                      key={post.id}
                      post={post}
                      number={numberById.get(post.id)}
                      updatedLabel={updatedLabel}
                      noteLinkLabel={noteLinkLabel}
                    />
                  ))}
            </div>
          ) : (
            <div className="archive-grid-list">
              {group.posts.map((post) => {
                const cover = COVERS[post.topic];
                const displayDate = post.updatedDateIso ?? post.pubDateIso;
                return (
                  <article
                    key={post.id}
                    className="archive-grid-card"
                    style={
                      {
                        '--day-ink': cover.light,
                        '--night-ink': cover.dark,
                      } as React.CSSProperties
                    }
                  >
                    <div className="archive-grid-cover" aria-hidden="true">
                      <ManuscriptStack
                        title={cover.label}
                        number={numberById.get(post.id)}
                        icon={pickIcon(post)}
                        accentColor="var(--ink)"
                      />
                    </div>

                    <div className="archive-grid-meta">
                      {post.updatedDateIso && `${updatedLabel} `}
                      <time dateTime={displayDate}>{displayDate.replaceAll('-', '.')}</time> ·{' '}
                      {post.readTimeLabel}
                    </div>

                    <h3 className="archive-grid-title">
                      <a href={post.href}>{post.title}</a>
                    </h3>

                    {post.description && (
                      <p
                        className="archive-grid-summary archive-ruler"
                        onPointerEnter={handleRulerMove}
                        onPointerMove={handleRulerMove}
                        onPointerLeave={clearRuler}
                        onPointerCancel={clearRuler}
                      >
                        {post.description}
                      </p>
                    )}

                    <div className="archive-grid-foot">
                      <div className="archive-tags">
                        {post.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="archive-tag">
                            #{tag}
                          </span>
                        ))}
                        {post.tags.length > 3 && (
                          <span className="archive-tag archive-tag-more">
                            +{post.tags.length - 3}
                          </span>
                        )}
                      </div>
                      {post.noteLink && (
                        <a
                          href={post.noteLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="archive-ext-link"
                          aria-label={`${post.title} ${noteLinkLabel}`}
                        >
                          {noteLinkLabel} <ArrowUpRight size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
