export type PreviewScreenId =
  | 'home'
  | 'planner'
  | 'notes'
  | 'habits'
  | 'trackers'
  | 'goals'
  | 'progress'
  | 'settings'
  | 'mobile';

export const PREVIEW_SCREENS: { id: PreviewScreenId; label: string; navMatch?: PreviewScreenId }[] = [
  { id: 'home', label: '1. Home' },
  { id: 'planner', label: '2. Planner' },
  { id: 'notes', label: '3. Notes Board' },
  { id: 'habits', label: '4. Habits' },
  { id: 'trackers', label: '5. Trackers' },
  { id: 'goals', label: '6. Goals' },
  { id: 'progress', label: '7. Progress' },
  { id: 'settings', label: '8. Settings' },
  { id: 'mobile', label: '9. Mobile Preview' },
];

export const SAMPLE_PLANNER_BLOCKS = [
  {
    id: 'morning',
    title: 'Morning Focus',
    range: '7:00 AM – 12:00 PM',
    tone: 'is-morning',
    items: [
      { id: 1, time: '8:00 AM', title: 'Solve 3 DSA graph questions', duration: '60 min', category: 'Study', tone: 'is-study', done: true, isEvent: false },
      { id: 2, time: '10:30 AM', title: 'Engineering Team Standup', duration: '30 min', category: 'Work', tone: 'is-work', done: true, isEvent: true },
      { id: 3, time: '11:15 AM', title: 'Review FastAPI router architecture', duration: '45 min', category: 'Projects', tone: 'is-projects', done: false, isEvent: false },
    ],
  },
  {
    id: 'afternoon',
    title: 'Afternoon Deep Work',
    range: '12:00 PM – 5:30 PM',
    tone: 'is-afternoon',
    items: [
      { id: 4, time: '2:00 PM', title: 'System Design — Caching & Queues', duration: '90 min', category: 'Study', tone: 'is-study', done: false, isEvent: false },
      { id: 5, time: '4:00 PM', title: 'Design LifeOS Pinboard UI', duration: '60 min', category: 'Projects', tone: 'is-projects', done: false, isEvent: false },
    ],
  },
  {
    id: 'evening',
    title: 'Evening Wind Down',
    range: '5:30 PM – 9:30 PM',
    tone: 'is-evening',
    items: [
      { id: 6, time: '6:30 PM', title: 'Strength Workout + Stretch', duration: '45 min', category: 'Health', tone: 'is-health', done: false, isEvent: false },
      { id: 7, time: '8:30 PM', title: 'Read Atomic Habits (Ch. 7)', duration: '30 min', category: 'Personal', tone: 'is-personal', done: false, isEvent: false },
    ],
  },
];

export const SAMPLE_NOTES = [
  {
    id: 1,
    title: 'Build LifeOS Brand',
    color: 'c-yellow',
    rotate: '-1.8deg',
    category: 'Projects',
    pinned: true,
    body: 'Warm cream workspace, lavender sidebar, and tactile sticky notes.',
    checklist: [
      { text: 'Finalize color palette tokens', done: true },
      { text: 'Design 8 unified sections', done: true },
      { text: 'Review mobile layouts', done: false },
    ],
    dateTag: 'Today',
  },
  {
    id: 2,
    title: 'Learn System Design',
    color: 'c-pink',
    rotate: '1.3deg',
    category: 'Study',
    pinned: true,
    body: 'Compare consistent hashing vs. sharded Redis clusters for rate limiting.',
    checklist: [],
    dateTag: 'Tomorrow',
  },
  {
    id: 3,
    title: 'Plan Weekend Trip',
    color: 'c-sage',
    rotate: '-1.1deg',
    category: 'Personal',
    pinned: false,
    body: 'Book train tickets early morning and pack light jacket + kindle.',
    checklist: [
      { text: 'Check hotel check-in window', done: false },
    ],
    dateTag: 'Upcoming',
  },
  {
    id: 4,
    title: 'DSA Weak Patterns',
    color: 'c-lavender',
    rotate: '1.6deg',
    category: 'Study',
    pinned: false,
    body: 'Practice DP on trees, monotonic stacks, and binary search on answer.',
    checklist: [],
    dateTag: 'Today',
  },
  {
    id: 5,
    title: 'Health & Sleep Reset',
    color: 'c-blue',
    rotate: '-1.4deg',
    category: 'Health',
    pinned: false,
    body: 'Screens off by 10:45 PM, chamomile tea, 3L hydration goal daily.',
    checklist: [],
    dateTag: 'Today',
  },
  {
    id: 6,
    title: 'Weekly Groceries',
    color: 'c-peach',
    rotate: '1.1deg',
    category: 'Errands',
    pinned: false,
    body: 'Greek yogurt, oats, blueberries, almonds, cold brew coffee.',
    checklist: [],
    dateTag: 'Tomorrow',
  },
];

export const SAMPLE_HABITS = [
  { id: 1, title: 'DSA Practice', category: 'Study', badgeTone: 'is-purple', streak: 12, rate: 90, days: [1, 1, 1, 1, 1, 1, 0], history: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { id: 2, title: 'Workout', category: 'Health', badgeTone: 'is-green', streak: 14, rate: 95, days: [1, 1, 1, 1, 1, 1, 1], history: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { id: 3, title: 'Reading', category: 'Growth', badgeTone: 'is-sky', streak: 8, rate: 82, days: [1, 1, 1, 1, 0, 0, 0], history: [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1] },
  { id: 4, title: 'Meditation', category: 'Mind', badgeTone: 'is-amber', streak: 6, rate: 76, days: [1, 1, 1, 0, 0, 0, 0], history: [0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1] },
  { id: 5, title: 'Drinking Water', category: 'Health', badgeTone: 'is-sky', streak: 10, rate: 88, days: [1, 1, 1, 1, 1, 0, 0], history: [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
];

export const SAMPLE_TRACKERS = [
  {
    id: 1,
    name: 'Water Intake',
    category: 'Health',
    unit: 'Liters',
    current: 2.4,
    target: 3.0,
    pct: 80,
    color: '#3B82F6',
    bg: '#E8F3FF',
    weekly: [2.5, 2.8, 2.1, 3.0, 2.7, 2.2, 2.4],
    logs: [
      { date: 'Today, 2:10 PM', value: '+0.6 L (2.4 L total)' },
      { date: 'Today, 9:30 AM', value: '+0.8 L (1.8 L total)' },
      { date: 'Yesterday', value: '2.2 L completed' },
    ],
  },
  {
    id: 2,
    name: 'Focus Hours',
    category: 'Study',
    unit: 'Hours',
    current: 4.5,
    target: 6.0,
    pct: 75,
    color: '#7C3AED',
    bg: '#EFE7FE',
    weekly: [4.0, 5.2, 4.8, 5.5, 6.0, 3.5, 4.5],
    logs: [
      { date: 'Today, 11:30 AM', value: '+2.0 hrs (Deep Work)' },
      { date: 'Yesterday', value: '5.5 hrs completed' },
    ],
  },
  {
    id: 3,
    name: 'Exercise',
    category: 'Fitness',
    unit: 'Minutes',
    current: 45,
    target: 45,
    pct: 100,
    color: '#16A34A',
    bg: '#E3F7E8',
    weekly: [30, 45, 0, 45, 50, 60, 45],
    logs: [{ date: 'Today, 7:15 AM', value: '45 min run + mobility' }],
  },
  {
    id: 4,
    name: 'Reading Time',
    category: 'Growth',
    unit: 'Minutes',
    current: 35,
    target: 40,
    pct: 88,
    color: '#D97706',
    bg: '#FCECD4',
    weekly: [25, 30, 40, 20, 45, 30, 35],
    logs: [{ date: 'Last Night', value: '35 min (22 pages)' }],
  },
  {
    id: 5,
    name: 'Daily Screen Time',
    category: 'Mindful',
    unit: 'Hours (Limit 3h)',
    current: 2.2,
    target: 3.0,
    pct: 73,
    color: '#E14964',
    bg: '#FDE8EC',
    weekly: [2.8, 2.4, 2.1, 1.9, 2.5, 2.9, 2.2],
    logs: [{ date: 'Today Check-in', value: '2h 12m (Under limit)' }],
  },
];

export const SAMPLE_GOALS = [
  {
    id: 1,
    title: 'Complete DSA Course',
    category: 'Study',
    tone: 'is-study',
    pct: 72,
    targetDate: 'Jan 30, 2027',
    nextAction: 'Solve 5 Tree DP problems',
    status: 'Active',
    milestones: [
      { title: 'Arrays, Hashing & Two Pointers', done: true },
      { title: 'Sliding Window & Binary Search', done: true },
      { title: 'Trees, Tries & Graph Traversal', done: true },
      { title: 'Dynamic Programming Mastery', done: false },
    ],
    linkedTasks: ['Solve 3 DSA graph questions', 'Mock coding interview prep'],
  },
  {
    id: 2,
    title: 'Become a Full-Stack Developer',
    category: 'Career',
    tone: 'is-work',
    pct: 58,
    targetDate: 'Mar 15, 2027',
    nextAction: 'Deploy containerized API',
    status: 'Active',
    milestones: [
      { title: 'React + TypeScript State Patterns', done: true },
      { title: 'FastAPI + SQLAlchemy Migrations', done: true },
      { title: 'CI/CD Pipeline & Cloud Deploy', done: false },
    ],
    linkedTasks: ['Review FastAPI router architecture'],
  },
  {
    id: 3,
    title: 'Build and Deploy LifeOS',
    category: 'Projects',
    tone: 'is-projects',
    pct: 84,
    targetDate: 'Dec 22, 2026',
    nextAction: 'Approve UI design showcase',
    status: 'Active',
    milestones: [
      { title: 'Core Planner & Sticky Notes Engine', done: true },
      { title: 'Global Pastel Form Design System', done: true },
      { title: 'Full 8-Screen UI Rollout', done: false },
    ],
    linkedTasks: ['Design LifeOS Pinboard UI'],
  },
  {
    id: 4,
    title: 'Improve Physical Fitness',
    category: 'Health',
    tone: 'is-health',
    pct: 45,
    targetDate: 'Feb 28, 2027',
    nextAction: 'Run 5K under 28 min',
    status: 'Active',
    milestones: [
      { title: 'Complete 4x/week gym streak for 30 days', done: true },
      { title: 'Consistent 3L daily hydration', done: false },
    ],
    linkedTasks: ['Strength Workout + Stretch'],
  },
  {
    id: 5,
    title: 'Launch Personal Portfolio v2',
    category: 'Projects',
    tone: 'is-projects',
    pct: 100,
    targetDate: 'Nov 20, 2026',
    nextAction: 'Completed!',
    status: 'Completed',
    milestones: [{ title: 'Publish case studies & live demos', done: true }],
    linkedTasks: [],
  },
];
