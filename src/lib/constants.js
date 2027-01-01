export const TOPIC_LEVELS = [
  { value: 'fundamental', label: 'Fundamental Level' },
  { value: 'core', label: 'Semester 4 Core Materials' },
]

export const TOPIC_PRIORITIES = [
  { value: 'fundamental', label: 'Fundamental' },
  { value: 'important', label: 'Important' },
  { value: 'advanced', label: 'Advanced' },
]

export const TOPIC_STATUSES = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'understood', label: 'Understood' },
  { value: 'needs_review', label: 'Needs Review' },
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
  { value: 'midterm_exam', label: 'Midterm Exam' },
  { value: 'final_exam', label: 'Final Exam' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'other', label: 'Other' },
]

export const TASK_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export const TASK_STATUSES = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
]

export const TASK_FILTER_TABS = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
]

export const EVENT_CATEGORIES = [
  { value: 'assignment_deadline', label: 'Assignment Deadline', tone: 'bg-[#F5E1DA] text-[#8A422D]' },
  { value: 'project_deadline', label: 'Project Deadline', tone: 'bg-[#F5E1DA] text-[#7A3220]' },
  { value: 'quiz', label: 'Quiz', tone: 'bg-[#F7ECD5] text-[#7A5A1E]' },
  { value: 'uts', label: 'UTS', tone: 'bg-[#F5E1DA] text-[#8A422D]' },
  { value: 'uas', label: 'UAS', tone: 'bg-[#F5E1DA] text-[#6E2C1B]' },
  { value: 'presentation', label: 'Presentation', tone: 'bg-[#F7ECD5] text-[#8A5A14]' },
  { value: 'study_schedule', label: 'Study Schedule', tone: 'bg-[#E3EDE4] text-[#2F5E38]' },
  { value: 'other', label: 'Other', tone: 'bg-[#EFE8DF] text-[#5C4534]' },
]

export const TIMER_PRESETS = [25, 45, 60]

// Template 8 mata kuliah Informatika Semester 4 (Total 21 SKS)
// Dapat diubah kapan saja agar sesuai dengan KRS asli.
export const STARTER_COURSES = [
  { code: 'IF2401', name: 'Pemrograman Berorientasi Objek', credits: 3, sort_order: 1 },
  { code: 'IF2402', name: 'Basis Data', credits: 3, sort_order: 2 },
  { code: 'IF2403', name: 'Struktur Data & Algoritma', credits: 3, sort_order: 3 },
  { code: 'IF2404', name: 'Sistem Operasi', credits: 3, sort_order: 4 },
  { code: 'IF2405', name: 'Jaringan Komputer', credits: 3, sort_order: 5 },
  { code: 'IF2406', name: 'Rekayasa Perangkat Lunak', credits: 2, sort_order: 6 },
  { code: 'IF2407', name: 'Pemrograman Web', credits: 2, sort_order: 7 },
  { code: 'IF2408', name: 'Matematika Diskrit & Statistika', credits: 2, sort_order: 8 },
]

export const STARTER_TOPICS = {
  IF2401: [
    { title: 'Dasar Pemrograman & Tipe Data', description: 'Review variabel, percabangan, perulangan, dan fungsi.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Array, String & Method', description: 'Manipulasi koleksi sederhana dan pemisahan logika ke fungsi.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Class, Object & Constructor', description: 'Konsep cetak biru objek, atribut, method, dan inisialisasi.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Encapsulation & Access Modifier', description: 'Pembatasan akses data menggunakan private, protected, dan public.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'Inheritance, Polymorphism & Abstraction', description: 'Pewarisan kelas, overriding, abstract class, dan interface.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
  IF2402: [
    { title: 'Model Data & ERD Dasar', description: 'Entitas, atribut, relasi, dan kardinalitas dasar.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Dasar SQL (DDL & DML)', description: 'Membuat tabel, insert, update, delete, dan select sederhana.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Normalisasi Basis Data (1NF–3NF)', description: 'Menghilangkan redundansi dan anomali data.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Join, Subquery & Aggregation', description: 'Penggabungan tabel kompleks dan analisis query.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'Transaction, ACID & Indexing', description: 'Integritas transaksi, concurrency, dan optimasi query.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
  IF2403: [
    { title: 'Kompleksitas Waktu & Ruang (Big-O)', description: 'Analisis efisiensi algoritma secara asimtotik.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Rekursi & Pointer/Referensi', description: 'Konsep base case, recursive case, dan manajemen referensi.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Linked List, Stack & Queue', description: 'Implementasi dan penggunaan struktur data linear.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Tree, BST & Heap', description: 'Traversal pohon biner dan struktur data prioritas.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'Graph & Shortest Path', description: 'BFS, DFS, serta algoritma pencarian jalur terpendek.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
  IF2404: [
    { title: 'Arsitektur Komputer Dasar', description: 'Interaksi CPU, memori, register, dan perangkat I/O.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Pengenalan CLI Linux', description: 'Navigasi direktori, permission file, dan manajemen proses dasar.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Process, Thread & CPU Scheduling', description: 'Siklus hidup proses dan algoritma penjadwalan CPU.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Synchronization & Deadlock', description: 'Race condition, mutex, semaphore, dan pencegahan deadlock.', level: 'core', priority: 'advanced', sort_order: 2 },
    { title: 'Memory Management & Virtual Memory', description: 'Paging, segmentation, dan page replacement.', level: 'core', priority: 'important', sort_order: 3 },
  ],
  IF2405: [
    { title: 'Konsep Dasar Jaringan & Topologi', description: 'LAN, WAN, bandwidth, latency, dan perangkat jaringan.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Sistem Bilangan Biner & IPv4 Dasar', description: 'Konversi biner-desimal untuk pemahaman alamat IP.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Model OSI & TCP/IP', description: 'Lapisan protokol jaringan dan enkapsulasi paket.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Subnetting & Routing Dasar', description: 'Perhitungan CIDR, subnet mask, dan static/dynamic routing.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'HTTP, DNS & Keamanan Jaringan', description: 'Protokol application layer dan konsep keamanan dasar.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
  IF2406: [
    { title: 'Siklus Hidup Perangkat Lunak (SDLC)', description: 'Perbedaan Waterfall, Iterative, dan Agile/Scrum.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Requirement Engineering & User Story', description: 'Menggali kebutuhan fungsional dan non-fungsional.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'UML Diagram (Use Case, Class, Sequence)', description: 'Pemodelan arsitektur dan alur sistem perangkat lunak.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'Testing & Software Quality', description: 'Unit testing, integration testing, dan manajemen bug.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
  IF2407: [
    { title: 'HTML Semantik & CSS Layout', description: 'Struktur dokumen aksesibel, Flexbox, dan Grid.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'JavaScript ES6+ & DOM', description: 'Async/await, array methods, fetch API, dan event handling.', level: 'fundamental', priority: 'fundamental', sort_order: 2 },
    { title: 'Component-Based Architecture (React)', description: 'Props, state, hooks, dan modularisasi antarmuka.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'REST API Integration & Auth', description: 'Konsumsi API, autentikasi token, dan penanganan error.', level: 'core', priority: 'advanced', sort_order: 2 },
  ],
  IF2408: [
    { title: 'Logika Proposisional & Himpunan', description: 'Tabel kebenaran, ekuivalensi logika, dan operasi himpunan.', level: 'fundamental', priority: 'fundamental', sort_order: 1 },
    { title: 'Relasi, Fungsi & Kombinatorika', description: 'Sifat relasi, fungsi bijektif, permutasi, dan kombinasi.', level: 'core', priority: 'important', sort_order: 1 },
    { title: 'Teori Graf Dasar', description: 'Derajat simpul, jalur, sirkuit, dan graf berarah/tak berarah.', level: 'core', priority: 'important', sort_order: 2 },
    { title: 'Probabilitas & Statistika Deskriptif', description: 'Mean, varians, distribusi probabilitas, dan interpretasi data.', level: 'core', priority: 'advanced', sort_order: 3 },
  ],
}

export function getOptionLabel(options, value) {
  return options.find((item) => item.value === value)?.label ?? value
}
