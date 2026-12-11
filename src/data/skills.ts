interface Skill {
  name: string;
  use: string;
  projects: readonly string[];
  terms?: string;
}

interface SkillCategory {
  id: string;
  title: string;
  icon: string;
  entries: readonly Skill[];
}

export const skillGroups: readonly SkillCategory[] = [
  {
    id: 'frontend',
    title: 'Web interfaces',
    icon: '</>',
    entries: [
      { name: 'HTML & CSS', use: 'Semantic pages, responsive layouts and theming.', projects: ['khaata', 'devtoolbox'], terms: 'HTML5 CSS3 responsive design' },
      { name: 'JavaScript', use: 'Interface state, search and form handling.', projects: ['khaata', 'devtoolbox'] },
      { name: 'TypeScript', use: 'Typed components and application data.', projects: ['alfaisal-perfumes', 'portfolio'] },
      { name: 'React', use: 'Component-based catalog and administration interfaces.', projects: ['alfaisal-perfumes'] },
      { name: 'Next.js', use: 'App Router pages for a public catalog and private administration.', projects: ['alfaisal-perfumes'] },
      { name: 'Tailwind CSS', use: 'Utility classes for catalog layouts and interface components.', projects: ['alfaisal-perfumes'] },
      { name: 'Bootstrap', use: 'Responsive grids and layout utilities for scholarship listings.', projects: ['student-finance-and-scholarship'] },
      { name: 'Astro', use: 'Static pages, reusable components and content collections.', projects: ['portfolio'] },
    ],
  },
  {
    id: 'backend',
    title: 'Backend & APIs',
    icon: '>_',
    entries: [
      { name: 'Node.js', use: 'Local file transfers and application servers.', projects: ['landrop', 'labtech-pro'] },
      { name: 'Express', use: 'Upload routes and application middleware.', projects: ['landrop', 'labtech-pro'] },
      { name: 'HTTP APIs', use: 'File listing, uploads and downloads over HTTP.', projects: ['landrop'], terms: 'REST routes' },
      { name: 'Server-sent events', use: 'Download progress streamed to the browser.', projects: ['savemedia'], terms: 'SSE event stream' },
    ],
  },
  {
    id: 'data',
    title: 'Data & authentication',
    icon: 'DB',
    entries: [
      { name: 'SQLite', use: 'Local storage for records and reporting workflows.', projects: ['labtech-pro'] },
      { name: 'Supabase', use: 'Account setup, record storage and per-user data access.', projects: ['khaata'] },
      { name: 'Firebase Firestore', use: 'Catalog and inquiry data for a web application.', projects: ['alfaisal-perfumes'] },
      { name: 'Firebase Auth', use: 'Sign-in and authentication state for administration.', projects: ['alfaisal-perfumes'] },
    ],
  },
  {
    id: 'desktop',
    title: 'Desktop & automation',
    icon: 'CLI',
    entries: [
      { name: 'Python', use: 'Device inspection and desktop utility logic.', projects: ['pixel-inspector-pro'] },
      { name: 'PySide6', use: 'Qt desktop interface for device information and reports.', projects: ['pixel-inspector-pro'], terms: 'Qt' },
      { name: 'Android Debug Bridge', use: 'Reads device and build information over ADB.', projects: ['pixel-inspector-pro'], terms: 'ADB' },
      { name: 'yt-dlp', use: 'A background worker invokes the command-line tool for media downloads.', projects: ['savemedia'] },
    ],
  },
  {
    id: 'product',
    title: 'Application capabilities',
    icon: 'API',
    entries: [
      { name: 'Gemini API', use: 'Model integration for an explanation workflow.', projects: ['medlab-ai'], terms: 'AI Google Gemini' },
      { name: 'Progressive Web Apps', use: 'App manifest and installable interface for a mobile ledger.', projects: ['khaata'], terms: 'PWA' },
      { name: 'Chart.js', use: 'Charts for a storefront administration dashboard.', projects: ['lovcus'] },
    ],
  },
  {
    id: 'delivery',
    title: 'Development & delivery',
    icon: 'CI',
    entries: [
      { name: 'Git & GitHub', use: 'Source control, pull requests and release history.', projects: ['portfolio', 'pixel-inspector-pro'] },
      { name: 'GitHub Actions & Pages', use: 'Automated type checks, tests and static deployment.', projects: ['portfolio'], terms: 'CI CD deploy' },
      { name: 'npm', use: 'Project scripts, dependency management and lockfiles.', projects: ['portfolio', 'alfaisal-perfumes'] },
      { name: 'Vite', use: 'Development and production build configuration for a React application.', projects: ['medlab-ai'] },
    ],
  },
];

export const coreSkills = [
  'JavaScript', 'TypeScript', 'Python', 'HTML & CSS', 'React', 'Next.js', 'Astro',
  'Node.js', 'Express', 'SQLite', 'Firebase', 'Supabase', 'Git & GitHub',
];
