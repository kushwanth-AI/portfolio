import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Code2,
  Cloud,
  Database,
  FileCode2,
  FileText,
  GraduationCap,
  HeartPulse,
  Languages,
  Layers3,
  Mail,
  MapPin,
  Menu,
  Mic,
  MessageSquare,
  Moon,
  Palette,
  Quote,
  Rocket,
  Search,
  Send,
  Server,
  ShieldCheck,
  Stethoscope,
  Sparkles,
  Sun,
  TerminalSquare,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import {
  SiPython,
  SiFastapi,
  SiReact,
  SiLanggraph,
  SiLangchain,
  SiOpenai,
  SiClaude,
  SiModelcontextprotocol,
  SiDocker,
  SiPostgresql,
  SiGithub,
  SiRedis,
} from 'react-icons/si'
import { FaAws } from 'react-icons/fa6'
// Profile photo as WebP, generated from src/assets/kushwanth.png (kept as the source file):
// 256px covers every avatar placement (max ~58 CSS px, up to 4x density); 640/896 serve the gallery tile.
import kushwanthAvatar from './assets/kushwanth-256.webp'
import kushwanthPhoto640 from './assets/kushwanth-640.webp'
import kushwanthPhoto896 from './assets/kushwanth-896.webp'
import AvatarBadge from './components/AvatarBadge'
import InteractiveNetworkBackground from './components/InteractiveNetworkBackground'
import InteractiveStripeVisualization from './components/InteractiveStripeVisualization'
import { DEFAULT_VIZ_THEME, VIZ_THEMES } from './components/vizThemes'
import MouseGlowBackground from './components/MouseGlowBackground'

const technologies = [
  { name: 'Python', Icon: SiPython, color: '#FFD43B' },
  { name: 'FastAPI', Icon: SiFastapi, color: '#05B6A2' },
  { name: 'React', Icon: SiReact, color: '#61DAFB' },
  { name: 'LangGraph', Icon: SiLanggraph, color: '#A78BFA' },
  { name: 'LangChain', Icon: SiLangchain, color: '#2ECC71' },
  { name: 'PostgreSQL', Icon: SiPostgresql, color: '#5B9BD5' },
  { name: 'OpenAI', Icon: SiOpenai, color: '#E5ECF6' },
  { name: 'Anthropic', Icon: SiClaude, color: '#D97757' },
  { name: 'Docker', Icon: SiDocker, color: '#2496ED' },
  { name: 'GitHub', Icon: SiGithub, color: '#E5ECF6' },
  { name: 'AWS', Icon: FaAws, color: '#FF9900' },
  { name: 'MCP', Icon: SiModelcontextprotocol, color: '#CBD7E8' },
  { name: 'Vector DB', Icon: Database, color: '#00D4FF' },
  { name: 'Redis', Icon: SiRedis, color: '#DC382D' },
]

// Sections temporarily hidden until genuine content exists. Their data, components and markup are
// all kept below: set a flag back to true to restore the section and its navigation link together.
const SECTION_VISIBILITY = {
  blogs: false, // the three posts have no published articles yet
  testimonials: false, // sample names and placeholder feedback
  gallery: true, // local images in public/images/gallery (custom illustrations + profile photo)
}

const allNavItems = [
  { label: 'About', href: '#about' },
  { label: 'Skills', href: '#skills' },
  { label: 'Projects', href: '#projects' },
  { label: 'Blogs', href: '#blogs' },
  { label: 'Testimonials', href: '#testimonials' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Experience', href: '#experience' },
  { label: 'Contact', href: '#contact' },
]

// Navigation only links to sections that are rendered, so no link can point at a hidden section.
const navItems = allNavItems.filter((item) => SECTION_VISIBILITY[item.href.slice(1)] !== false)

const highlights = [
  {
    icon: BrainCircuit,
    title: 'LLM & Agent Systems',
    text: 'Building multi-step AI agents that automate complex enterprise workflows using LangChain & LangGraph.',
  },
  {
    icon: Layers3,
    title: 'RAG & Knowledge Retrieval',
    text: 'Production-grade RAG pipelines with vector databases for semantic search over large knowledge bases.',
  },
  {
    icon: Code2,
    title: 'FastAPI Backend Engineering',
    text: 'Secure, scalable REST APIs integrating LLM models with backend systems, databases, and enterprise platforms at production scale.',
  },
  {
    icon: Database,
    title: 'Data Analytics & BI',
    text: 'End-to-end data pipelines and Power BI dashboards transforming raw enterprise data into business insights.',
  },
]

const skills = [
  {
    icon: BrainCircuit,
    title: 'AI & LLM Engineering',
    tags: ['LangChain', 'LangGraph', 'OpenAI API', 'AI Agents', 'MCP', 'Prompt Engineering'],
  },
  {
    icon: Sparkles,
    title: 'RAG & Knowledge Systems',
    tags: ['RAG Pipelines', 'Knowledge Retrieval', 'Vector Databases', 'NLP', 'Embeddings', 'Semantic Search'],
  },
  {
    icon: Code2,
    title: 'Backend & APIs',
    tags: ['Python', 'FastAPI', 'RESTful APIs', 'SQL Generation', 'Microservices'],
  },
  {
    icon: ShieldCheck,
    title: 'Auth & Security',
    tags: ['Microsoft Entra ID', 'JWT', 'OAuth 2.0', 'SSO', 'RBAC'],
  },
  {
    icon: Database,
    title: 'Databases',
    tags: ['PostgreSQL', 'Oracle', 'Pinecone', 'Chroma', 'MySQL', 'Neo4j'],
  },
  {
    icon: TerminalSquare,
    title: 'Data Analytics',
    tags: ['Pandas', 'NumPy', 'Power BI', 'Matplotlib', 'Excel', 'Seaborn'],
  },
  {
    icon: Code2,
    title: 'Dev Tools & Cloud',
    tags: ['Git', 'GitHub', 'Docker', 'VS Code', 'Azure', 'Linux'],
  },
  {
    icon: ArrowUpRight,
    title: 'Web & Integration',
    tags: ['HTML/CSS', 'JavaScript', 'Webhook', 'API Integration', 'Postman'],
  },
]

// Projects grouped under an organization render as one block above the general project grid.
// Copy here is deliberately scoped: team vs. personal responsibility is stated explicitly.
const ahllGroup = {
  name: 'Apollo Health & Lifestyle Limited',
  shortName: 'AHLL',
  projects: [
    {
      id: 'hey-apollo',
      status: 'Current Project',
      statusTone: 'in-progress',
      category: 'Healthcare · Enterprise AI · Voice AI',
      title: 'Hey Apollo — Multilingual Voice-Based Hospital Service Request Application',
      description:
        'A multilingual voice application that lets hospital inpatients raise non-clinical service requests such as food, housekeeping, maintenance and linen simply by speaking. Patients say “Hey Apollo”, and the application records the request, transcribes it in English, Hindi, Telugu, Tamil, Kannada or Malayalam, understands one or more requests from a single utterance, applies clinical safety checks, routes valid requests to Apollo’s hospital ticketing systems and replies with a localised voice response.',
      statusNote:
        'Worked on the application’s multilingual voice-based service request workflows, spanning wake-word detection, speech recognition, hybrid AI intent understanding, clinical safety checks and hospital ticketing API integration.',
      stack: ['Flutter', 'Picovoice Porcupine', 'Python', 'FastAPI', 'OpenAI', 'Sarvam AI', 'Whisper', 'Embeddings', 'Vector Search', 'PostgreSQL', 'SQLAlchemy', 'Redis', 'Docker', 'Langfuse'],
      visual: 'voice',
      features: [
        { icon: Languages, title: 'Six Languages', text: 'Multilingual voice interactions with language-aware speech recognition' },
        { icon: BrainCircuit, title: 'Multi-Request AI', text: 'Several service requests understood from a single utterance' },
        { icon: ShieldCheck, title: 'Clinical Safety', text: 'Clinical concerns kept out of routine service tickets' },
      ],
      details: {
        intro:
          'Hey Apollo is one integrated application: an Android Flutter app with on-device Picovoice Porcupine wake-word detection, connected to a Python FastAPI service layer that handles multilingual speech recognition, AI intent understanding, healthcare safety checks and hospital service request routing. Porcupine only detects the wake word; speech recognition and intent understanding happen after the recording is captured.',
        workflowTitle: 'End-to-end application workflow',
        workflow: [
          { title: 'Wake-word detection', text: 'Picovoice Porcupine detects “Hey Apollo” or “Ok Apollo” on the device.' },
          { title: 'Voice recording', text: 'The app captures 16 kHz mono WAV audio; amplitude-based voice activity detection identifies when the patient stops speaking.' },
          { title: 'Multilingual speech recognition', text: 'Sarvam AI or OpenAI Whisper is selected by language, returning the transcript and detected language.' },
          { title: 'AI intent understanding', text: 'Hybrid semantic intent classification extracts one or more service requests from the utterance.' },
          { title: 'Healthcare safety checks', text: 'Clinical concerns are detected and handled with a safety response instead of a routine ticket.' },
          { title: 'Service request routing', text: 'Validated requests are mapped to hospital departments and raised through Apollo’s hospital ticketing APIs.' },
          { title: 'Request outcome', text: 'The outcome and a localised response are returned to the app.' },
          { title: 'Localised voice response', text: 'The app shows the ticket details and plays the reply through text-to-speech in the patient’s language.' },
          { title: 'Ready for the next request', text: 'Wake-word listening resumes once the interaction completes.' },
        ],
        sections: [
          {
            title: 'Wake word & voice capture',
            items: [
              'Android Flutter app with the porcupine_flutter package and native Android Porcupine integration',
              'Custom keyword models for “Hey Apollo” and “Ok Apollo”',
              'On-device wake-word detection, in-app and through an optional Android foreground service',
              '16 kHz mono recording with amplitude-based voice activity detection',
            ],
          },
          {
            title: 'Speech processing',
            items: [
              'Sarvam AI speech-to-text and OpenAI Whisper',
              'Automatic language identification',
              'Language-aware provider routing',
              'Sarvam AI and OpenAI text-to-speech',
            ],
          },
          {
            title: 'AI intent understanding',
            items: [
              'Hybrid semantic intent classification using deterministic phrase matching, embedding-based vector retrieval and LLM fallback',
              'OpenAI text-embedding-3-small for semantic retrieval; OpenAI chat models for classification fallback',
              'Retrieval-augmented shortlist grounds the classifier in a curated hospital service-task catalogue',
              'Multi-intent extraction with department and sub-department validation',
              'Confidence-based clarification handling',
            ],
          },
          {
            title: 'Healthcare safety',
            items: [
              'Clinical concern detection and clinical safety guardrails',
              'Clinical concerns are not processed as routine service tickets',
              'Localised safety responses',
            ],
          },
          {
            title: 'Hospital integration',
            items: [
              'Apollo hospital ticketing APIs for request creation and status retrieval',
              'Idempotency and duplicate prevention',
              'Safe retry handling and failure reconciliation',
              'Offline replay support',
            ],
          },
          {
            title: 'APIs & platform',
            items: [
              'Python 3.12 and FastAPI with versioned REST APIs',
              'Pydantic request validation',
              'Authentication and session management',
              'Standardised JSON response and error envelopes with request ID tracking',
              'Documented API contracts for the app',
            ],
          },
          {
            title: 'Data & reliability',
            items: [
              'PostgreSQL, SQLAlchemy and Alembic',
              'Redis',
              'Structured logging with PII redaction',
              'Langfuse AI observability',
            ],
          },
          {
            title: 'Operations',
            items: [
              'React operations console',
              'Docker and Nginx',
              'Pytest and Locust load testing',
            ],
          },
        ],
      },
    },
    {
      id: 'elixir',
      status: 'Previous Project',
      statusTone: 'previous',
      category: 'Healthcare Technology · Enterprise Software',
      title: 'Elixir — Enterprise Elderly-Care Management Platform',
      description:
        'Contributed to Elixir, a multi-facility elderly-care management platform that digitises resident admissions, room allocation, clinical records, medication management, inventory, care requests, family communication and billing operations.',
      scope: [
        { label: 'Role', text: 'Contributor to a multi-portal platform' },
      ],
      stack: ['TypeScript', 'Next.js', 'React', 'Node.js', 'Python', 'FastAPI', 'NestJS', 'MySQL', 'Prisma', 'Redis', 'Docker', 'AWS'],
      visual: 'eldercare',
      features: [
        { icon: Users, title: 'Four Portals', text: 'Resident, family, admin/desk and staff/caretaker' },
        { icon: Stethoscope, title: 'Clinical Records', text: 'EMR, consultations, vitals and medication' },
        { icon: ClipboardList, title: 'Facility Operations', text: 'Care requests, inventory, billing and reporting' },
      ],
      details: {
        intro:
          'Elixir is an enterprise healthcare management platform for assisted-living and elderly-care facilities. Its architecture includes a TypeScript and Next.js monorepo, a shared MySQL data layer, a Python FastAPI AI worker and an auxiliary NestJS gateway.',
        sections: [
          {
            title: 'Role-based portals',
            items: ['Resident portal', 'Family portal', 'Admin/Desk portal', 'Staff/Caretaker portal'],
          },
          {
            title: 'Residents & clinical care',
            items: [
              'Resident admission and room/bed allocation',
              'Electronic Medical Records (EMR)',
              'Clinical consultations, vitals and medication records',
              'Voice-assisted clinical dictation and AI-supported workflows',
            ],
          },
          {
            title: 'Care operations',
            items: [
              'Care requests, tasks and emergency workflows',
              'Staff assignment and request routing',
              'Inventory and pharmacy stock management',
              'Family communication and visitor management',
            ],
          },
          {
            title: 'Administration & billing',
            items: [
              'GST invoicing, payments and resident billing',
              'Multi-facility administration and reporting',
              'Apollo Care Console integration through SSO and APIs',
            ],
          },
        ],
        stackGroups: [
          { label: 'Apps & monorepo', items: ['TypeScript', 'Next.js', 'React', 'Turborepo', 'pnpm'] },
          { label: 'Services', items: ['Node.js', 'Python', 'FastAPI', 'NestJS', 'Redis', 'BullMQ'] },
          { label: 'Data', items: ['MySQL', 'Prisma'] },
          { label: 'AI & voice', items: ['OpenAI', 'Anthropic Claude', 'Google Gemini', 'Sarvam AI', 'Whisper', 'ElevenLabs'] },
          { label: 'Infrastructure & CI', items: ['Docker', 'Docker Compose', 'AWS S3', 'AWS ECR', 'Nginx', 'GitHub Actions', 'Jenkins'] },
          { label: 'Testing', items: ['Vitest', 'pytest'] },
        ],
      },
    },
  ],
}

const projects = [
  {
    status: 'Completed',
    statusBadge: 'Completed',
    company: 'Enterprise AI',
    category: 'Enterprise AI Architecture',
    title: 'AI-Driven SQL Generation using Knowledge Graph',
    description:
      'Intelligent system that translates natural language into optimized SQL queries using knowledge graphs, allowing non-technical users to query complex enterprise databases without writing SQL. Integrates graph-based schema understanding with LLM reasoning for accurate, context-aware query generation.',
    stack: ['Python', 'LangGraph', 'Knowledge Graph', 'FastAPI', 'LLM', 'Neo4j', 'PostgreSQL'],
    lines: ['w-92', 'w-76', 'w-58'],
    visual: 'sql',
    features: [
      { icon: Sparkles, title: 'Smart SQL Generation', text: 'Generate complex SQL using natural language' },
      { icon: Layers3, title: 'Knowledge Graph', text: 'Graph-based schema understanding' },
      { icon: ShieldCheck, title: 'Enterprise Ready', text: 'Secure, scalable, and production-grade' },
    ],
  },
  {
    status: 'Completed',
    company: 'Enterprise AI',
    category: 'Knowledge Retrieval',
    title: 'Enterprise RAG (Retrieval-Augmented Generation) System',
    description:
      'Production-grade RAG pipeline enabling AI agents to retrieve and process information from enterprise knowledge bases using vector databases. Features optimized chunking strategies, hybrid search, and re-ranking for high-accuracy semantic retrieval at scale.',
    stack: ['RAG', 'LangChain', 'Pinecone', 'FAISS', 'Python', 'OpenAI', 'FastAPI'],
    lines: ['w-84', 'w-68', 'w-78'],
    visual: 'rag',
    features: [
      { icon: Search, title: 'Intelligent Retrieval', text: 'Semantic search across enterprise data sources' },
      { icon: BrainCircuit, title: 'AI Agent Ready', text: 'Built for autonomous AI agents' },
      { icon: Server, title: 'Vector Database', text: 'Stacked retrieval and embedding pipeline' },
    ],
  },
  {
    status: 'Completed',
    company: 'Enterprise AI',
    category: 'Predictive Maintenance',
    title: 'Asset Health Care - Real-Time Asset Monitoring System',
    description:
      'Real-time monitoring platform for enterprise asset health tracking with AI-powered anomaly detection to predict failures before they occur, reducing downtime across critical infrastructure. Designed RESTful APIs for live sensor data ingestion and alert management.',
    stack: ['Python', 'FastAPI', 'Predictive Maintenance', 'K-means', 'Clustering', 'Anomaly Detection', 'PostgreSQL'],
    lines: ['w-72', 'w-88', 'w-52'],
    visual: 'monitoring',
    features: [
      { icon: Database, title: 'Live Telemetry', text: 'Realtime asset health signals and alerts' },
      { icon: BrainCircuit, title: 'Anomaly Detection', text: 'AI patterns for predictive maintenance' },
      { icon: ShieldCheck, title: 'Risk Reduction', text: 'Detect issues before critical downtime' },
    ],
  },
  {
    status: 'Completed',
    company: 'Analytics',
    category: 'Reporting Dashboards',
    title: 'Data Analytics & Reporting Dashboards',
    description:
      'Analyzed large-scale clinical datasets using Python by performing data cleaning and preprocessing with Pandas and NumPy. Conducted EDA to identify patterns and anomalies, and created visualizations using Matplotlib and Seaborn to generate actionable insights.',
    stack: ['Python', 'Pandas', 'Seaborn', 'SQL', 'NumPy', 'Excel', 'Matplotlib'],
    lines: ['w-88', 'w-56', 'w-72'],
    visual: 'analytics',
    features: [
      { icon: Database, title: 'Data Pipeline', text: 'Clean, transform, and model enterprise data' },
      { icon: Layers3, title: 'BI Dashboards', text: 'Clear reporting for business stakeholders' },
      { icon: Sparkles, title: 'Insight Layer', text: 'Turn raw datasets into decisions' },
    ],
  },
]

const blogs = [
  {
    title: 'Designing Reliable Multi-Agent AI Workflows',
    description:
      'A practical look at how orchestration, memory, tools, and guardrails shape dependable AI agents for real users.',
    category: 'AI',
    date: 'May 12, 2026',
  },
  {
    title: 'From APIs to Products: Lessons in FastAPI Delivery',
    description:
      'Notes from building clean backend services that connect LLM features with secure enterprise systems.',
    category: 'Web Development',
    date: 'Apr 28, 2026',
  },
  {
    title: 'My Learning Journey Through RAG Systems',
    description:
      'How chunking, embeddings, retrieval quality, and evaluation changed the way I approach knowledge applications.',
    category: 'Learning Journey',
    date: 'Mar 17, 2026',
  },
]

const testimonials = [
  {
    name: 'Priya Sharma',
    role: 'Product Manager',
    initials: 'PS',
    text: 'Kushwanth brings a rare mix of AI depth and product thinking. He explains complex ideas clearly and moves quickly from prototype to usable solution.',
  },
  {
    name: 'Rahul Mehta',
    role: 'Senior Backend Engineer',
    initials: 'RM',
    text: 'His API work is thoughtful, reliable, and easy to integrate. He pays attention to edge cases while keeping the implementation clean.',
  },
  {
    name: 'Ananya Reddy',
    role: 'Data Analytics Lead',
    initials: 'AR',
    text: 'Kushwanth turns ambiguous business requirements into practical AI and analytics workflows that teams can actually use.',
  },
]

// Local gallery images live in public/images/gallery. The workspace image is a large PNG, so it
// also ships as WebP (full size and 960w) for the srcset; the PNG stays as the fallback src.
// Order matters: with grid-auto-flow: dense, tall + wide + medium tiles pack into even bands.
// position = object-position focal point, so cover-cropping keeps each image's key subject.
const galleryItems = [
  {
    title: 'Kushwanth',
    caption: 'Kushwanth Yantrapati, AI Solutions Engineer.',
    category: 'Workspace',
    size: 'tile-tall',
    image: kushwanthPhoto896,
    srcSet: `${kushwanthPhoto640} 640w, ${kushwanthPhoto896} 896w`,
    alt: 'Portrait of Kushwanth Yantrapati',
    width: 896,
    height: 1152,
  },
  {
    title: 'AI Engineering Workspace',
    caption: 'Illustrative scene of an AI development setup: agent code, a RAG architecture diagram and analytics.',
    category: 'Workspace',
    size: 'tile-wide',
    image: '/images/gallery/ai-engineering-workspace.png',
    srcSet: '/images/gallery/ai-engineering-workspace-960.webp 960w, /images/gallery/ai-engineering-workspace.webp 1672w',
    alt: 'Illustration of a dual-monitor desk at night showing Python agent code and an AI agent architecture diagram',
    position: 'center 45%',
    width: 1672,
    height: 941,
  },
  {
    title: 'Continuous Learning & Development',
    caption: 'Ongoing study in LLM applications, RAG, agentic AI, system design and data engineering.',
    category: 'Certifications',
    size: 'tile-medium',
    image: '/images/gallery/learning-certifications.jpg',
    alt: 'Illustration of a desk with a stack of books on LLM applications, RAG systems, agentic AI, system design and data engineering',
    position: '0% center',
    width: 766,
    height: 374,
  },
  {
    title: 'Hey Apollo — Multilingual Voice AI',
    caption: 'Concept artwork for a multilingual voice-based hospital service request application. Not an app screenshot.',
    category: 'Projects',
    size: 'tile-wide',
    image: '/images/gallery/hey-apollo-voice-ai.jpg',
    alt: 'Concept illustration of a studio microphone with voice waveforms and translation icons, titled Hey Apollo',
    position: '75% center',
    mobilePosition: '31% center',
    width: 766,
    height: 333,
  },
  {
    title: 'Elixir — Elderly-Care Platform',
    caption: 'Concept artwork for an enterprise elderly-care management platform. Not an app screenshot.',
    category: 'Projects',
    size: 'tile-medium',
    image: '/images/gallery/elixir-healthcare-platform.jpg',
    alt: 'Concept illustration of a caregiver with an elderly resident in a wheelchair, beside Elixir platform module icons',
    position: '0% center',
    width: 766,
    height: 333,
  },
  {
    title: 'RAG & Knowledge Systems',
    caption: 'Illustration of a retrieval-augmented generation flow: documents, embeddings, vector search and an LLM.',
    category: 'Projects',
    size: 'tile-wide',
    image: '/images/gallery/rag-knowledge-systems.jpg',
    alt: 'Illustration of documents flowing through a vector database stack into an LLM, labelled Retrieval Augmented Generation',
    position: '100% center',
    width: 766,
    height: 305,
  },
  {
    title: 'SQL & Data Engineering',
    caption: 'Illustrative SQL and PostgreSQL work: querying, data processing and analytics.',
    category: 'Projects',
    size: 'tile-wide',
    image: '/images/gallery/sql-data-engineering.jpg',
    alt: 'Illustration of a laptop showing a SQL query next to a list of SQL, PostgreSQL, data processing and analytics',
    position: '93% center',
    mobilePosition: '100% center',
    width: 766,
    height: 305,
  },
  {
    title: 'Asset Monitoring System',
    caption: 'Concept dashboard for real-time asset health monitoring and alerting. Figures shown are illustrative.',
    category: 'Projects',
    size: 'tile-wide',
    image: '/images/gallery/asset-monitoring-system.jpg',
    alt: 'Concept illustration of a laptop showing an asset monitoring dashboard with health, asset and alert panels',
    position: '100% center',
    width: 766,
    height: 374,
  },
  {
    title: 'Engineering Collaboration',
    caption: 'Illustrative team space for planning, design reviews and build workflows.',
    category: 'Events',
    size: 'tile-wide',
    image: '/images/gallery/engineering-collaboration.jpg',
    alt: 'Illustration of a meeting room with laptops on a table and a whiteboard showing a design, build, test, deploy flow',
    position: '0% center',
    mobilePosition: '100% center',
    width: 722,
    height: 270,
  },
]

const galleryFilters = ['All', 'Workspace', 'Projects', 'Certifications', 'Events']

const experiences = [
  {
    company: 'Apollo Health and Lifestyle Limited (AHLL)',
    role: 'AI Solutions Engineer - Agentic AI',
    type: 'Present',
    period: 'Apr 2026 - Present',
    location: 'Greater Hyderabad Area - Hybrid',
    project: 'Hey Apollo · Elixir',
    achievements: [
      'Working on Hey Apollo, a multilingual voice-based hospital service request application that lets inpatients raise non-clinical service requests by voice in English, Hindi, Telugu, Tamil, Kannada and Malayalam.',
      'The application uses Picovoice Porcupine for on-device wake-word detection, Sarvam AI and OpenAI Whisper for multilingual speech recognition, and Sarvam AI and OpenAI text-to-speech for localised voice responses.',
      'AI-powered intent understanding combines deterministic phrase matching, embedding-based vector retrieval and LLM fallback to handle multiple requests from a single utterance, with clinical safety checks that keep clinical concerns out of routine service tickets.',
      'Validated requests are raised through Apollo hospital service request APIs, with idempotency and safe retry handling.',
      'Contributed to Elixir, an enterprise elderly-care management platform with resident, family, admin/desk and staff/caretaker portals covering resident and clinical care workflows, care operations, administration and billing.',
    ],
  },
  {
    company: 'Cognitive Techware',
    role: 'AI Engineer',
    type: 'Full-time',
    period: 'June 2024 - Mar 2026',
    location: 'Hyderabad, India',
    project: 'NLP-to-SQL / AI-Driven SQL Generation',
    achievements: [
      'Designed and deployed enterprise AI agents using LangChain and LangGraph to automate complex multi-step workflows and enable natural language data interactions.',
      'Built and optimized RAG pipelines with vector databases (Pinecone, FAISS, Chroma) enabling high-accuracy semantic search over large enterprise knowledge bases.',
      'Developed secure RESTful APIs using FastAPI to integrate LLM models with backend systems, databases, and enterprise platforms at production scale.',
      'Implemented enterprise-grade authentication using Microsoft Entra ID, OAuth 2.0, and JWT to protect AI-driven applications and manage role-based user access.',
      'Engineered an AI-driven SQL generation system using knowledge graphs that translates natural language into optimized SQL queries for non-technical users.',
      'Built real-time asset monitoring system with AI-powered anomaly detection, reducing equipment downtime across critical infrastructure.',
      'Collaborated with cross-functional teams to gather requirements, iterate on AI solutions, and deliver production-ready features within sprint timelines.',
    ],
  },
  {
    company: 'IBEAP Solutions Pvt. Ltd.',
    role: 'Data Analyst Intern',
    type: 'Internship',
    period: 'June 2023 - May 2024',
    location: 'Hyderabad, India',
    achievements: [
      'Analyzed large enterprise datasets using Python (Pandas, NumPy) to extract actionable business insights and support data-driven decision making for stakeholders.',
      'Built interactive dashboards and reports in Power BI and Excel, presenting complex data findings clearly and visually to non-technical business audiences.',
      'Developed automated data processing pipelines that eliminated repetitive manual reporting, saving significant weekly effort across the analytics team.',
      'Wrote complex SQL queries to extract, transform, and load data from relational databases for downstream analytics and reporting workflows.',
    ],
  },
]
const education = [
  {
    degree: 'Bachelor of Technology (B.Tech)',
    college: 'Audisankara College of Engineering & Technology',
    period: '2021 - 2024',
    location: 'Gudur, Andhra Pradesh',
    tags: ['Electrical & Electronics Engineering', 'Internet of Things (IoT)', 'Embedded Systems', 'ESP32', 'Sensors & Actuators'],
  },
  {
    degree: 'Diploma in Electrical Engineering',
    college: 'Audisankara College of Engineering & Technology',
    period: '2019 - 2021',
    location: 'Gudur, Andhra Pradesh',
    tags: ['Electrical Fundamentals', 'Circuit Analysis', 'Troubleshooting', 'Embedded Systems'],
  },
]

const contacts = [
  {
    icon: Mail,
    label: 'Email',
    value: 'kushwanthyantrapati5@gmail.com',
    href: 'mailto:kushwanthyantrapati5@gmail.com',
  },
  {
    icon: BriefcaseBusiness,
    label: 'LinkedIn',
    value: 'kushwanth-yantrapati-48356838a',
    href: 'https://www.linkedin.com/in/kushwanth-yantrapati-48356838a/',
  },
  {
    icon: Code2,
    label: 'GitHub',
    value: 'github.com/kushwanth-AI',
    href: 'https://github.com/kushwanth-AI',
  },
  {
    icon: MapPin,
    label: 'Location',
    value: 'Hyderabad, Telangana, India',
  },
  {
    icon: MessageSquare,
    label: 'Availability',
    value: 'Building Multi-Agent Healthcare AI Systems',
    accent: true,
  },
]

function SectionHeader({ eyebrow, title, description }) {
  return (
    <div className="section-header reveal">
      <span className="section-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

function Tag({ children }) {
  return <span className="tag">{children}</span>
}

function BlogCard({ blog }) {
  return (
    <article className="blog-card reveal">
      <div className="blog-meta">
        <span>{blog.category}</span>
        <small><CalendarDays size={14} /> {blog.date}</small>
      </div>
      <h3>{blog.title}</h3>
      <p>{blog.description}</p>
      <a className="read-more" href="#contact" aria-label={`Read more about ${blog.title}`}>
        Read More
        <ArrowUpRight size={16} />
      </a>
    </article>
  )
}

function TestimonialCard({ testimonial }) {
  return (
    <article className="testimonial-card reveal">
      <Quote className="quote-mark" size={28} />
      <p>{testimonial.text}</p>
      <div className="testimonial-person">
        <span className="avatar-initials">{testimonial.initials}</span>
        <span>
          <strong>{testimonial.name}</strong>
          <small>{testimonial.role}</small>
        </span>
      </div>
    </article>
  )
}

// Gallery tiles crop with object-fit: cover, so the image must be as wide as the tile OR as wide as
// the tile height × image aspect ratio, whichever is larger. Heights mirror App.css: grid rows are
// 90px + 20px gaps (tall 6 rows = 640, large 5 = 530, wide/medium 3 = 310; one column at <=620px
// spans 4 rows = 420). Widths are upper bounds of the grid columns at each breakpoint.
const TILE_HEIGHTS = { 'tile-tall': 640, 'tile-large': 530, 'tile-wide': 310, 'tile-medium': 310 }
const GALLERY_STEP_WIDTHS = [480, 720]

function gallerySizes(item) {
  const aspect = item.width / item.height
  const spansTwoColumns = item.size === 'tile-large' || item.size === 'tile-wide'
  const cover = (height) => Math.ceil(height * aspect)
  const mobile = Math.max(590, cover(420))
  const tablet = Math.max(spansTwoColumns ? 810 : 400, cover(TILE_HEIGHTS[item.size]))
  const desktop = Math.max(spansTwoColumns ? 700 : 340, cover(TILE_HEIGHTS[item.size]))
  return `(max-width: 620px) ${mobile}px, (max-width: 880px) ${tablet}px, ${desktop}px`
}

// Explicit srcSet when an item has one; remote (Unsplash-style w=) URLs get smaller renditions up to
// the full width; single local files get none (there is only one size to choose from).
function gallerySrcSet(item) {
  if (item.srcSet) return item.srcSet
  if (!/^https?:/.test(item.image)) return undefined
  return [...GALLERY_STEP_WIDTHS.filter((w) => w < item.width), item.width]
    .map((w) => `${item.image.replace(/([?&])w=\d+/, `$1w=${w}`)} ${w}w`)
    .join(', ')
}

function GalleryCard({ item }) {
  const srcSet = gallerySrcSet(item)
  return (
    <article className={`gallery-card reveal ${item.size}`}>
      <img
        src={item.image}
        srcSet={srcSet}
        sizes={srcSet ? gallerySizes(item) : undefined}
        width={item.width}
        height={item.height}
        loading="lazy"
        decoding="async"
        alt={item.alt || item.title}
        style={
          item.position || item.mobilePosition
            ? { '--focus': item.position, '--focus-sm': item.mobilePosition }
            : undefined
        }
      />
      <div className="gallery-content">
        <span>{item.category}</span>
        <h3>{item.title}</h3>
        <p>{item.caption}</p>
      </div>
    </article>
  )
}

function ProjectVisual({ type = 'agents' }) {
  return (
    <div className={`architecture-visual visual-${type}`} aria-hidden="true">
      <div className="visual-grid" />
      <div className="visual-glow glow-one" />
      <div className="visual-glow glow-two" />

      {type === 'healthcare' && (
        <>
          <div className="hospital-scene">
            <span className="hospital-bed" />
            <span className="hospital-window" />
            <span className="hospital-cross"><HeartPulse size={22} /></span>
          </div>
          <div className="assistant-avatar">
            <BrainCircuit size={42} />
            <span className="avatar-eye eye-left" />
            <span className="avatar-eye eye-right" />
          </div>
          <div className="chat-workflow">
            <span>Symptoms</span>
            <span>Doctor</span>
            <span>Booking</span>
          </div>
          <div className="medical-ui-float">
            <span><HeartPulse size={14} /> Vitals</span>
            <span><CalendarDays size={14} /> Slot</span>
          </div>
          <i className="workflow-beam beam-one" />
          <i className="workflow-beam beam-two" />
        </>
      )}

      {type === 'voice' && (
        <>
          <div className="hospital-scene">
            <span className="hospital-bed" />
            <span className="hospital-window" />
            <span className="hospital-cross"><HeartPulse size={22} /></span>
          </div>
          <div className="assistant-avatar">
            <Mic size={40} />
          </div>
          <div className="chat-workflow">
            <span>“Hey Apollo”</span>
            <span>Transcribe</span>
            <span>Ticket</span>
          </div>
          <div className="medical-ui-float">
            <span><Languages size={14} /> 6 languages</span>
            <span><ShieldCheck size={14} /> Safety check</span>
          </div>
        </>
      )}

      {type === 'eldercare' && (
        <>
          <div className="hospital-scene">
            <span className="hospital-window" />
            <span className="hospital-bed" />
            <span className="hospital-cross"><Building2 size={22} /></span>
          </div>
          <div className="portal-grid">
            <span><UserRound size={15} /> Resident</span>
            <span><Users size={15} /> Family</span>
            <span><ClipboardList size={15} /> Desk</span>
            <span><Stethoscope size={15} /> Staff</span>
          </div>
        </>
      )}

      {type === 'sql' && (
        <>
          <div className="ai-panel">
            <span />
            <span />
            <span />
          </div>
          <div className="db-cylinder">
            <span className="db-top" />
            <span className="db-ring ring-one" />
            <span className="db-ring ring-two" />
            <span className="db-ring ring-three" />
          </div>
          <div className="graph-network">
            {[1, 2, 3, 4, 5, 6].map((node) => <span className={`graph-node node-${node}`} key={node} />)}
            <i className="graph-edge edge-one" />
            <i className="graph-edge edge-two" />
            <i className="graph-edge edge-three" />
            <i className="graph-edge edge-four" />
          </div>
          <div className="sql-stream">
            <span />
            <span />
            <span />
          </div>
        </>
      )}

      {type === 'rag' && (
        <>
          <div className="cloud-core">
            <Cloud size={72} />
            <Search className="cloud-search" size={42} />
          </div>
          <div className="rag-node doc-node"><FileText size={28} /></div>
          <div className="rag-node code-node"><FileCode2 size={30} /></div>
          <div className="rag-node chat-node"><MessageSquare size={28} /></div>
          <div className="vector-stack">
            <span />
            <span />
            <span />
          </div>
          <i className="flow-line line-left" />
          <i className="flow-line line-center" />
          <i className="flow-line line-right" />
          <span className="retrieval-particle particle-a" />
          <span className="retrieval-particle particle-b" />
          <span className="retrieval-particle particle-c" />
        </>
      )}

      {type === 'agents' && (
        <>
          <div className="agent-orbit">
            <BrainCircuit size={58} />
            <span className="orbit-node orbit-one" />
            <span className="orbit-node orbit-two" />
            <span className="orbit-node orbit-three" />
            <span className="orbit-node orbit-four" />
          </div>
          <div className="agent-stack">
            <span />
            <span />
            <span />
          </div>
        </>
      )}

      {type === 'monitoring' && (
        <>
          <div className="monitor-screen">
            <span className="pulse-line" />
            <span className="pulse-dot" />
          </div>
          <div className="sensor-cluster">
            <span />
            <span />
            <span />
          </div>
        </>
      )}

      {type === 'analytics' && (
        <>
          <div className="analytics-board">
            <span style={{ height: '42%' }} />
            <span style={{ height: '68%' }} />
            <span style={{ height: '54%' }} />
            <span style={{ height: '84%' }} />
          </div>
          <div className="insight-card">
            <BarChart3 size={28} />
            <span />
            <span />
          </div>
          <svg className="prediction-graph" viewBox="0 0 190 82" aria-hidden="true">
            <path d="M6 70 C 38 54, 48 62, 78 38 S 132 16, 184 12" />
          </svg>
          <div className="kpi-row">
            <span><strong>2.45M</strong><small>Revenue</small></span>
            <span><strong>18.4K</strong><small>Patients</small></span>
            <span><strong>4.8/5</strong><small>Score</small></span>
          </div>
        </>
      )}
    </div>
  )
}

function FeatureStrip({ features = [] }) {
  if (!features.length) return null

  return (
    <div className="project-feature-strip">
      {features.map(({ icon: Icon, title, text }) => (
        <div className="project-feature" key={title}>
          <span><Icon size={22} /></span>
          <div>
            <strong>{title}</strong>
            <small>{text}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

function StackGroups({ groups }) {
  return (
    <div className="stack-groups">
      {groups.map((group) => (
        <div className="stack-group" key={group.label}>
          <span className="stack-group-label">{group.label}</span>
          <div className="tag-list">
            {group.items.map((item) => <Tag key={item}>{item}</Tag>)}
          </div>
        </div>
      ))}
    </div>
  )
}

function ProjectDetails({ project }) {
  const { details } = project
  if (!details) return null

  return (
    <details className="project-details">
      <summary>
        <span>Technical details</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="project-details-body">
        <p className="project-details-intro">{details.intro}</p>

        {details.workflow && (
          <div className="details-block">
            <h4>{details.workflowTitle}</h4>
            <ol className="voice-flow">
              {details.workflow.map((step) => (
                <li key={step.title}>
                  <div>
                    <strong>{step.title}</strong>
                    <span>{step.text}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="details-grid">
          {details.sections.map((section) => (
            <div className="details-panel" key={section.title}>
              <h4>{section.title}</h4>
              {section.note && <p className="details-note">{section.note}</p>}
              <ul>
                {section.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ))}
        </div>

        {details.stackGroups && (
          <div className="details-block">
            <h4>Technology stack</h4>
            <StackGroups groups={details.stackGroups} />
          </div>
        )}
      </div>
    </details>
  )
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('portfolio-theme') || 'dark')
  const [activeSection, setActiveSection] = useState('about')
  const [galleryFilter, setGalleryFilter] = useState('All')
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  // A saved theme that no longer exists (e.g. one from an older palette set) falls back to the default.
  const [vizTheme, setVizTheme] = useState(() => {
    const saved = localStorage.getItem('viz-theme')
    return saved && VIZ_THEMES[saved] ? saved : DEFAULT_VIZ_THEME
  })
  const [showVizPicker, setShowVizPicker] = useState(false)
  const vizPickerRef = useRef(null)
  const cursorSpotRef = useRef(null)
  const cursorGlowRef = useRef(null)
  const revealObserverRef = useRef(null)

  const currentIcon = useMemo(() => (theme === 'dark' ? Sun : Moon), [theme])
  const ThemeIcon = currentIcon
  const visibleGalleryItems = useMemo(
    () => galleryItems.filter((item) => galleryFilter === 'All' || item.category === galleryFilter),
    [galleryFilter],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('portfolio-theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('viz-theme', vizTheme)
  }, [vizTheme])

  useEffect(() => {
    if (!showVizPicker) return undefined
    function closeOnOutside(e) {
      if (vizPickerRef.current && !vizPickerRef.current.contains(e.target)) {
        setShowVizPicker(false)
      }
    }
    function closeOnEscape(e) {
      if (e.key === 'Escape') {
        setShowVizPicker(false)
        vizPickerRef.current?.querySelector('.viz-theme-btn')?.focus()
      }
    }
    // Keyboard users land on the current theme when the menu opens.
    vizPickerRef.current?.querySelector('.viz-theme-option.is-active')?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [showVizPicker])

  function closeVizPicker() {
    setShowVizPicker(false)
    vizPickerRef.current?.querySelector('.viz-theme-btn')?.focus({ preventScroll: true })
  }

  function handleVizMenuKey(event) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const options = [...event.currentTarget.querySelectorAll('.viz-theme-option')]
    const index = options.indexOf(document.activeElement)
    const last = options.length - 1
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? last
        : event.key === 'ArrowDown' ? (index >= last ? 0 : index + 1)
          : (index <= 0 ? last : index - 1)
    options[next]?.focus()
  }

  useEffect(() => {
    const revealItems = document.querySelectorAll('.reveal')
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          // Revealed once for good: stop watching so the observer does not hold on to it.
          revealObserver.unobserve(entry.target)
        })
      },
      { threshold: 0.14 },
    )
    revealObserverRef.current = revealObserver

    revealItems.forEach((item, index) => {
      item.style.setProperty('--delay', `${Math.min(index * 45, 360)}ms`)
      revealObserver.observe(item)
    })

    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id)
        })
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: 0 },
    )

    document.querySelectorAll('section[id]').forEach((section) => sectionObserver.observe(section))

    // Decorative CSS animations keep repainting even when scrolled out of view. Pause them per
    // region while off-screen (see .motion-paused in App.css); the margin resumes them just
    // before they scroll back in, and play-state pausing keeps their timing continuous.
    const motionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => entry.target.classList.toggle('motion-paused', !entry.isIntersecting))
      },
      { rootMargin: '150px 0px' },
    )

    document.querySelectorAll('.stripe-gradient, .hero-tech, .project-lab, .project-card')
      .forEach((region) => motionObserver.observe(region))

    return () => {
      revealObserver.disconnect()
      revealObserverRef.current = null
      sectionObserver.disconnect()
      motionObserver.disconnect()
    }
  }, [])

  // Gallery cards that mount after a filter change are new DOM nodes the mount-time reveal pass
  // never saw, so they would keep the .reveal opacity: 0 forever. Hand any not-yet-revealed card
  // to the same observer (observe() on an already-watched node is a no-op, so no duplicates).
  useEffect(() => {
    const revealObserver = revealObserverRef.current
    if (!revealObserver) return
    document.querySelectorAll('.gallery-grid .reveal:not(.is-visible)')
      .forEach((card) => revealObserver.observe(card))
  }, [visibleGalleryItems])

  useEffect(() => {
    const projectSection = document.querySelector('.project-lab')
    const spot = cursorSpotRef.current
    const glow = cursorGlowRef.current
    if (!projectSection || !spot || !glow) return undefined

    const spotLayer = spot.parentElement
    let frame = 0
    let documentVisible = !document.hidden
    let inView = false
    // Positions in % of the section (x, y), eased towards the pointer; 50/50 is the resting position.
    const cursor = { x: 50, y: 50 }
    const current = { x: 50, y: 50 }
    const size = { sectionWidth: 0, layerWidth: 0, layerHeight: 0 }

    // Changing an inline transform every frame makes Chrome rebuild the compositing layers of the
    // whole section each frame (profiled: ~25% of main-thread time while the pointer moves). Holding
    // the same transforms in Web Animations keeps them on the compositor's fast path instead. The
    // values are identical; browsers without setKeyframes fall back to the inline style.
    const glowRest = 'translate3d(calc(-50% + 0.0px), -50%, 0)'
    const spotRest = 'translate3d(0.0px, 0.0px, 0)'
    const holdTransform = (element, transform) =>
      typeof element.animate === 'function'
        ? element.animate([{ transform }, { transform }], { duration: 1e9, fill: 'forwards' })
        : null
    const glowAnimation = holdTransform(glow, glowRest)
    const spotAnimation = holdTransform(spot, spotRest)
    const useAnimations = Boolean(glowAnimation?.effect?.setKeyframes && spotAnimation?.effect?.setKeyframes)
    if (!useAnimations) {
      glowAnimation?.cancel()
      spotAnimation?.cancel()
    }

    function setTransform(element, animation, transform) {
      if (useAnimations) animation.effect.setKeyframes([{ transform }, { transform }])
      else element.style.transform = transform
    }

    function applyCursor() {
      const glowX = ((current.x - 50) / 100) * size.sectionWidth
      const spotX = ((current.x - 50) / 100) * size.layerWidth
      const spotY = ((current.y - 50) / 100) * size.layerHeight
      setTransform(glow, glowAnimation, `translate3d(calc(-50% + ${glowX.toFixed(1)}px), -50%, 0)`)
      setTransform(spot, spotAnimation, `translate3d(${spotX.toFixed(1)}px, ${spotY.toFixed(1)}px, 0)`)
    }

    // Off-screen, the held animations have nothing to show: pause them (they keep their value).
    function setAnimationsPlaying(playing) {
      if (!useAnimations) return
      for (const animation of [glowAnimation, spotAnimation]) {
        if (playing && animation.playState === 'paused') animation.play()
        else if (!playing && animation.playState === 'running') animation.pause()
      }
    }

    function renderCursor() {
      frame = 0
      if (!documentVisible || !inView) return

      current.x += (cursor.x - current.x) * 0.14
      current.y += (cursor.y - current.y) * 0.14
      const settled = Math.abs(cursor.x - current.x) < 0.05 && Math.abs(cursor.y - current.y) < 0.05
      if (settled) {
        current.x = cursor.x
        current.y = cursor.y
      }
      applyCursor()
      if (!settled) frame = requestAnimationFrame(renderCursor)
    }

    function startCursor() {
      if (documentVisible && inView) setAnimationsPlaying(true)
      if (!frame && documentVisible && inView) frame = requestAnimationFrame(renderCursor)
    }

    function stopCursor() {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      setAnimationsPlaying(false)
    }

    function moveCursor(event) {
      const rect = projectSection.getBoundingClientRect()
      cursor.x = ((event.clientX - rect.left) / rect.width) * 100
      cursor.y = ((event.clientY - rect.top) / rect.height) * 100
      size.sectionWidth = rect.width
      size.layerWidth = spotLayer.offsetWidth
      size.layerHeight = spotLayer.offsetHeight
      startCursor()
    }

    function toggleVisibility() {
      documentVisible = !document.hidden
      if (documentVisible) startCursor()
      else stopCursor()
    }

    const visibilityObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      if (inView) startCursor()
      else stopCursor()
    })

    visibilityObserver.observe(projectSection)
    projectSection.addEventListener('pointermove', moveCursor, { passive: true })
    document.addEventListener('visibilitychange', toggleVisibility)

    return () => {
      visibilityObserver.disconnect()
      projectSection.removeEventListener('pointermove', moveCursor)
      document.removeEventListener('visibilitychange', toggleVisibility)
      stopCursor()
      glowAnimation?.cancel()
      spotAnimation?.cancel()
    }
  }, [])

  function tiltProjectCard(event) {
    const card = event.currentTarget
    const rect = card.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const rotateY = ((x / rect.width) - 0.5) * 8
    const rotateX = ((y / rect.height) - 0.5) * -8

    card.style.setProperty('--tilt-x', `${rotateX.toFixed(2)}deg`)
    card.style.setProperty('--tilt-y', `${rotateY.toFixed(2)}deg`)
    card.style.setProperty('--shine-x', `${x}px`)
    card.style.setProperty('--shine-y', `${y}px`)
  }

  function resetProjectCard(event) {
    const card = event.currentTarget
    card.style.setProperty('--tilt-x', '0deg')
    card.style.setProperty('--tilt-y', '0deg')
    card.style.setProperty('--shine-x', '50%')
    card.style.setProperty('--shine-y', '50%')
  }

  function updateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function sendMessage(event) {
    event.preventDefault()
    const name = form.name.trim()
    const email = form.email.trim()
    const message = form.message.trim()
    const subject = form.subject.trim() || 'Portfolio Inquiry'

    if (!name || !email || !message) {
      window.alert('Please fill in your name, email, and message.')
      return
    }

    const body = `${message}\n\nFrom: ${name}\nEmail: ${email}`
    window.location.href = `mailto:kushwanthyantrapati5@gmail.com?subject=${encodeURIComponent(`${subject} from ${name}`)}&body=${encodeURIComponent(body)}`
  }

  return (
    <div className="site-shell">
      <InteractiveNetworkBackground />
      <div className="noise-layer" />
      <div className="stripe-gradient">
        <span className="stripe-band band-one" />
        <span className="stripe-band band-two" />
        <span className="stripe-band band-three" />
        <span className="stripe-band band-four" />
      </div>

      <header className="navbar">
        <a className="brand" href="#hero" onClick={() => setMenuOpen(false)}>
          <AvatarBadge initials="KY" imageSrc={kushwanthAvatar} size={46} title="Kushwanth Yantrapati" />
          <span className="brand-text">
            <strong>Kushwanth Yantrapati</strong>
            <small>AI Engineer</small>
          </span>
        </a>

        <nav className={`nav-links ${menuOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
          {navItems.map((item) => (
            <a
              key={item.href}
              className={activeSection === item.href.replace('#', '') ? 'active' : ''}
              href={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            className="icon-button"
            type="button"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <ThemeIcon size={18} />
          </button>
          <button
            className="menu-button"
            type="button"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main>
        <section id="hero" className="hero-section">
          <div className="hero-copy reveal">
            <div className="hero-pills">
              <span><span className="pill-dot" /> AI Engineer | Building Multi-Agent Healthcare AI Systems</span>
            </div>
            <h1>
              Hi, I'm <span>Kushwanth Yantrapati</span>
            </h1>
            <p className="hero-role">
              AI Engineer specializing in Generative AI, LLMs, and Agentic systems. I build scalable RAG pipelines, intelligent agents, and production-grade AI applications.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#projects">
                <Layers3 size={18} />
                View Projects
              </a>
              <a className="secondary-button" href="#contact">
                <MessageSquare size={18} />
                Get In Touch
              </a>
            </div>
            <div className="hero-tech">
              <div className="hero-tech-heading">
                <span className="hero-tech-label">Technologies Behind My AI Systems</span>
              </div>

              <div className="tech-showcase" aria-label="Powering Enterprise AI Solutions">
                <span className="tech-particle particle-one" />
                <span className="tech-particle particle-two" />
                <span className="tech-network-line line-one" />
                <span className="tech-network-line line-two" />
                <div className="tech-marquee">
                  {[...technologies, ...technologies].map(({ name, Icon, color }, index) => (
                    <span
                      className="tech-chip"
                      key={`${name}-${index}`}
                      title={name}
                      aria-label={name}
                      style={{ '--logo-color': color }}
                    >
                      <Icon className="tech-logo" aria-hidden="true" focusable="false" />
                      <small>{name}</small>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="hero-visual reveal">
            <div className="product-stack">
              <div className="dashboard-card">
                <div className="dashboard-top">
                  <div>
                    <span className="dashboard-kicker">Healthcare AI Operations</span>
                    <strong>Service Request Console</strong>
                  </div>
                  <span className="live-badge">Hey Apollo</span>
                </div>

                <div className="metric-grid">
                  <div className="metric-card main-metric">
                    <span>Voice AI</span>
                    <strong className="metric-word">Multilingual</strong>
                    <small>Speech-to-text &amp; voice replies</small>
                  </div>
                  <div className="metric-card">
                    <span>Intent AI</span>
                    <strong className="metric-word">Hybrid</strong>
                    <small>Phrases, vectors, LLM</small>
                  </div>
                </div>

                <div className="chart-panel" aria-hidden="true">
                  <span style={{ height: '44%' }} />
                  <span style={{ height: '64%' }} />
                  <span style={{ height: '52%' }} />
                  <span style={{ height: '78%' }} />
                  <span style={{ height: '58%' }} />
                  <span style={{ height: '88%' }} />
                  <span style={{ height: '72%' }} />
                </div>

                <div className="workflow-list">
                  {[
                    ['Wake-word detection', 'Porcupine'],
                    ['Intent understanding', 'Hybrid AI'],
                    ['Request routing', 'Ticketing API'],
                  ].map(([item, tech]) => (
                    <div className="workflow-item" key={item}>
                      <span />
                      <p>{item}</p>
                      <small>{tech}</small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="checkout-card">
                <div className="checkout-profile">
                  <img src={kushwanthAvatar} width={256} height={329} decoding="async" alt="Kushwanth Yantrapati" />
                  <span>
                    <strong>Kushwanth</strong>
                    <small>AI Solutions Engineer</small>
                  </span>
                </div>
                <div className="checkout-line">
                  <span>Focus</span>
                  <strong>Healthcare AI</strong>
                </div>
                <div className="checkout-line">
                  <span>Stack</span>
                  <strong>Python · FastAPI</strong>
                </div>
                <a href="#contact">Contact</a>
              </div>

              <div className="terminal-card">
                <div className="terminal-dots"><span /><span /><span /></div>
                <code>agent.invoke({'{'}workflow: 'healthcare'{'}'})</code>
                <p>wake word {'->'} transcribe {'->'} intent {'->'} ticket</p>
              </div>
            </div>
          </div>

          <div className="stat-bar reveal">
            <div className="stat-item">
              <span className="stat-icon"><Rocket size={20} /></span>
              <div><strong>3+</strong><span>Years Experience</span></div>
            </div>
            <div className="stat-item">
              <span className="stat-icon"><Code2 size={20} /></span>
              <div><strong>4+</strong><span>Enterprise Projects</span></div>
            </div>
            <div className="stat-item">
              <span className="stat-icon"><Users size={20} /></span>
              <div><strong>2+</strong><span>Happy Clients</span></div>
            </div>
            <div className="stat-item">
              <span className="stat-icon"><Sparkles size={20} /></span>
              <div><strong>15+</strong><span>Technologies</span></div>
            </div>
          </div>
        </section>

        <section id="about" className="content-section">
          <SectionHeader
            eyebrow="Who I Am"
            title="About Me"
            description="I'm Kushwanth Yantrapati, an AI Engineer with 3 years of experience in Generative AI and Machine Learning, building intelligent systems that solve real enterprise problems."
          />
          <div className="about-layout">
            <div className="glass-panel about-text reveal">
              <div className="about-profile">
                <img src={kushwanthAvatar} width={256} height={329} loading="lazy" decoding="async" alt="Kushwanth Yantrapati" />
                <div>
                  <strong>Kushwanth Yantrapati</strong>
                  <span>AI Solutions Engineer - Agentic AI</span>
                </div>
              </div>
              <p>
                AI Solutions Engineer specializing in Generative AI, Multi-Agent Systems, and Enterprise AI Platforms. Currently working at Apollo Health and Lifestyle Limited (AHLL) on healthcare applications, including Hey Apollo - a multilingual voice-based hospital service request application that understands patient requests, applies clinical safety checks, and integrates with hospital service systems - and previously contributed to Elixir, an enterprise elderly-care management platform.
              </p>
              <p>
                Experienced in building scalable AI architectures using Python, FastAPI, LangGraph, GPT-4, Redis, PostgreSQL, vector databases, and modern AI frameworks. Passionate about designing enterprise-grade AI systems that combine RAG pipelines, intelligent agents, realtime APIs, and workflow automation to solve complex operational challenges and deliver impactful real-world AI products.
              </p>
              <p>
                Strongly focused on building intelligent, scalable, and production-ready AI solutions that bridge advanced machine learning with real-world enterprise operations. Skilled in developing end-to-end AI systems including conversational assistants, enterprise search platforms, intelligent workflow automation, realtime data pipelines, and AI-driven decision support systems with a strong emphasis on performance, reliability, and user experience.
              </p>
              <p>
                Driven by a passion for solving complex problems through AI, I enjoy transforming ambitious ideas into scalable digital products that create measurable real-world impact. I thrive in fast-paced collaborative environments, continuously exploring emerging AI technologies, system design patterns, and intelligent automation strategies to build next-generation enterprise applications.
              </p>
            </div>
            <div className="highlight-grid">
              {highlights.map(({ icon: Icon, title, text }) => (
                <article className="mini-card reveal" key={title}>
                  <span className="card-icon"><Icon size={22} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="skills" className="content-section">
          <SectionHeader
            eyebrow="Expertise"
            title="Skills & Technologies"
            description="A curated stack built around enterprise AI - from intelligent agents to secure API architecture."
          />
          <div className="skills-grid">
            {skills.map(({ icon: Icon, title, tags }) => (
              <article className="skill-card reveal" key={title}>
                <span className="card-icon"><Icon size={22} /></span>
                <h3>{title}</h3>
                <div className="tag-list">
                  {tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="projects" className="content-section project-lab">
          <div className="project-cursor-layer" aria-hidden="true">
            <span className="project-cursor-spot" ref={cursorSpotRef} />
          </div>
          <MouseGlowBackground />
          <div className="project-mesh" aria-hidden="true">
            <span className="mesh-node node-a" />
            <span className="mesh-node node-b" />
            <span className="mesh-node node-c" />
            <span className="mesh-node node-d" />
            <span className="mesh-link link-a" />
            <span className="mesh-link link-b" />
            <span className="mesh-link link-c" />
          </div>
          <SectionHeader
            eyebrow="Work"
            title="Featured Projects"
            description="Enterprise AI systems designed to simplify how users interact with data, knowledge, and enterprise platforms."
          />
          <div className="project-hero-wrap">
            <InteractiveStripeVisualization themeKey={vizTheme} mode={theme} />
            <div className="viz-theme-picker" ref={vizPickerRef}>
              <button
                className={`viz-theme-btn ${showVizPicker ? 'is-open' : ''}`}
                type="button"
                aria-label="Change visualization theme"
                aria-haspopup="menu"
                aria-expanded={showVizPicker}
                aria-controls="viz-theme-menu"
                onClick={() => setShowVizPicker((p) => !p)}
              >
                <Palette size={15} aria-hidden="true" />
                <span>Theme</span>
                <ChevronDown className="viz-theme-chevron" size={14} aria-hidden="true" />
              </button>
              {/* Always mounted so it can fade out as well as in; hidden (visibility) when closed. */}
              <div
                className={`viz-theme-panel ${showVizPicker ? 'is-open' : ''}`}
                id="viz-theme-menu"
                role="menu"
                aria-label="Visualization theme"
                aria-hidden={!showVizPicker}
                onKeyDown={handleVizMenuKey}
              >
                {Object.entries(VIZ_THEMES).map(([key, t]) => (
                  <button
                    key={key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={vizTheme === key}
                    tabIndex={showVizPicker ? 0 : -1}
                    className={`viz-theme-option ${vizTheme === key ? 'is-active' : ''}`}
                    onClick={() => { setVizTheme(key); closeVizPicker() }}
                  >
                    <span className="viz-option-label">{t.label}</span>
                    {vizTheme === key && <span className="viz-check" aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="org-group">
            <header className="org-header reveal">
              <span className="org-mark" aria-hidden="true"><Building2 size={22} /></span>
              <div className="org-heading">
                <span className="org-eyebrow">Organization</span>
                <h3>{ahllGroup.name} <span>({ahllGroup.shortName})</span></h3>
              </div>
              <span className="org-count">{ahllGroup.projects.length} projects</span>
            </header>
            <div className="org-projects">
              {ahllGroup.projects.map((project, index) => (
                <article
                  className="project-card featured-project org-project reveal"
                  key={project.id}
                  id={`project-${project.id}`}
                  onPointerMove={tiltProjectCard}
                  onPointerLeave={resetProjectCard}
                >
                  <div className="project-content">
                    <div className="project-meta-row">
                      <span className="org-project-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                      <span className={`project-status ${project.statusTone}`}>{project.status}</span>
                      <span className="project-company">{ahllGroup.shortName}</span>
                    </div>
                    <div className="project-category">{project.category}</div>
                    <h3>{project.title}</h3>
                    <p>{project.description}</p>
                    {project.scope && (
                    <dl className="project-scope">
                      {project.scope.map((row) => (
                        <div key={row.label}>
                          <dt>{row.label}</dt>
                          <dd>{row.text}</dd>
                        </div>
                      ))}
                    </dl>
                    )}
                    {project.statusNote && <p className="project-status-note">{project.statusNote}</p>}
                    {project.stackGroups ? (
                      <StackGroups groups={project.stackGroups} />
                    ) : (
                      <div className="tag-list">
                        {project.stack.map((item) => <Tag key={item}>{item}</Tag>)}
                      </div>
                    )}
                    <FeatureStrip features={project.features} />
                  </div>
                  <div className="project-preview">
                    <ProjectVisual type={project.visual} />
                  </div>
                  <ProjectDetails project={project} />
                </article>
              ))}
            </div>
          </div>
          <h3 className="projects-subheading reveal">More Projects</h3>
          <div className="projects-grid">
            {projects.map((project) => (
              <article
                className={`project-card reveal ${project.featured ? 'featured-project' : ''}`}
                key={project.title}
                onPointerMove={tiltProjectCard}
                onPointerLeave={resetProjectCard}
              >
                <div className="project-preview">
                  <ProjectVisual type={project.visual} />
                </div>
                <div className="project-content">
                  <div className="project-meta-row">
                    <span className={`project-status ${project.status === 'Active' ? 'active' : project.status === 'Live' ? 'live' : 'completed'}`}>{project.statusBadge || project.status}</span>
                    {project.company && <span className="project-company">{project.company}</span>}
                  </div>
                  {project.category && <div className="project-category">{project.category}</div>}
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <div className="tag-list">
                    {project.stack.map((item) => <Tag key={item}>{item}</Tag>)}
                  </div>
                  <FeatureStrip features={project.features} />
                </div>
              </article>
            ))}
          </div>
          <div className="project-cursor-glow" ref={cursorGlowRef} aria-hidden="true" />
        </section>

        {SECTION_VISIBILITY.blogs && (
        <section id="blogs" className="content-section">
          <SectionHeader
            eyebrow="Insights"
            title="Blogs"
            description="Short notes and practical lessons from building AI systems, web APIs, and project workflows."
          />
          <div className="blogs-grid">
            {blogs.map((blog) => <BlogCard blog={blog} key={blog.title} />)}
          </div>
        </section>
        )}

        {SECTION_VISIBILITY.testimonials && (
        <section id="testimonials" className="content-section">
          <SectionHeader
            eyebrow="Feedback"
            title="Testimonials"
            description="Sample feedback placeholders for collaborators, teammates, and stakeholders."
          />
          <div className="testimonials-grid">
            {testimonials.map((testimonial) => (
              <TestimonialCard testimonial={testimonial} key={testimonial.name} />
            ))}
          </div>
        </section>
        )}

        {SECTION_VISIBILITY.gallery && (
        <section id="gallery" className="content-section">
          <SectionHeader
            eyebrow="Snapshots"
            title="Gallery"
            description="A photo-style wall for project work, workspace moments, events, and certification highlights."
          />
          <div className="gallery-filters reveal" aria-label="Gallery filters">
            {galleryFilters.map((filter) => (
              <button
                className={galleryFilter === filter ? 'active' : ''}
                type="button"
                onClick={() => setGalleryFilter(filter)}
                key={filter}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="gallery-grid">
            {visibleGalleryItems.map((item) => <GalleryCard item={item} key={item.title} />)}
          </div>
        </section>
        )}

        <section id="experience" className="content-section">
          <SectionHeader
            eyebrow="Career"
            title="Work Experience"
            description="Building intelligent AI systems at scale across enterprise environments in Hyderabad."
          />
          <div className="timeline">
            {experiences.map((item) => (
              <article className="timeline-card reveal" key={item.company}>
                <div className="timeline-head">
                  <div>
                    <h3>{item.company}</h3>
                    <p>{item.role}</p>
                    {item.project && <small className="timeline-project">{item.project}</small>}
                  </div>
                  <span>{item.type}</span>
                </div>
                <div className="meta-line">
                  <BriefcaseBusiness size={16} />
                  {item.period}
                  <MapPin size={16} />
                  {item.location}
                </div>
                <ul>
                  {item.achievements.map((achievement) => <li key={achievement}>{achievement}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section id="education" className="content-section">
          <SectionHeader
            eyebrow="Academics"
            title="Education"
            description="The academic foundation that sparked a passion for AI and intelligent systems."
          />
          <div className="education-grid">
            {education.map((item) => (
              <article className="education-card reveal" key={item.degree}>
                <span className="card-icon"><GraduationCap size={24} /></span>
                <div>
                  <h3>{item.degree}</h3>
                  <p className="education-college">{item.college}</p>
                  <p className="meta-line">{item.period} - {item.location}</p>
                  <div className="tag-list">
                    {item.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="contact" className="content-section">
          <SectionHeader
            eyebrow="Let's Connect"
            title="Get in Touch"
            description="Open to AI engineering roles, freelance projects, and collaboration. Let's build something intelligent together."
          />
          <div className="contact-grid">
            <div className="contact-list">
              {contacts.map(({ icon: Icon, label, value, href, accent }) => {
                const content = (
                  <>
                    <span className="contact-icon"><Icon size={20} /></span>
                    <span>
                      <small>{label}</small>
                      <strong className={accent ? 'available' : ''}>{value}</strong>
                    </span>
                  </>
                )

                return href ? (
                  <a className="contact-card reveal" href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined} key={label}>
                    {content}
                  </a>
                ) : (
                  <div className="contact-card reveal" key={label}>{content}</div>
                )
              })}
            </div>

            <form className="contact-form reveal" onSubmit={sendMessage}>
              <label>
                Your Name
                <input name="name" value={form.name} onChange={updateForm} placeholder="John Doe" />
              </label>
              <label>
                Email Address
                <input name="email" type="email" value={form.email} onChange={updateForm} placeholder="john@company.com" />
              </label>
              <label>
                Subject
                <input name="subject" value={form.subject} onChange={updateForm} placeholder="Job Opportunity / Collaboration / Freelance" />
              </label>
              <label>
                Message
                <textarea name="message" value={form.message} onChange={updateForm} placeholder="Let's build something intelligent together..." />
              </label>
              <button className="primary-button" type="submit">
                <Send size={18} />
                Send Message
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer>
        <p>Built by <span>Kushwanth Yantrapati</span> - AI Solutions Engineer - Hyderabad, India - 2026</p>
      </footer>
    </div>
  )
}

export default App
















