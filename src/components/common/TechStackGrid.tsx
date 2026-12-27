'use client';

import SiDocker from '@icons-pack/react-simple-icons/icons/SiDocker.mjs';
import SiEsbuild from '@icons-pack/react-simple-icons/icons/SiEsbuild.mjs';
import SiGithubactions from '@icons-pack/react-simple-icons/icons/SiGithubactions.mjs';
import SiGo from '@icons-pack/react-simple-icons/icons/SiGo.mjs';
import SiGooglechrome from '@icons-pack/react-simple-icons/icons/SiGooglechrome.mjs';
import SiKeras from '@icons-pack/react-simple-icons/icons/SiKeras.mjs';
import SiNodedotjs from '@icons-pack/react-simple-icons/icons/SiNodedotjs.mjs';
import SiOpencv from '@icons-pack/react-simple-icons/icons/SiOpencv.mjs';
import SiPnpm from '@icons-pack/react-simple-icons/icons/SiPnpm.mjs';
import SiPostgresql from '@icons-pack/react-simple-icons/icons/SiPostgresql.mjs';
import SiPython from '@icons-pack/react-simple-icons/icons/SiPython.mjs';
import SiPytorch from '@icons-pack/react-simple-icons/icons/SiPytorch.mjs';
import SiReact from '@icons-pack/react-simple-icons/icons/SiReact.mjs';
import SiRust from '@icons-pack/react-simple-icons/icons/SiRust.mjs';
import SiSqlite from '@icons-pack/react-simple-icons/icons/SiSqlite.mjs';
import SiSvg from '@icons-pack/react-simple-icons/icons/SiSvg.mjs';
import SiTailwindcss from '@icons-pack/react-simple-icons/icons/SiTailwindcss.mjs';
import SiTypescript from '@icons-pack/react-simple-icons/icons/SiTypescript.mjs';
import SiVite from '@icons-pack/react-simple-icons/icons/SiVite.mjs';
import SiVuedotjs from '@icons-pack/react-simple-icons/icons/SiVuedotjs.mjs';
import SiWails from '@icons-pack/react-simple-icons/icons/SiWails.mjs';
import { BarChart3 } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { useRef } from 'react';
import type { ProjectTech } from '@/data/projects';
import { type Locale, useTranslations } from '@/lib/i18n';

const iconMap: Record<string, React.ReactNode> = {
  go: <SiGo className="h-8 w-8" />,
  react: <SiReact className="h-8 w-8" />,
  typescript: <SiTypescript className="h-8 w-8" />,
  vue: <SiVuedotjs className="h-8 w-8" />,
  vite: <SiVite className="h-8 w-8" />,
  tailwindcss: <SiTailwindcss className="h-8 w-8" />,
  googlechrome: <SiGooglechrome className="h-8 w-8" />,
  rust: <SiRust className="h-8 w-8" />,
  python: <SiPython className="h-8 w-8" />,
  nodedotjs: <SiNodedotjs className="h-8 w-8" />,
  pnpm: <SiPnpm className="h-8 w-8" />,
  sqlite: <SiSqlite className="h-8 w-8" />,
  githubactions: <SiGithubactions className="h-8 w-8" />,
  pytorch: <SiPytorch className="h-8 w-8" />,
  opencv: <SiOpencv className="h-8 w-8" />,
  keras: <SiKeras className="h-8 w-8" />,
  docker: <SiDocker className="h-8 w-8" />,
  postgresql: <SiPostgresql className="h-8 w-8" />,
  echarts: <BarChart3 className="h-8 w-8" />,
  wails: <SiWails className="h-8 w-8" />,
  esbuild: <SiEsbuild className="h-8 w-8" />,
  svg: <SiSvg className="h-8 w-8" />,
  cordis: <span className="text-xl font-bold tracking-tight">Cordis</span>,
  nltk: <span className="text-2xl font-bold">N</span>,
};

interface TechStackGridProps {
  tech: ProjectTech[];
  lang?: Locale;
}

export default function TechStackGrid({ tech, lang }: TechStackGridProps) {
  const { t } = useTranslations(lang);
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} className="container mx-auto px-4 py-12">
      <h2 className="mb-8 text-2xl font-bold">{t('ProjectTechStackTitle')}</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {tech.map((tItem, i) => (
          <motion.div
            key={tItem.name}
            className="tech-stack-card group"
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.4, delay: i * 0.07 }}
            whileHover={{ y: -4, scale: 1.02 }}
          >
            <div className="mb-2 text-muted-foreground transition-colors group-hover:text-foreground">
              {iconMap[tItem.icon] ?? <span className="text-2xl font-bold">{tItem.name[0]}</span>}
            </div>
            <span className="text-sm font-medium">{tItem.name}</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
