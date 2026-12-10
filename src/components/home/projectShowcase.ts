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

    const demoImage = project.demo?.kind === 'image' ? project.demo.images[0] : undefined;
    const coverSrc = project.coverImage ?? demoImage?.src;
    const coverSize =
      project.coverImage && ['mtimer', 'dsh-usage-chart'].includes(project.slug)
        ? { width: 1086, height: 1448 }
        : { width: demoImage?.width, height: demoImage?.height };
    const mobileSizes =
      project.slug === 'mtimer'
        ? lang === 'zh'
          ? { width: 1349, height: 1166 }
          : { width: 2208, height: 1920 }
        : lang === 'zh'
          ? { width: 2208, height: 1920 }
          : { width: 1104, height: 960 };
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
              ? [{ media: '(max-width: 599px)', srcSet: project.mobileCoverImage, ...mobileSizes }]
              : undefined,
            alt: coverAlt,
            ...coverSize,
            fit,
          }
        : undefined,
    };
  });
}
