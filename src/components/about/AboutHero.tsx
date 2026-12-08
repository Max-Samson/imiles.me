'use client';
import type { ReactNode } from 'react';
import Phonetic from '@/components/article/Phonetic';
import SocialLinksGrid from '@/components/layout/SocialLinksGrid';
import PDFLink from '@/components/pdf/PDFLink';
import { author } from '@/data/author';
import { type Locale, useTranslations } from '@/lib/i18n';
import { AuroraText } from '@/registry/magicui/aurora-text';

interface AboutHeroProps {
  lang: Locale;
  children: ReactNode;
}

export default function AboutHero({ lang, children }: AboutHeroProps) {
  const { t } = useTranslations(lang);
  const role =
    lang === 'zh'
      ? '2026 届计算机本科 · 全栈开发工程师（Vue / Nuxt / Node.js / Cloudflare），关注 AI 产品与工程体验。'
      : 'Class of 2026 CS graduate & full-stack engineer (Vue, Nuxt, Node.js, Cloudflare) — building AI products and writing long-form.';
  return (
    <main className="relative mx-auto max-w-3xl px-6 pt-24 pb-16">
      <div className="mb-5">
        <h1 className="text-4xl font-bold" style={{ fontFamily: 'Rock Salt, cursive' }}>
          <AuroraText>Miles</AuroraText>
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Phonetic ipa={role} className="text-base md:text-lg" />
          <PDFLink
            src={author.resumeUrl}
            title={lang === 'zh' ? 'Miles 的简历' : "Miles's resume"}
            className="border border-red-500/20 bg-red-500/10 px-2 font-mono text-xs text-red-600 no-underline hover:border-red-500/40 dark:text-red-400"
          >
            {lang === 'zh' ? '查看简历（PDF）' : 'View resume (PDF)'}
          </PDFLink>
        </div>
      </div>

      <div className="prose prose-neutral dark:prose-invert max-w-none">
        {children}
        <h2>{t('ContactTitle')}</h2>
        <SocialLinksGrid />
      </div>
    </main>
  );
}
