import type { ExpandingCarouselItem } from '@/components/ui/expanding-carousel';
import { getProjectCategory, type Project } from '@/data/projects';
import { type Locale, localizePathname, useTranslations } from '@/lib/i18n';

export function getProjectShowcaseItems(
  projects: Project[],
  lang: Locale,
): ExpandingCarouselItem[] {
  const { t } = useTranslations(lang);
  const featuredSlugs = ['dsh-usage-chart', 'rome'];
  const featured = featuredSlugs.flatMap((slug) =>
    projects.filter((project) => project.slug === slug),
  );
  const ordered = [
    ...featured,
    ...projects.filter((project) => !featuredSlugs.includes(project.slug)),
  ];

  return ordered.slice(0, 6).map<ExpandingCarouselItem>((project) => {
    const status = t(
      project.status === 'completed'
        ? 'HomeCompleted'
        : project.status === 'active'
          ? 'HomeActive'
          : project.status === 'wip'
            ? 'HomeWip'
            : 'HomeArchived',
    );
    const category = getProjectCategory(project.category, lang);
    const links: NonNullable<ExpandingCarouselItem['links']> = [];
    if (project.hasDetailPage) {
      links.push({
        label: t(project.role === 'contributor' ? 'ProjectViewContributions' : 'HomeProjectDetail'),
        href: localizePathname(`/projects/${project.slug}`, lang),
      });
    }
    if (project.pageUrl) {
      const pageLabel =
        project.pageLabel ?? (project.pageUrl.includes('npmjs.com') ? 'npm' : t('HomeVisit'));
      links.push({ label: pageLabel, href: project.pageUrl, external: true });
    }
    if (project.role !== 'maintainer' || !project.pageUrl) {
      links.push({ label: 'GitHub', href: project.githubUrl, external: true });
    }

    const coverSrc =
      project.coverImage ??
      (project.demo?.kind === 'image' ? project.demo.images[0]?.src : undefined);
    const coverAlt =
      project.demo?.kind === 'image' ? project.demo.images[0]?.alt : `${project.title} cover`;
    const fit = project.coverImage
      ? ('cover' as const)
      : project.demo?.kind === 'image'
        ? ((project.demo.images[0]?.fit ?? 'contain') as 'cover' | 'contain')
        : ('contain' as const);

    return {
      id: project.slug,
      category: project.role
        ? t(project.role === 'maintainer' ? 'ProjectRoleMaintainer' : 'ProjectRoleContributor')
        : category,
      status: project.role ? undefined : status,
      eyebrow: category ? `${category} · ${status}` : status,
      title: project.title,
      description: project.tagline,
      badges: (project.highlights ?? project.tech.map((tech) => tech.name)).slice(0, 5),
      links,
      image: coverSrc
        ? {
            src: coverSrc,
            sources: project.mobileCoverImage
              ? [{ media: '(max-width: 599px)', srcSet: project.mobileCoverImage }]
              : undefined,
            alt: coverAlt,
            fit,
          }
        : undefined,
    };
  });
}
