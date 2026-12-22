// The course catalogue of the public self learning site. Every course is a written study path that
// points to free material by its original publishers; nothing here is sold, and there are no made-up
// instructors, prices or reviews.

export type CategoryId = 'marketing' | 'ai' | 'web' | 'tech';

export type Category = {
  id: CategoryId;
  name: string;
  blurb: string;
};

export type Level = 'Beginner' | 'Intermediate';

export type Module = {
  title: string;
  lessons: string[];
  /** What the learner makes at the end of the module. */
  project: string;
};

export type Resource = {
  label: string;
  by: string;
  url: string;
};

export type Course = {
  slug: string;
  category: CategoryId;
  title: string;
  tagline: string;
  level: Level;
  /** A suggested pace, not a promise. */
  weeks: number;
  hoursPerWeek: string;
  about: string;
  outcomes: string[];
  audience: string[];
  prerequisites: string[];
  modules: Module[];
  resources: Resource[];
};

export const categories: Category[] = [
  {
    id: 'marketing',
    name: 'Marketing',
    blurb: 'Reach people online: search, content, ads and the numbers that tell you what works.',
  },
  {
    id: 'ai',
    name: 'AI',
    blurb: 'Use AI tools well at work, understand how models learn, and build your own AI features.',
  },
  {
    id: 'web',
    name: 'Web development',
    blurb: 'Build websites and web apps from the first HTML tag to a server with a database.',
  },
  {
    id: 'tech',
    name: 'Tech foundations',
    blurb: 'The command line, Git, Linux, containers and security every technical job assumes.',
  },
];

export const courses: Course[] = [
  // Marketing
  {
    slug: 'digital-marketing-foundations',
    category: 'marketing',
    title: 'Digital marketing foundations',
    tagline: 'How people find, compare and choose online, and where marketing fits in.',
    level: 'Beginner',
    weeks: 4,
    hoursPerWeek: '3–4',
    about:
      'A map of the whole field before you specialise. You will learn the customer journey, the main channels and how they work together, and you will write a simple marketing plan for a real or imagined small business.',
    outcomes: [
      'Describe a customer journey from first contact to purchase',
      'Explain owned, earned and paid channels and when each fits',
      'Write a positioning statement and a target persona',
      'Set goals and pick metrics that match them',
      'Put together a one-page marketing plan',
    ],
    audience: [
      'Anyone starting a career in marketing',
      'Founders and freelancers who do their own marketing',
      'Developers and designers who work with marketing teams',
    ],
    prerequisites: ['None'],
    modules: [
      {
        title: 'The customer journey',
        lessons: ['Awareness, consideration, decision', 'Touchpoints and moments that matter', 'Mapping a journey'],
        project: 'A journey map for one product you use',
      },
      {
        title: 'Channels at a glance',
        lessons: ['Search and content', 'Social and community', 'Email and retention', 'Paid advertising'],
        project: 'A channel shortlist with reasons',
      },
      {
        title: 'Positioning and audience',
        lessons: ['Who it is for and why now', 'Writing a persona that helps decisions', 'Value proposition'],
        project: 'A positioning statement and one persona',
      },
      {
        title: 'Goals and measurement',
        lessons: ['SMART goals', 'Leading and lagging metrics', 'Budget and a simple calendar'],
        project: 'A one-page marketing plan',
      },
    ],
    resources: [
      { label: 'Skillshop courses', by: 'Google', url: 'https://skillshop.withgoogle.com/' },
      { label: 'Free marketing courses', by: 'HubSpot Academy', url: 'https://academy.hubspot.com/' },
      { label: 'Think with Google', by: 'Google', url: 'https://www.thinkwithgoogle.com/' },
    ],
  },
  {
    slug: 'seo-and-content',
    category: 'marketing',
    title: 'SEO and content marketing',
    tagline: 'Get found on search engines with pages that answer real questions.',
    level: 'Beginner',
    weeks: 6,
    hoursPerWeek: '4–5',
    about:
      'Search is still where most people start. This course covers how search engines crawl and rank pages, how to research what your audience searches for, and how to plan and write content that earns its place.',
    outcomes: [
      'Explain crawling, indexing and ranking in plain words',
      'Research keywords and group them by intent',
      'Write titles, descriptions and pages that match intent',
      'Fix common technical issues: speed, mobile, structure',
      'Plan a content calendar and measure it',
    ],
    audience: ['Content writers and editors', 'Small business owners with a website', 'Marketers moving into search'],
    prerequisites: ['Digital marketing foundations, or similar experience'],
    modules: [
      {
        title: 'How search works',
        lessons: ['Crawling and indexing', 'Ranking signals', 'Search Console basics'],
        project: 'Audit how one site appears in search',
      },
      {
        title: 'Keyword research',
        lessons: ['Search intent', 'Finding and grouping keywords', 'Choosing what to write first'],
        project: 'A keyword map for ten pages',
      },
      {
        title: 'On-page and technical SEO',
        lessons: ['Titles, headings and descriptions', 'Internal links', 'Speed and mobile', 'Structured data'],
        project: 'An on-page checklist applied to one page',
      },
      {
        title: 'Content that lasts',
        lessons: ['Briefs and outlines', 'Writing for people first', 'Updating old content', 'Measuring results'],
        project: 'A three-month content calendar',
      },
    ],
    resources: [
      {
        label: 'SEO Starter Guide',
        by: 'Google Search Central',
        url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
      },
      { label: "Beginner's Guide to SEO", by: 'Moz', url: 'https://moz.com/beginners-guide-to-seo' },
      { label: 'Search documentation', by: 'Google Search Central', url: 'https://developers.google.com/search/docs' },
    ],
  },
  {
    slug: 'ads-and-analytics',
    category: 'marketing',
    title: 'Paid ads and analytics',
    tagline: 'Run small, measurable ad campaigns and read the data honestly.',
    level: 'Intermediate',
    weeks: 6,
    hoursPerWeek: '4–5',
    about:
      'Spend a little, learn a lot. You will set up tracking first, then run search and social campaigns with a test budget, and finish by reading reports to decide what to keep, change or stop.',
    outcomes: [
      'Set up analytics, conversions and UTM tags',
      'Structure a search campaign around intent',
      'Target and write ads for social platforms',
      'Read cost, conversion and return metrics',
      'Run a simple A/B test and judge the result',
    ],
    audience: ['Marketers who will manage ad budgets', 'Founders testing demand for a product'],
    prerequisites: ['Digital marketing foundations', 'Comfort with spreadsheets'],
    modules: [
      {
        title: 'Tracking first',
        lessons: ['Analytics properties and events', 'Conversions', 'UTM parameters'],
        project: 'A tracking plan for one landing page',
      },
      {
        title: 'Search ads',
        lessons: ['Campaigns, ad groups, keywords', 'Match types and negatives', 'Writing ads that fit the search'],
        project: 'A search campaign draft',
      },
      {
        title: 'Social ads',
        lessons: ['Audiences and lookalikes', 'Creative that stops the scroll', 'Budgets and bidding'],
        project: 'Three ad variations for one audience',
      },
      {
        title: 'Reading the numbers',
        lessons: ['CTR, CPC, CPA, ROAS', 'Attribution and its limits', 'A/B tests without fooling yourself'],
        project: 'A one-page campaign report with a decision',
      },
    ],
    resources: [
      { label: 'Analytics Help Center', by: 'Google', url: 'https://support.google.com/analytics' },
      { label: 'Google Ads certifications', by: 'Google Skillshop', url: 'https://skillshop.withgoogle.com/' },
      { label: 'Meta Blueprint', by: 'Meta', url: 'https://www.facebook.com/business/learn' },
    ],
  },

  // AI
  {
    slug: 'ai-for-everyday-work',
    category: 'ai',
    title: 'AI for everyday work',
    tagline: 'Use AI assistants well: clear prompts, checked answers, real time saved.',
    level: 'Beginner',
    weeks: 3,
    hoursPerWeek: '2–3',
    about:
      'A practical course for people who want AI to help with writing, research and analysis without trusting it blindly. You will learn what these models are good and bad at, how to ask clearly, and how to check what comes back.',
    outcomes: [
      'Explain what a language model does and does not know',
      'Write prompts with context, examples and a clear format',
      'Break bigger tasks into steps an assistant can handle',
      'Check answers and spot made-up facts',
      'Use AI responsibly with private or sensitive data',
    ],
    audience: ['Office workers, students and teachers', 'Anyone who has tried AI and got mixed results'],
    prerequisites: ['None'],
    modules: [
      {
        title: 'What AI is',
        lessons: ['From rules to learning', 'How a language model writes', 'Strengths and blind spots'],
        project: 'A list of five tasks in your week AI could help with',
      },
      {
        title: 'Asking well',
        lessons: ['Context and role', 'Examples and format', 'Iterating on a prompt'],
        project: 'A reusable prompt for one recurring task',
      },
      {
        title: 'Bigger tasks',
        lessons: ['Summaries and research', 'Drafting and editing', 'Working with tables and data'],
        project: 'A report drafted with AI and checked by you',
      },
      {
        title: 'Using it responsibly',
        lessons: ['Checking facts and sources', 'Privacy and confidential data', 'When not to use AI'],
        project: 'Personal rules for AI at work',
      },
    ],
    resources: [
      { label: 'Elements of AI', by: 'University of Helsinki', url: 'https://www.elementsofai.com/' },
      {
        label: 'Prompt engineering guide',
        by: 'Anthropic',
        url: 'https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview',
      },
      { label: 'Educational courses', by: 'Anthropic', url: 'https://github.com/anthropics/courses' },
    ],
  },
  {
    slug: 'machine-learning-foundations',
    category: 'ai',
    title: 'Machine learning foundations',
    tagline: 'How models learn from data, explained with code you run yourself.',
    level: 'Intermediate',
    weeks: 8,
    hoursPerWeek: '5–6',
    about:
      'The ideas behind modern AI, built up step by step. You will train simple models, see why they fail, and finish with a small neural network that you understand line by line.',
    outcomes: [
      'Frame a problem as classification or regression',
      'Prepare data and split it fairly',
      'Train, evaluate and compare models',
      'Explain gradient descent and overfitting',
      'Build and train a small neural network',
    ],
    audience: ['Developers who want to understand AI', 'Analysts moving into data science'],
    prerequisites: ['Basic Python', 'High-school algebra'],
    modules: [
      {
        title: 'Learning from data',
        lessons: ['Features and labels', 'Training and test sets', 'Linear regression'],
        project: 'Predict a number from a small public dataset',
      },
      {
        title: 'Classification',
        lessons: ['Logistic regression', 'Accuracy, precision, recall', 'Overfitting and regularisation'],
        project: 'A classifier with an honest evaluation',
      },
      {
        title: 'Neural networks',
        lessons: ['Neurons and layers', 'Gradient descent', 'Backpropagation by hand'],
        project: 'A small network written from scratch',
      },
      {
        title: 'Practice',
        lessons: ['Image models with a framework', 'Transfer learning', 'Shipping a model behind an API'],
        project: 'An image classifier you can share',
      },
    ],
    resources: [
      {
        label: 'Machine Learning Crash Course',
        by: 'Google',
        url: 'https://developers.google.com/machine-learning/crash-course',
      },
      { label: 'Neural networks', by: '3Blue1Brown', url: 'https://www.3blue1brown.com/topics/neural-networks' },
      { label: 'Practical Deep Learning', by: 'fast.ai', url: 'https://course.fast.ai/' },
    ],
  },
  {
    slug: 'building-with-llms',
    category: 'ai',
    title: 'Building apps with LLMs',
    tagline: 'Add language models to real products: APIs, tools, retrieval and evaluation.',
    level: 'Intermediate',
    weeks: 6,
    hoursPerWeek: '5–6',
    about:
      'For developers who want to ship AI features. You will call a model API, give it tools, ground it in your own documents, and measure whether it is actually getting better.',
    outcomes: [
      'Call a model API and handle streaming and errors',
      'Design prompts and structured outputs for code',
      'Let a model call your functions (tool use)',
      'Answer questions from your own documents (retrieval)',
      'Evaluate quality with test sets instead of vibes',
    ],
    audience: ['Web and backend developers', 'Product engineers adding AI features'],
    prerequisites: ['Comfort with one programming language', 'Basic HTTP and JSON'],
    modules: [
      {
        title: 'First calls',
        lessons: ['Messages, roles and tokens', 'Streaming', 'Costs and limits'],
        project: 'A command-line chat',
      },
      {
        title: 'Reliable outputs',
        lessons: ['System prompts', 'Structured JSON output', 'Handling refusals and errors'],
        project: 'A text-to-structured-data extractor',
      },
      {
        title: 'Tools and retrieval',
        lessons: ['Tool use', 'Embeddings and search', 'Grounding answers with sources'],
        project: 'A question-answering bot over your notes',
      },
      {
        title: 'Evaluation and shipping',
        lessons: ['Building a test set', 'Automatic and human grading', 'Safety and privacy in production'],
        project: 'An evaluation report for your bot',
      },
    ],
    resources: [
      { label: 'Developer documentation', by: 'Anthropic', url: 'https://docs.claude.com/' },
      { label: 'LLM Course', by: 'Hugging Face', url: 'https://huggingface.co/learn/llm-course' },
      { label: 'Neural Networks: Zero to Hero', by: 'Andrej Karpathy', url: 'https://karpathy.ai/zero-to-hero.html' },
    ],
  },

  // Web development
  {
    slug: 'html-and-css',
    category: 'web',
    title: 'HTML and CSS from zero',
    tagline: 'Build real pages that look right on every screen.',
    level: 'Beginner',
    weeks: 5,
    hoursPerWeek: '4–5',
    about:
      'Every website starts here. You will write semantic HTML, style it with modern CSS, lay pages out with Flexbox and Grid, and publish a small site of your own.',
    outcomes: [
      'Structure content with semantic HTML',
      'Style text, colour and spacing with CSS',
      'Lay out pages with Flexbox and Grid',
      'Make pages work on phones and large screens',
      'Publish a site on the web for free',
    ],
    audience: ['Complete beginners', 'Designers who want to build what they draw', 'Marketers who edit websites'],
    prerequisites: ['None'],
    modules: [
      {
        title: 'HTML',
        lessons: ['Elements and attributes', 'Headings, lists, links, images', 'Forms', 'Accessibility basics'],
        project: 'A single-page profile',
      },
      {
        title: 'CSS basics',
        lessons: ['Selectors and the cascade', 'The box model', 'Typography and colour'],
        project: 'Style your profile page',
      },
      {
        title: 'Layout',
        lessons: ['Flexbox', 'Grid', 'Responsive design and media queries'],
        project: 'A three-page responsive site',
      },
      {
        title: 'Publishing',
        lessons: ['Files and folders', 'Free hosting', 'Domains and HTTPS'],
        project: 'Your site, live on the internet',
      },
    ],
    resources: [
      {
        label: 'Learn web development',
        by: 'MDN',
        url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
      },
      { label: 'Learn CSS', by: 'web.dev', url: 'https://web.dev/learn/css' },
      { label: 'Flexbox Froggy', by: 'Codepip', url: 'https://flexboxfroggy.com/' },
    ],
  },
  {
    slug: 'javascript-and-react',
    category: 'web',
    title: 'JavaScript and React',
    tagline: 'Make pages interactive, then build apps with components.',
    level: 'Intermediate',
    weeks: 8,
    hoursPerWeek: '5–6',
    about:
      'Learn the language of the browser properly before reaching for a framework, then build interfaces with React and TypeScript the way teams do today.',
    outcomes: [
      'Write modern JavaScript: functions, objects, modules',
      'Work with the DOM and events',
      'Fetch data with async/await',
      'Build React apps with components, state and effects',
      'Add types with TypeScript',
    ],
    audience: ['People who finished HTML and CSS', 'Backend developers moving to the front end'],
    prerequisites: ['HTML and CSS from zero'],
    modules: [
      {
        title: 'The language',
        lessons: ['Values, variables, functions', 'Arrays and objects', 'Modules'],
        project: 'A small text-based game',
      },
      {
        title: 'The browser',
        lessons: ['The DOM', 'Events', 'Fetch and async/await', 'Local storage'],
        project: 'A to-do list that remembers',
      },
      {
        title: 'React',
        lessons: ['Components and props', 'State', 'Effects and data fetching', 'Routing'],
        project: 'A searchable movie or book list',
      },
      {
        title: 'TypeScript',
        lessons: ['Types and interfaces', 'Typing React components', 'Working with an API'],
        project: 'Port your React app to TypeScript',
      },
    ],
    resources: [
      { label: 'The Modern JavaScript Tutorial', by: 'javascript.info', url: 'https://javascript.info/' },
      { label: 'Learn React', by: 'React', url: 'https://react.dev/learn' },
      {
        label: 'TypeScript Handbook',
        by: 'Microsoft',
        url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
      },
    ],
  },
  {
    slug: 'backend-and-apis',
    category: 'web',
    title: 'Backend and APIs',
    tagline: 'Servers, databases and the HTTP that connects them.',
    level: 'Intermediate',
    weeks: 8,
    hoursPerWeek: '5–6',
    about:
      'Build the part of the web users never see. You will learn how HTTP works, write an API in Go, store data in PostgreSQL, and add sign-in the safe way.',
    outcomes: [
      'Explain requests, responses, status codes and headers',
      'Write an HTTP API with routing and validation',
      'Model data and query it with SQL',
      'Store passwords and sessions safely',
      'Test and deploy a small service',
    ],
    audience: ['Front-end developers going full stack', 'Programmers new to the web'],
    prerequisites: ['Basic programming in any language'],
    modules: [
      {
        title: 'HTTP',
        lessons: ['Requests and responses', 'Methods and status codes', 'JSON APIs and REST'],
        project: 'Explore a public API with curl',
      },
      {
        title: 'A server in Go',
        lessons: ['Go basics', 'Handlers and routing', 'Validation and errors'],
        project: 'A notes API kept in memory',
      },
      {
        title: 'Databases',
        lessons: ['Tables and relations', 'SQL queries', 'Migrations'],
        project: 'Move the notes API to PostgreSQL',
      },
      {
        title: 'Production',
        lessons: ['Passwords and sessions', 'Testing', 'Logging and deployment'],
        project: 'A deployed API with sign-in',
      },
    ],
    resources: [
      { label: 'HTTP', by: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' },
      { label: 'A Tour of Go', by: 'The Go Authors', url: 'https://go.dev/tour/' },
      {
        label: 'PostgreSQL tutorial',
        by: 'PostgreSQL',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    ],
  },

  // Tech foundations
  {
    slug: 'command-line-and-git',
    category: 'tech',
    title: 'The command line and Git',
    tagline: 'The two tools every technical job takes for granted.',
    level: 'Beginner',
    weeks: 3,
    hoursPerWeek: '3–4',
    about:
      'Stop fearing the terminal. You will move around files, automate small jobs with scripts, and keep every change you make in Git, alone and with a team on GitHub.',
    outcomes: [
      'Navigate and manage files from the shell',
      'Combine commands with pipes and write small scripts',
      'Track changes with commits and branches',
      'Collaborate through pull requests',
      'Recover from common Git mistakes',
    ],
    audience: ['Anyone starting in tech', 'Designers, analysts and marketers who work with developers'],
    prerequisites: ['None'],
    modules: [
      {
        title: 'The shell',
        lessons: ['Files and directories', 'Pipes and redirection', 'Finding things'],
        project: 'Organise a messy folder with commands',
      },
      {
        title: 'Scripting',
        lessons: ['Variables and loops', 'Arguments', 'Scheduling a job'],
        project: 'A backup script',
      },
      {
        title: 'Git alone',
        lessons: ['Commits', 'Branches and merges', 'Undoing things'],
        project: 'A repository with a clean history',
      },
      {
        title: 'Git with others',
        lessons: ['Sharing work on GitHub', 'Pull requests and reviews', 'Resolving conflicts'],
        project: 'Contribute a change to a friend’s repository',
      },
    ],
    resources: [
      { label: 'The Missing Semester', by: 'MIT', url: 'https://missing.csail.mit.edu/' },
      { label: 'Pro Git', by: 'Scott Chacon and Ben Straub', url: 'https://git-scm.com/book/en/v2' },
      { label: 'GitHub Skills', by: 'GitHub', url: 'https://skills.github.com/' },
    ],
  },
  {
    slug: 'linux-docker-cloud',
    category: 'tech',
    title: 'Linux, Docker and the cloud',
    tagline: 'Run software on servers you control, the same way every time.',
    level: 'Intermediate',
    weeks: 6,
    hoursPerWeek: '4–5',
    about:
      'Learn how servers work and how teams ship software to them. You will manage a Linux machine, package an app in a container, and run it on a small cloud server with automatic builds.',
    outcomes: [
      'Manage users, permissions, processes and services on Linux',
      'Write a Dockerfile and a Compose file',
      'Rent and secure a small cloud server',
      'Put an app behind HTTPS',
      'Build and deploy automatically on every push',
    ],
    audience: ['Developers who want to deploy their own work', 'People moving into DevOps'],
    prerequisites: ['The command line and Git'],
    modules: [
      {
        title: 'Linux',
        lessons: ['Users and permissions', 'Processes and services', 'Packages and logs'],
        project: 'Set up a Linux machine from scratch',
      },
      {
        title: 'Containers',
        lessons: ['Images and containers', 'Dockerfiles', 'Compose and volumes'],
        project: 'Containerise a small web app and its database',
      },
      {
        title: 'A server of your own',
        lessons: ['SSH and keys', 'Firewalls and updates', 'Reverse proxy and HTTPS'],
        project: 'Your app on a public address with HTTPS',
      },
      {
        title: 'Automation',
        lessons: ['Continuous integration', 'Automatic deployment', 'Backups and monitoring'],
        project: 'A pipeline that tests and deploys on push',
      },
    ],
    resources: [
      { label: 'The Linux Command Line', by: 'William Shotts', url: 'https://linuxcommand.org/tlcl.php' },
      { label: 'Get started', by: 'Docker', url: 'https://docs.docker.com/get-started/' },
      {
        label: 'Community tutorials',
        by: 'DigitalOcean',
        url: 'https://www.digitalocean.com/community/tutorials',
      },
    ],
  },
  {
    slug: 'security-basics',
    category: 'tech',
    title: 'Security basics',
    tagline: 'Understand common attacks so you can build and work safely.',
    level: 'Beginner',
    weeks: 4,
    hoursPerWeek: '3–4',
    about:
      'Security is part of everyone’s job. You will learn how accounts get taken over, how the most common web attacks work, and the habits and defences that stop them.',
    outcomes: [
      'Protect accounts with password managers and two-factor sign-in',
      'Recognise phishing and social engineering',
      'Explain the OWASP Top 10 in plain words',
      'Find and fix injection and cross-site scripting bugs in a lab',
      'Handle secrets and personal data carefully',
    ],
    audience: ['Developers', 'Anyone who handles customer data'],
    prerequisites: ['Basic web knowledge helps'],
    modules: [
      {
        title: 'Personal security',
        lessons: ['Passwords and managers', 'Two-factor sign-in', 'Phishing'],
        project: 'Secure your own accounts',
      },
      {
        title: 'How the web is attacked',
        lessons: ['The OWASP Top 10', 'Injection', 'Cross-site scripting'],
        project: 'Solve three beginner labs',
      },
      {
        title: 'Building safely',
        lessons: ['Authentication and sessions', 'Access control', 'Secrets and configuration'],
        project: 'A security review of a small app',
      },
      {
        title: 'Data and incidents',
        lessons: ['Personal data and privacy', 'Logging without leaking', 'What to do when something goes wrong'],
        project: 'A one-page incident checklist',
      },
    ],
    resources: [
      { label: 'OWASP Top 10', by: 'OWASP', url: 'https://owasp.org/www-project-top-ten/' },
      { label: 'Web Security Academy', by: 'PortSwigger', url: 'https://portswigger.net/web-security' },
      { label: 'Web security', by: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/Security' },
    ],
  },
];

export function categoryOf(id: CategoryId): Category {
  const found = categories.find((c) => c.id === id);
  if (!found) throw new Error(`unknown category ${id}`);
  return found;
}

export function lessonCount(course: Course): number {
  return course.modules.reduce((n, m) => n + m.lessons.length, 0);
}
