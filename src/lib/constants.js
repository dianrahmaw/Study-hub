export const TOPIC_LEVELS = [
  { value: 'fundamental', label: 'Fundamentals' },
  { value: 'core', label: 'Core topics' },
]

export const TOPIC_PRIORITIES = [
  { value: 'fundamental', label: 'Basic' },
  { value: 'important', label: 'Important' },
  { value: 'advanced', label: 'Advanced' },
]

export const TOPIC_STATUSES = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'understood', label: 'Understood' },
  { value: 'needs_review', label: 'Needs review' },
]

export const RESOURCE_CATEGORIES = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'article', label: 'Article' },
  { value: 'documentation', label: 'Documentation' },
  { value: 'ebook', label: 'E-book' },
  { value: 'module', label: 'Module' },
  { value: 'other', label: 'Other' },
]

export const TASK_CATEGORIES = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'project', label: 'Project' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'midterm_exam', label: 'Midterm' },
  { value: 'final_exam', label: 'Final exam' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'other', label: 'Other' },
]

export const TASK_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export const TASK_STATUSES = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
]

export const TASK_FILTER_TABS = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
]

export const EVENT_CATEGORIES = [
  { value: 'assignment_deadline', label: 'Assignment deadline', tone: 'bg-bad-bg text-bad-ink' },
  { value: 'project_deadline', label: 'Project deadline', tone: 'bg-bad-bg text-bad-ink' },
  { value: 'quiz', label: 'Quiz', tone: 'bg-warn-bg text-warn-ink' },
  { value: 'uts', label: 'Midterm exam', tone: 'bg-bad-bg text-bad-ink' },
  { value: 'uas', label: 'Final exam', tone: 'bg-bad-bg text-bad-ink' },
  { value: 'presentation', label: 'Presentation', tone: 'bg-warn-bg text-warn-ink' },
  { value: 'study_schedule', label: 'Study session', tone: 'bg-ok-bg text-ok-ink' },
  { value: 'other', label: 'Other', tone: 'bg-surface-subtle text-ink-muted' },
]

export const TIMER_PRESETS = [25, 45, 60]

// Template for 8 Informatics Semester 4 courses (21 credits total).
// Editable anytime to match your real schedule.
export const STARTER_COURSES = [
  { code: 'INF622202', name: 'Object-Oriented Programming', credits: 3, sort_order: 1 },
  { code: 'INF622204', name: 'Software Engineering', credits: 3, sort_order: 2 },
  { code: 'INF622206', name: 'Computer Systems Security', credits: 3, sort_order: 3 },
  { code: 'INF622208', name: 'Distributed Systems', credits: 2, sort_order: 4 },
  { code: 'INF622210', name: 'Advanced Artificial Intelligence', credits: 2, sort_order: 5 },
  { code: 'INF622212', name: 'Human-Computer Interaction', credits: 3, sort_order: 6 },
  { code: 'INF622214', name: 'Computer Graphics & Visualization', credits: 3, sort_order: 7 },
  { code: 'INF622216', name: 'Data Mining', credits: 2, sort_order: 8 },
]

export const STARTER_TOPICS = {
  INF622202: [
    { title: 'Variables, Conditionals & Loops', description: 'Write small programs from scratch without copying.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Functions, Arrays & Strings', description: 'Parameters, return values, and basic data collections.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'References & Program Structure', description: 'Value vs reference, scope, and reading error messages.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'Classes, Objects & Encapsulation', description: 'Attributes, methods, constructors, and access modifiers.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Inheritance, Polymorphism & Interfaces', description: 'Subclassing, overriding, and abstraction.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622204: [
    { title: 'Flowcharts & Problem Decomposition', description: 'Break problems into clear steps and modules.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Git Basics', description: 'Commit, branch, and merge workflows.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Database Basics & ERD', description: 'Entities, relationships, and tables.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'SDLC & Agile', description: 'Waterfall, Scrum, and when to use each.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Requirements & UML', description: 'Use case, class, and sequence diagrams.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622206: [
    { title: 'Networking Basics (TCP/IP, HTTP, DNS)', description: 'How data travels between client and server.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Linux CLI & Permissions', description: 'Navigation, access rights, and processes.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Binary, Hex & Modulo', description: 'Math foundations for cryptography.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'CIA Triad & Common Threats', description: 'Confidentiality, integrity, and availability.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Cryptography & Authentication', description: 'Encryption, hashing, and password handling.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622208: [
    { title: 'Processes, Threads & Concurrency', description: 'OS basics and race conditions.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Networks & Client-Server', description: 'IP addresses, ports, and request-response.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'APIs & Data Formats', description: 'HTTP and JSON basics.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'Inter-Process Communication', description: 'RPC and message queues.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Replication & Consistency', description: 'Fault tolerance and the CAP theorem.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622210: [
    { title: 'Python Basics', description: 'Functions, lists, and dictionaries.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Probability & Linear Algebra', description: 'Bayes rule, vectors, and matrices.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'AI Basics & Search', description: 'BFS, DFS, and heuristics.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'Machine Learning Basics', description: 'Training, testing, and overfitting.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Neural Networks', description: 'Neurons, weights, and activation functions.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622212: [
    { title: 'UI Design Principles', description: 'Hierarchy, consistency, and feedback.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Wireframes & Prototypes', description: 'Sketch user flows on paper or in Figma.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Usability Heuristics & Evaluation', description: 'Nielsen heuristics and usability testing.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'User Research', description: 'Personas and task analysis.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622214: [
    { title: 'Vectors & Matrices', description: 'Basic operations and matrix multiplication.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Trigonometry & Coordinates', description: 'Sin, cos, angles, and coordinate systems.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Loops & 2D Arrays', description: 'Working with pixels as a grid.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: '2D & 3D Transformations', description: 'Translation, rotation, scaling, and projection.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Rendering & Data Visualization', description: 'Rasterization, color, and choosing charts.', level: 'core', priority: 'important', sort_order: 2 },
  ],
  INF622216: [
    { title: 'Descriptive Statistics', description: 'Mean, median, variance, and distributions.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'SQL Basics', description: 'SELECT, JOIN, and GROUP BY.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Python & Tabular Data', description: 'Load and clean CSV datasets.', level: 'fundamental', priority: 'fundamental', sort_order: 3 },
    { title: 'Data Preprocessing', description: 'Missing values and normalization.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Classification, Clustering & Association', description: 'Core data mining techniques.', level: 'core', priority: 'important', sort_order: 2 },
  ],
}

export function getOptionLabel(options, value) {
  return options.find((item) => item.value === value)?.label ?? value
}
