import { projectOverrides } from './portfolio-content.mjs';

export interface Project {
  repo: string;
  sourceAvailable: boolean;
  name: string;
  slug: string;
  category: string;
  description: string;
  stack: readonly string[];
  features: readonly string[];
  featured: boolean;
  mark: string;
  status: string;
  context: string;
  architecture: string;
  decision: string;
  limitations: string;
  contribution: string;
  contributionCommit?: string;
  roadmap?: string;
  liveUrl?: string;
  releaseUrl?: string;
  license?: string;
  applicationType?: 'SoftwareApplication' | 'WebApplication';
  operatingSystem?: string;
  softwareRequirements?: string;
  demo?: 'ledger' | 'toolbox' | 'repayment';
  images?: readonly string[];
  featuredImage?: string;
}

export const githubOwnerUrl = 'https://github.com/mustafa-shah-tech/';

const curatedProjects: readonly Project[] = [
  {
    repo: 'LabTech-Pro',
    sourceAvailable: false,
    name: 'LabTech Pro',
    slug: 'labtech-pro',
    category: 'Desktop software',
    description: 'An offline-first laboratory management system designed to replace manual report templates.',
    stack: ['Node.js', 'Express', 'SQLite', 'JavaScript'],
    features: ['Patient registration and test catalog', 'Result entry, reports and invoices', 'Portable build and update mechanism'],
    featured: true,
    mark: 'LT',
    status: 'Public releases · Private source',
    context: 'Routine laboratory work spans registration, test selection, result entry and reports. This project gives those tasks a single local workflow.',
    architecture: 'A Node.js single executable bundles Express, the built-in SQLite driver and a vanilla browser interface for Windows. Dedicated print views format reports and invoices. Public releases distribute the executable and update manifest.',
    releaseUrl: `${githubOwnerUrl}labtech-pro-releases/releases`,
    applicationType: 'SoftwareApplication',
    operatingSystem: 'Windows',
    decision: "Local storage supports offline workflows without a separate database installation. The application binds to loopback by default, separates administrator actions from routine entry, and uses unique payment request identifiers to prevent duplicate collections on retries.",
    limitations: "The distribution targets Windows and runs locally. The public release repository provides Windows downloads and update metadata. Application source is private; the published binary has not been independently executed for this case study.",
    contribution: "I contributed to the dashboard interface and Windows build and release workflow.",
  },
  {
    repo: 'khaata',
    sourceAvailable: true,
    name: 'Khaata',
    slug: 'khaata',
    category: 'Business app',
    description: 'A mobile-first digital account book for tracking income, itemized expenses and profit.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Supabase', 'PWA'],
    features: ['Account onboarding and per-user records', 'Itemized expenses and date-based search', 'Daily, monthly and yearly summaries', 'Installable PWA with light and dark themes'],
    featured: true,
    mark: 'KH',
    status: 'Live web application',
    context: 'Your simple account book. Small businesses, shopkeepers and individuals can record what came in, what went out and what remains without maintaining separate spreadsheets.',
    architecture: 'The mobile web interface uses JavaScript and talks to Supabase for accounts and storage. The repository documents row-level security for per-user records. The summary screen aggregates income and expenses by time period.',
    liveUrl: 'https://mustafa-shah-tech.github.io/khaata/',
    applicationType: 'WebApplication',
    demo: 'ledger',
    decision: "The summary is derived from the same entries the user edits. Itemized expenses retain their line details, so daily, monthly and yearly views can roll up the same records. Supabase row-level security policies are required for per-user access, and the client uses a public publishable key.",
    limitations: "The live application requires an account and a network connection. The repository documents that the default branch still uses the earlier Lab Money Tracker name in the app and install manifest. The local portfolio demo uses sample entries, not live account records.",
    contribution: "I worked on the tracker’s forms, search, analytics, PWA interface and code organization.",
    contributionCommit: "8e987033",
  },
  {
    repo: 'Pixel-Inspector-Pro',
    sourceAvailable: true,
    name: 'Android Inspector Pro',
    slug: 'pixel-inspector-pro',
    category: 'Desktop utility',
    description: 'A Windows desktop application for inspecting Android devices through ADB.',
    stack: ['Python', 'PySide6', 'ADB', 'Android', 'Windows'],
    features: ['Device and build information', 'Battery and hardware diagnostics', 'Brand-specific diagnostics and HTML reports'],
    featured: true,
    mark: 'PI',
    status: 'Public releases',
    context: 'Inspecting a connected Android device often means running several ADB checks separately and reading raw output. The application brings common checks into a desktop interface.',
    architecture: 'A Python application uses ADB for device data and PySide6 for the desktop interface. The public repository documents device inspection workflows and support for generic and brand-specific checks.',
    releaseUrl: `${githubOwnerUrl}Pixel-Inspector-Pro/releases`,
    license: 'MIT',
    applicationType: 'SoftwareApplication',
    operatingSystem: 'Windows',
    decision: "The code separates device inspection modules from the desktop interface and combines the results into a single HTML report.",
    limitations: "Inspection results depend on device permissions and exposed Android properties. Some battery measurements require root, and authenticity indicators are heuristics rather than proof. The documented requirements are Windows 10 or 11, Android Platform Tools (ADB) and USB debugging. iPhone support is planned, not available.",
    contribution: "I implemented the device inspection modules and worked on the desktop dashboard.",
    contributionCommit: "84f3893f",
    roadmap: "The repository roadmap lists interactive hardware tests and PDF or JSON export.",
  },
  {
    repo: 'savemedia',
    sourceAvailable: false,
    name: 'SaveMedia',
    slug: 'savemedia',
    category: 'Web application',
    description: 'A self-hosted media archiving tool for authorized personal offline viewing.',
    stack: ['Node.js', 'Express', 'yt-dlp', 'JavaScript'],
    features: ['Format and quality selection', 'Queued download jobs and progress updates', 'Mobile web interface with a web app manifest'],
    featured: true,
    mark: 'SM',
    status: 'Private source',
    context: 'Media archiving can involve several small steps, from selecting a format to waiting for a background job. This project groups those steps into a browser workflow.',
    architecture: "A static JavaScript frontend communicates with an Express backend and background media jobs. Server-sent events report progress, speed and estimated completion time.",
    decision: "A queue separates the browser request from the media retrieval and processing job so an active job can report progress independently.",
    limitations: "The source is private, and the workflow needs a configured host. Cached interface pages do not make media retrieval available offline. Source platform availability can change; archive only material you are authorized to retain.",
    contribution: "I maintained the project’s web configuration.",
  },
  {
    repo: 'LOVCUS',
    sourceAvailable: true,
    name: 'LOVCUS',
    slug: 'lovcus',
    category: 'E-commerce',
    description: 'A jewelry storefront with a product catalog and order-management tools.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Supabase', 'Chart.js'],
    features: ['Product search and persistent cart', 'WhatsApp checkout', 'Administrative dashboard'],
    featured: false,
    mark: 'LV',
    status: 'Live storefront',
    context: 'The storefront combines a browsable catalog with a checkout flow built around WhatsApp.',
    architecture: "Vanilla JavaScript manages catalog search and cart state in localStorage. Supabase supports order and review data, Chart.js provides dashboard visuals, and WhatsApp handles checkout.",
    liveUrl: 'https://www.lovcus.store/',
    decision: "Persistent cart state lets a visitor return to the same selections. The storefront and order administration use separate views.",
    limitations: "Checkout opens a WhatsApp conversation. Payment and fulfillment happen outside the storefront. The documented order and review integrations depend on Supabase; live transactions have not been independently verified.",
    contribution: "I contributed the product detail experience, including the loading state while product data is retrieved.",
    contributionCommit: "3131335a",
  },
  {
    repo: 'alfaisal-perfumes',
    sourceAvailable: true,
    name: 'Alfaisal Perfumes',
    slug: 'alfaisal-perfumes',
    category: 'Business app',
    description: 'A fragrance catalog and wholesale quote workflow with a separate administration area.',
    stack: ['Next.js', 'TypeScript', 'React', 'Firebase'],
    features: ['Searchable fragrance library', 'Quote request flow', 'Catalog and content management', 'Theme and media management'],
    featured: false,
    mark: 'AP',
    status: 'Public source',
    context: 'A private-label perfume catalog needs to help visitors narrow their choices and turn those choices into a quote request.',
    architecture: 'Next.js App Router separates the public fragrance catalog from administrative content management. Firebase Authentication, Firestore and Storage support sign-in, structured content and media assets.',
    decision: "The site organizes fragrances by family and audience before a visitor enters the wholesale quote workflow. Separate routes keep catalog browsing distinct from content management.",
    limitations: "Online requests start a quote conversation with the business, rather than a cart or online checkout. Administrative content and media management depend on configured Firebase services.",
    contribution: "I worked on the responsive interface and added the push navigation drawer.",
    contributionCommit: "b8d1e72f",
  },
  {
    repo: 'devtoolbox',
    sourceAvailable: true,
    name: 'DevToolbox',
    slug: 'devtoolbox',
    category: 'Developer tools',
    description: 'A collection of browser-based utilities for developers and students.',
    stack: ['HTML', 'CSS', 'JavaScript'],
    features: ['Searchable tool directory', 'Individual utility pages', 'Browser-based text, JSON and URL tools'],
    featured: false,
    mark: 'DT',
    status: 'Live web application',
    context: 'Small transformations such as counting words, formatting JSON and encoding URLs benefit from a utility that opens directly in a browser.',
    architecture: "A static searchable directory links to independent HTML tool pages, each with a dedicated JavaScript module. Shared global and tool-specific styles avoid a framework or build step.",
    liveUrl: 'https://mustafa-shah-tech.github.io/devtoolbox/',
    applicationType: 'WebApplication',
    demo: 'toolbox',
    decision: "Each utility gets its own address and small JavaScript entry point. The searchable directory lets visitors reach the tool directly.",
    limitations: "Browser-only utilities work on input a visitor supplies to that page. The documented tools require no application backend or build step. The local demo covers JSON formatting and validation, not the entire tool directory.",
    contribution: "I added converter tools and shared interface styles.",
    contributionCommit: "226eb9f5",
  },
  {
    repo: 'LanDrop',
    sourceAvailable: true,
    name: 'LanDrop',
    slug: 'landrop',
    category: 'Networking utility',
    description: 'A local-network file-sharing server intended for trusted Wi-Fi networks.',
    stack: ['Node.js', 'Express'],
    features: ['QR-based access', 'Multiple-file uploads', 'Local file listing and downloads'],
    featured: false,
    mark: 'LD',
    status: 'Public source · Local setup',
    context: 'Transferring a file between devices already on the same Wi-Fi network can be simpler when the receiving device opens a local address in its browser.',
    architecture: 'An Express server provides the browser interface and file endpoints. The terminal prints a QR code for the server’s local network address.',
    license: 'MIT',
    applicationType: 'SoftwareApplication',
    softwareRequirements: 'Node.js on the host and a web browser on the receiving device.',
    decision: "The QR code shares the host’s LAN address. The recipient can open the same browser interface even when the devices use different operating systems.",
    limitations: "The server binds to all network interfaces by default and stores transfers on the host. Its documented upload, listing, download and deletion endpoints are intended only for trusted local networks, not public internet exposure.",
    contribution: "I set up the repository and published its MIT license.",
    contributionCommit: "8be80c0d",
  },
  {
    repo: 'student-finance-and-scholarship',
    sourceAvailable: true,
    name: 'Student Finance & Scholarship',
    slug: 'student-finance-and-scholarship',
    category: 'Education tool',
    description: 'A scholarship directory and financial planning tools for students in Pakistan.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Bootstrap'],
    features: ['Scholarship discovery and eligibility filtering', 'Loan repayment estimates', 'GPA and deadline tools'],
    featured: false,
    mark: 'SF',
    status: 'Live web application',
    context: 'Scholarship listings and financial estimates serve different parts of the same planning process. The site brings them together so students can explore both in one place.',
    architecture: "Static HTML pages use Bootstrap and vanilla JavaScript for scholarship discovery, eligibility filtering, repayment estimates, CGPA conversion and deadline tracking without requiring an account.",
    liveUrl: 'https://mustafa-shah-tech.github.io/student-finance-and-scholarship/',
    applicationType: 'WebApplication',
    decision: "The loan calculator and scholarship directory solve distinct tasks. Separate pages keep calculations independent of the listings and eligibility fields.",
    limitations: "Repayment outputs are estimates, not loan offers. The eligibility checker filters a locally maintained dataset; scholarship eligibility and deadlines should be checked with the awarding organization.",
    contribution: "I contributed page structure, navigation and resource-link improvements.",
    contributionCommit: "f570ee51",
    demo: 'repayment',
  },
  {
    repo: 'BazUp-Media',
    sourceAvailable: true,
    name: 'BazUp Media',
    slug: 'bazup-media',
    category: 'Web design',
    description: 'A static brand website with service pages, a portfolio and a messaging-based contact flow.',
    stack: ['HTML', 'CSS', 'JavaScript'],
    features: ['Service and portfolio pages', 'Responsive layouts', 'WhatsApp contact flow'],
    featured: false,
    mark: 'BM',
    status: 'Live website',
    context: 'The site presents a brand’s work and explains its services across a small group of navigable pages.',
    architecture: "Five static pages share a CSS custom-property design system and vanilla JavaScript for mobile navigation, scroll interactions and WhatsApp contact routing. No form backend or build step is required.",
    liveUrl: 'https://www.bazupmedia.online/',
    decision: "The pages share a stylesheet and responsive navigation. The contact form turns entered details into a message for a WhatsApp handoff.",
    limitations: "The website hands contact requests to WhatsApp. Responses happen in that conversation; the static form does not provide an independent submission backend.",
    contribution: "I set up the design system and responsive navigation, then contributed the WhatsApp contact flow.",
    contributionCommit: "b8cf10d9",
  },
  {
    "repo": "chess-mini",
    "sourceAvailable": true,
    "name": "Chess Mini",
    "slug": "chess-mini",
    "category": "Web application",
    "description": "A Telegram Mini App for chess practice and online multiplayer games.",
    "stack": [
      "HTML",
      "CSS",
      "JavaScript",
      "Supabase",
      "Telegram WebApp SDK",
      "chess.js"
    ],
    "features": [
      "Legal moves and timed matches",
      "Friend challenges and matchmaking",
      "Ratings, game history and practice modes"
    ],
    "featured": false,
    "mark": "CM",
    "status": "Live Mini App · Testing",
    "context": "The project brings chess into Telegram so players can invite friends without installing a separate game.",
    "architecture": "The documented architecture combines a vanilla browser interface, chess.js rules, Supabase Postgres and the chess-game Edge Function for verified Telegram identity and online game state. A Web Worker runs the practice opponent; the public web page directs visitors to Telegram.",
    "decision": "Telegram invitations connect players to a shared game, while the game service controls online moves and match state.",
    "limitations": "Online gameplay is documented as being in testing and requires Telegram. Multiplayer behavior has not been independently verified for this case study.",
    "contribution": "My repository documents the Mini App implementation and deployment workflow.",
    "liveUrl": "https://t.me/shahchess_bot/play"
  },
  {
    "repo": "Portfolio",
    "sourceAvailable": true,
    "name": "Developer Portfolio",
    "slug": "portfolio",
    "category": "Web design",
    "description": "A developer portfolio with project case studies, technical articles and interactive demonstrations.",
    "stack": [
      "Astro",
      "TypeScript",
      "CSS",
      "GitHub Actions",
      "GitHub Pages"
    ],
    "features": [
      "Structured project and skills data",
      "Markdown articles and CV downloads",
      "Responsive themes and automated deployment"
    ],
    "featured": false,
    "mark": "MS",
    "status": "Live website",
    "context": "The portfolio presents development work to recruiters and collaborators through project evidence and technical writing.",
    "architecture": "Astro generates static routes from shared TypeScript data and content collections. GitHub Actions builds and verifies the public site on GitHub Pages and Cloudflare Workers. A separate authenticated Worker uses D1 for private admin drafts.",
    "decision": "Static generation keeps public content available without client-side data fetching; interactive tools progressively enhance the pages.",
    "limitations": "Published content remains in repository files. A separate authenticated administration interface supports private drafts; hosted owner acceptance is pending.",
    "contribution": "I maintain the portfolio repository and its published content.",
    "liveUrl": "https://mustafa-shah-tech.github.io/Portfolio/"
  },
  {
    "repo": "madrasa-madinatul-ilm",
    "sourceAvailable": true,
    "name": "Madrasa Madinatul Ilm",
    "slug": "madrasa-madinatul-ilm",
    "category": "Web design",
    "description": "A mobile-first informational website for an educational institution.",
    "stack": [
      "HTML",
      "CSS",
      "JavaScript",
      "REST APIs"
    ],
    "features": [
      "Multilingual typography and responsive pages",
      "Daily verse and prayer-time integrations",
      "Gallery and WhatsApp contact routing"
    ],
    "featured": false,
    "mark": "MI",
    "status": "Public source",
    "context": "The website organizes institutional information, courses and contact options into a mobile-friendly experience.",
    "architecture": "Static pages share CSS and JavaScript, with documented client-side integrations for daily verses and prayer times.",
    "decision": "Shared navigation and footer components reduce repeated markup, while local caching reduces repeated verse API requests.",
    "limitations": "External API availability affects daily verses and prayer times. The documented verse integration caches data for 24 hours; contact requests are handled outside the website through WhatsApp.",
    "contribution": "My repository documents the website structure, design system and integrations.",
    "liveUrl": "https://mustafa-shah-tech.github.io/madrasa-madinatul-ilm/"
  },
];

const curatedSlugs = new Set(curatedProjects.map(project => project.slug));
const addedProjects = Object.entries(projectOverrides)
  .filter(([slug]) => !curatedSlugs.has(slug))
  .map(([slug, fields]) => ({ ...fields, slug, repo: slug, sourceAvailable: false }) as unknown as Project);

export const projects: readonly Project[] = [...curatedProjects, ...addedProjects]
  .map((project, index) => {
    const override = projectOverrides[project.slug];
    if (!override) return { project, order: index, index };
    const { order, ...fields } = override;
    const merged = { ...project, ...fields, slug: project.slug, repo: project.repo, sourceAvailable: project.sourceAvailable, demo: project.demo };
    const publicProject = Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null)) as unknown as Project;
    return { project: publicProject, order: typeof order === 'number' && Number.isSafeInteger(order) ? order : index, index };
  })
  .sort((a, b) => a.order - b.order || a.index - b.index)
  .map(({ project }) => project);

export const repositoryTypes: Readonly<Record<string, string>> = {
  'labtech-pro-releases': 'Release repository',
};
