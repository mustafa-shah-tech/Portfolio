export const professionalIdentity = {
  email: 'musstafashah@gmail.com',
  phone: '+923144928492',
  wechat: 'https://u.wechat.com/kCZv5oU_M2Y8Fa5QknZqQ-o?s=4',
  discord: 'https://discord.com/users/1426105703122210877',
  location: 'Khyber Pakhtunkhwa, Pakistan',
  github: 'https://github.com/mustafa-shah-tech',
  linkedin: 'https://www.linkedin.com/in/mustafa-shah-1aa739314/',
};

export const experience = {
  development: {
    title: 'Independent software development',
    duration: 'Approximately 1–2 years',
  },
  laboratory: {
    title: 'Medical Laboratory Technician',
    duration: 'Approximately 3–4 years',
  },
};

export const education = [
  { title: 'Diploma in Information Technology (DIT)', status: 'Completed' },
  { title: 'FSc Pre-Medical', status: 'Completed' },
  { title: 'Diploma in Medical Laboratory Technology (DMLT)', status: 'Final semester' },
];

export const resume = {
  summary: 'Software and web developer building responsive applications, desktop utilities and workflow automation. Independent projects span Supabase-backed bookkeeping, Express and SQLite application services, and Python desktop interfaces.',
  developmentNote: 'Develop responsive interfaces, integrate authentication and database services, and build browser and desktop utilities. Maintain source control and automated deployment workflows.',
  skills: [
    { title: 'Web interfaces', technologies: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Astro'] },
    { title: 'APIs and data', technologies: ['Node.js', 'Express', 'REST APIs', 'SQLite', 'Supabase', 'Firebase'] },
    { title: 'Desktop and delivery', technologies: ['Python', 'PySide6', 'ADB', 'Git', 'GitHub Actions', 'npm', 'GitHub Pages'] },
  ],
  projectSlugs: ['labtech-pro', 'khaata', 'medlab-ai', 'pixel-inspector-pro', 'savemedia'],
  extendedProjectSlugs: ['alfaisal-perfumes', 'chess-mini', 'portfolio', 'devtoolbox'],
} as const;
