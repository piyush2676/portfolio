// content.js: every word the site shows lives here.
// Change text, links and the order of the tour in this file; main.js and the
// 3D layers read from it and need no edits for content changes.

// ---- You -------------------------------------------------------------------
export const profile = {
  name: 'Piyush Pandey',
  email: 'ppandey768500@gmail.com',
  // TODO: a public link to your resume (for example a Google Drive file shared
  // as "Anyone with the link"). Empty strings hide the button everywhere.
  resume: '',
  links: {
    github: 'https://github.com/piyush2676',
    linkedin: '', // TODO: https://www.linkedin.com/in/<you>/
  },
  // Optional: a Formspree endpoint such as https://formspree.io/f/abcdwxyz.
  // Left empty, the contact form opens the visitor's mail app instead.
  formEndpoint: '',
};

// ---- Sections ----------------------------------------------------------------
// Each section is one block of content. A stop on the tour (further down)
// shows one or more sections. Supported fields:
//   body: paragraphs          groups: [label, [items]] rows
//   entries: jobs, schools    project: one project card
//   list: [title, text, url]  contact: true for the email + form block
export const sections = {
  about: {
    kicker: 'About',
    title: "Hi, I'm Piyush",
    body: [
      "I'm based in Greater Noida, and most of what I build is backend: the services, databases and queues that have to stay correct when a lot of people use them at once.",
      'I like being able to show that a design holds up, so my projects come with tests that run against real Postgres and Redis, and READMEs that say how each number was measured.',
      'When I want a break from servers, I write small macOS apps in Swift that make the laptop do something it could not do before.',
    ],
  },

  skills: {
    kicker: 'Skills',
    title: 'What I work with',
    groups: [
      ['Languages', ['Java', 'Python', 'TypeScript', 'JavaScript', 'Swift', 'SQL']],
      ['Backend', ['Spring Boot', 'Supabase', 'Edge Functions', 'REST', 'Flyway', 'Thymeleaf']],
      ['Data', ['PostgreSQL', 'PostGIS', 'Redis', 'RabbitMQ']],
      ['AI', ['LlamaIndex', 'Ollama', 'BERTopic', 'Spring AI']],
      ['Apple', ['Swift 6', 'AppKit', 'Vision', 'Core Audio']],
      ['Front', ['React', 'Three.js', 'HTML and CSS']],
      ['Tooling', ['Git', 'Docker', 'Testcontainers', 'uv', 'Vercel']],
    ],
  },

  flash: {
    kicker: 'Project',
    title: 'Flash Sale Checkout',
    project: {
      line: 'A checkout backend for a flash sale: ten units of a hot product and ten thousand buyers pressing Buy in the same second. It never sells more units than exist, stays fast under the crowd, and never charges twice for one click.',
      detail: 'Eight cores sharing one cache is the same problem in miniature. In the backend, an atomic Lua script on a Redis counter turns away about 9,990 of 10,000 requests before they reach Postgres; the rest reserve stock under optimistic locking, and an Idempotency-Key makes a double click safe.',
      tech: ['Java 21', 'Spring Boot 4', 'PostgreSQL 16', 'Redis 7', 'Testcontainers'],
      site: '',
      repo: '', // TODO: add the GitHub link once the repo is public
    },
  },

  bench: {
    kicker: 'The bench',
    title: 'On the bench',
    list: [
      ['Oracle Bridge', 'A command-line tool that syncs files with Oracle Cloud Object Storage. It uploads only what changed, can watch a folder, and refuses any upload that would go past the 20 GB free tier.', ''],
      ['Voice Control', 'Run a Mac or Windows PC by voice: open apps and sites, switch tabs, type, send WhatsApp messages, or give instructions to a coding agent. Hold a key to talk, or use the wake word.', ''],
      ['Payment Wallet', 'A wallet backend I am building week by week to practise auth, idempotency, transactions and locking, caching and queues. The schema and users API are done; accounts are next.', ''],
      ['pinned-ref-gate', 'A CI check, just started, that will flag new Python and TypeScript code that calls things the pinned dependency versions do not provide. No LLM in the loop.', 'https://github.com/piyush2676/pinned-ref-gate'],
    ],
  },

  trackwrite: {
    kicker: 'Project',
    title: 'TrackWrite',
    project: {
      line: "Write on a Mac's trackpad with one finger to open apps and run commands. Write whatsapp and WhatsApp opens; with WhatsApp in front, write a friend's name and their chat opens.",
      detail: "That's it on the screen: one letter at a time, each on top of the last. Apple's Vision framework reads the handwriting on the Mac itself, so nothing is sent anywhere. The trackpad's edges also work as volume and brightness sliders.",
      tech: ['Swift 6', 'AppKit', 'Vision', 'MultitouchSupport', 'Core Audio'],
      site: '',
      repo: '', // TODO: add the GitHub link once the repo is public
    },
  },

  pgrag: {
    kicker: 'Project',
    title: 'Provenance-gated RAG',
    project: {
      line: 'A retrieval layer for LLM apps that keeps working when some of its documents are hostile. It records where every chunk came from, and limits what the system may do while untrusted text is in its context.',
      detail: 'It raises the cost of prompt injection hidden in documents and fails safe when it cannot tell. It does not claim to stop injection outright. 657 tests, plus a script that re-checks all 16 claims in the README.',
      tech: ['Python 3.12', 'LlamaIndex', 'Ollama', 'qwen3:8b', 'pytest'],
      site: '',
      repo: 'https://github.com/piyush2676/provenance-gated-rag',
    },
  },

  work: {
    kicker: 'Work',
    title: 'Work',
    entries: [
      {
        head: 'Software Development Engineer Intern',
        where: 'SpeedoExpress',
        when: 'May to Jul 2026, Greater Noida',
        points: [
          "Built the Supabase backend for the company's Flutter logistics app: sign-in, roles and row-level security, KYC and fleet records, a wallet, referrals, support chat and admin stats.",
          'Wrote driver matching on PostGIS, Edge Functions that plan truck routes with Valhalla and dispatch by ETA, and the Razorpay payment webhook.',
          'Put 12 database migrations and 3 Edge Functions into production on 8 June.',
        ],
      },
      {
        head: 'Campus to Business Connect',
        where: 'SpeedoExpress',
        href: 'https://campus-to-business.vercel.app/',
        when: 'Aug 2026',
        text: 'A referral web app in React and Supabase on Vercel, with a Partner API as an Edge Function. I built it after the internship and kept working on the SpeedoExpress web app with the CTO into September.',
      },
    ],
  },

  dissertation: {
    kicker: 'Project',
    title: 'Dissertation Management System',
    project: {
      line: 'A workflow system for M.Tech dissertations, built for the dissertation cell at NIET: topic approval, guide allocation, milestone submissions with version history, review, evaluation and viva scheduling.',
      detail: "Every state change lands in an audit trail, so \"who approved this, and when\" always has an answer. At the end, a dissertation's history is sealed into a certificate that shows whether the record changed after it was issued.",
      tech: ['Java 21', 'Spring Boot 4.1', 'PostgreSQL 18', 'Thymeleaf', 'Flyway', 'Spring AI'],
      site: '',
      repo: 'https://github.com/piyush2676/dissertation-management-system',
    },
  },

  education: {
    kicker: 'Education',
    title: 'Education',
    entries: [
      {
        head: 'M.Tech (Integrated), Computer Science and Engineering',
        where: 'NIET, Greater Noida',
        when: '2024 to 2029',
        text: 'A five-year integrated programme, graduating in 2029.',
      },
    ],
  },

  research: {
    kicker: 'Research',
    title: 'Research',
    entries: [
      {
        // TODO: replace with the paper's real title, and add where it is
        // published or under review once that is settled.
        head: 'Innovation management research, mapped with BERTopic',
        where: 'IEEE-format paper, NIET',
        when: '2026',
        text: 'One of four authors. We ran BERTopic over 971 Scopus records on innovation management (titles, abstracts and keywords), with all-MiniLM-L6-v2 embeddings, UMAP and HDBSCAN, and read the themes it found.',
      },
    ],
  },

  contact: {
    kicker: 'Contact',
    title: 'Say hello',
    body: ['An internship, a project, or just a hello.'],
    contact: true,
  },
};

// ---- The tour ------------------------------------------------------------------
// One entry per stop, in order. `layer` picks the 3D scene (see
// world/layers/index.js for the nine names) and `focus` picks a close-up
// inside it. `include` lists the sections shown on that stop.
export const tour = [
  {
    id: 'intro',
    layer: 'transistor',
    hero: true,
    title: 'Piyush Pandey',
    body: [
      'Backend engineer, and an M.Tech (Integrated) student in Computer Science at NIET, Greater Noida.',
      'What you are looking at is one transistor. Each step pulls the camera back a level, through the chip and the laptop to a datacenter, a city and the whole planet. My work is parked at the stops on the way out.',
    ],
  },
  { id: 'about', layer: 'gates', include: ['about'] },
  { id: 'skills', layer: 'core', include: ['skills'] },
  { id: 'flash', layer: 'die', include: ['flash'] },
  { id: 'bench', layer: 'board', focus: 'bench', include: ['bench'] },
  { id: 'trackwrite', layer: 'laptop', focus: 'trackwrite', include: ['trackwrite'] },
  { id: 'pgrag', layer: 'laptop', focus: 'pgrag', include: ['pgrag'] },
  {
    id: 'work',
    layer: 'datacenter',
    focus: 'booking',
    title: 'Work',
    body: ['The four halls down there stand for the backend I built at SpeedoExpress. Watch one booking go through them: sign-in, driver matching, routing, payment.'],
    include: ['work'],
  },
  { id: 'dissertation', layer: 'city', focus: 'campus', include: ['dissertation'] },
  { id: 'education', layer: 'city', focus: 'education', include: ['education'] },
  { id: 'research', layer: 'planet', include: ['research'] },
  { id: 'contact', layer: 'planet', focus: 'home', include: ['contact'] },
];

// Labels printed on the chips of the motherboard scene. The first four sit in
// the cluster the "bench" stop looks at; the fifth sits across the board.
export const boardChips = ['Oracle Bridge', 'Voice Control', 'Wallet', 'pinned-ref-gate', 'TrackWrite'];

// Shown when someone tries to go past either end of the tour.
export const edges = {
  start: 'This is the smallest stop. Below a transistor it is atoms, and I do not write code for those.',
  end: 'That is the whole planet. Nothing I have built runs in orbit yet, so the tour ends here.',
};

// Notes:
// - Sections are written once and placed by `tour`, so moving a project to a
//   different scene is a one-line change to its `layer`/`focus`.
// - Empty `site`/`repo`/`resume`/`linkedin` values are skipped by main.js, so a
//   missing link never shows up as a dead button.
// - The kicker above each title shows the scene name ("Laptop, about 35 cm")
//   in the 3D tour, and the section's own `kicker` in the plain fallback page.
