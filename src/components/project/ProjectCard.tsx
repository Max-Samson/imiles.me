'use client';

import { ArrowRight, ArrowUpRight, Github } from 'lucide-react';
import { motion } from 'motion/react';
import StatusBadge from '@/components/common/StatusBadge';
import type { Project } from '@/data/projects';
import { type Locale, localizePathname, useTranslations } from '@/lib/i18n';
import { ShineBorder } from '@/registry/magicui/shine-border';

interface ProjectCardProps {
  project: Project;
  index: number;
  lang?: Locale;
}

export default function ProjectCard({ project, index, lang = 'en' }: ProjectCardProps) {
  const { t } = useTranslations(lang);
  const detailHref = localizePathname(`/projects/${project.slug}`, lang);
  const primaryHref = project.hasDetailPage ? detailHref : project.githubUrl;
  const pageLabel = project.pageUrl
    ? (project.pageLabel ??
      (project.pageUrl.includes('npmjs.com') ? t('ProjectNpmButton') : t('HomeVisit')))
    : undefined;

  return (
    <motion.article
      className="project-card group relative overflow-hidden rounded-xl border border-border bg-white/5 dark:bg-black/5 backdrop-blur-md p-6 transition-all duration-300 ease-out hover:border-primary/50"
      initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
      whileHover={{ y: -4 }}
    >
      <ShineBorder
        className="rounded-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        shineColor={['#A07CFE', '#FE8FB5', '#FFBE7B']}
      />
      <div className="mb-4 flex items-center justify-between">
        {project.role ? (
          <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium">
            {t(project.role === 'maintainer' ? 'ProjectRoleMaintainer' : 'ProjectRoleContributor')}
          </span>
        ) : (
          <StatusBadge status={project.status} lang={lang} />
        )}
        {project.hasDetailPage ? (
          <ArrowRight className="h-4 w-4 text-muted-foreground/70 transition-all group-hover:translate-x-0.5 group-hover:text-foreground" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-muted-foreground/70 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
        )}
      </div>

      <h3 className="mb-1 text-lg font-semibold text-foreground">
        <a
          href={primaryHref}
          target={project.hasDetailPage ? undefined : '_blank'}
          rel={project.hasDetailPage ? undefined : 'noopener noreferrer'}
          className="after:absolute after:inset-0 focus-visible:outline-none"
        >
          {project.title}
        </a>
      </h3>
      <p className="mb-4 text-sm text-muted-foreground">{project.tagline}</p>

      <div className="flex flex-wrap gap-2">
        {project.tech.slice(0, 5).map((tech) => (
          <span key={tech.name} className="tech-badge">
            {tech.name}
          </span>
        ))}
        {project.tech.length > 5 && <span className="tech-badge">+{project.tech.length - 5}</span>}
      </div>

      <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3.5 text-xs">
        <span className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          <span>
            {t(
              project.role === 'contributor'
                ? 'ProjectViewContributions'
                : project.hasDetailPage
                  ? 'HomeProjectDetail'
                  : 'ProjectGithubButton',
            )}
          </span>
          <span aria-hidden="true">{project.hasDetailPage ? '→' : '↗'}</span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {project.pageUrl && pageLabel && (
            <a
              href={project.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-background/70 px-2.5 py-1 font-medium text-foreground/85 transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
            >
              <span>{pageLabel}</span>
              <ArrowUpRight className="h-3 w-3 opacity-75" aria-hidden="true" />
            </a>
          )}
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-background/70 px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
          >
            <Github className="h-3 w-3" aria-hidden="true" />
            <span>GitHub</span>
            <ArrowUpRight className="h-3 w-3 opacity-75" aria-hidden="true" />
          </a>
        </div>
      </div>
    </motion.article>
  );
}
