-- ============================================================================
-- STUDY HUB V3 — IDEMPOTENT SEED DATA: 8 MATA KULIAH (21 SKS) + TOPIK AWAL
-- File: supabase/seed_courses.sql
--
-- PENTING:
-- PRD hanya menyebutkan "8 mata kuliah dengan total 21 SKS" untuk Mahasiswa
-- Informatika Semester 4 dan menyebut contoh "PBO", tanpa mencantumkan daftar
-- kode/nama/SKS KRS asli Anda.
--
-- Silakan SESUAIKAN kode, nama, SKS, dan topik di bawah ini dengan KRS Anda
-- sebelum menjalankan script ini di Supabase SQL Editor.
--
-- Script ini IDEMPOTEN: aman dijalankan ulang tanpa membuat data duplikat
-- (menggunakan ON CONFLICT DO NOTHING).
--
-- PRASYARAT:
-- Buat akun pribadi terlebih dahulu di:
-- Supabase Dashboard -> Authentication -> Users -> Add User
-- ============================================================================

do $$
declare
  v_user_id uuid;
begin
  -- Mengambil user pertama yang ada di auth.users (aplikasi single-user).
  -- Jika ada lebih dari satu user, ganti dengan UUID akun Anda secara eksplisit.
  select id into v_user_id
  from auth.users
  order by created_at asc
  limit 1;

  if v_user_id is null then
    raise exception 'Belum ada user di auth.users. Buat akun pribadi terlebih dahulu di Supabase Authentication Dashboard.';
  end if;

  -- Pastikan profile & settings tersedia (idempoten jika akun dibuat sebelum trigger)
  insert into public.profiles (id, full_name, semester, academic_year)
  values (v_user_id, 'Mahasiswa Informatika', 4, '2026/2027')
  on conflict (id) do nothing;

  insert into public.settings (user_id, daily_study_target, default_timer, theme)
  values (v_user_id, 120, 25, 'light')
  on conflict (user_id) do nothing;

  -- 1. Seed 8 Mata Kuliah Template (Total = 3+3+3+3+3+2+2+2 = 21 SKS)
  insert into public.courses (user_id, code, name, credits, sort_order)
  values
    (v_user_id, 'IF2401', 'Pemrograman Berorientasi Objek', 3, 1),
    (v_user_id, 'IF2402', 'Basis Data', 3, 2),
    (v_user_id, 'IF2403', 'Struktur Data & Algoritma', 3, 3),
    (v_user_id, 'IF2404', 'Sistem Operasi', 3, 4),
    (v_user_id, 'IF2405', 'Jaringan Komputer', 3, 5),
    (v_user_id, 'IF2406', 'Rekayasa Perangkat Lunak', 2, 6),
    (v_user_id, 'IF2407', 'Pemrograman Web', 2, 7),
    (v_user_id, 'IF2408', 'Matematika Diskrit & Statistika', 2, 8)
  on conflict (user_id, code) do nothing;

  -- 2. Inisialisasi catatan kosong per mata kuliah (idempoten)
  insert into public.notes (user_id, course_id, content)
  select v_user_id, c.id, ''
  from public.courses c
  where c.user_id = v_user_id
  on conflict (user_id, course_id) do nothing;

  -- 3. Seed topik awal (Fundamental Level & Semester 4 Core Materials)
  with seed_topics(course_code, title, description, level, priority, sort_order) as (
    values
      -- IF2401: Pemrograman Berorientasi Objek
      ('IF2401', 'Dasar Pemrograman & Tipe Data', 'Review variabel, percabangan, perulangan, dan fungsi.', 'fundamental', 'fundamental', 1),
      ('IF2401', 'Array, String & Method', 'Manipulasi koleksi sederhana dan pemisahan logika ke fungsi.', 'fundamental', 'fundamental', 2),
      ('IF2401', 'Class, Object & Constructor', 'Konsep cetak biru objek, atribut, method, dan inisialisasi.', 'core', 'important', 1),
      ('IF2401', 'Encapsulation & Access Modifier', 'Pembatasan akses data menggunakan private, protected, dan public.', 'core', 'important', 2),
      ('IF2401', 'Inheritance, Polymorphism & Abstraction', 'Pewarisan kelas, overriding, abstract class, dan interface.', 'core', 'advanced', 3),

      -- IF2402: Basis Data
      ('IF2402', 'Model Data & ERD Dasar', 'Entitas, atribut, relasi, dan kardinalitas dasar.', 'fundamental', 'fundamental', 1),
      ('IF2402', 'Dasar SQL (DDL & DML)', 'Membuat tabel, insert, update, delete, dan select sederhana.', 'fundamental', 'fundamental', 2),
      ('IF2402', 'Normalisasi Basis Data (1NF–3NF)', 'Menghilangkan redundansi dan anomali data.', 'core', 'important', 1),
      ('IF2402', 'Join, Subquery & Aggregation', 'Penggabungan tabel kompleks dan analisis query.', 'core', 'important', 2),
      ('IF2402', 'Transaction, ACID & Indexing', 'Integritas transaksi, concurrency, dan optimasi query.', 'core', 'advanced', 3),

      -- IF2403: Struktur Data & Algoritma
      ('IF2403', 'Kompleksitas Waktu & Ruang (Big-O)', 'Analisis efisiensi algoritma secara asimtotik.', 'fundamental', 'fundamental', 1),
      ('IF2403', 'Rekursi & Pointer/Referensi', 'Konsep base case, recursive case, dan manajemen referensi.', 'fundamental', 'fundamental', 2),
      ('IF2403', 'Linked List, Stack & Queue', 'Implementasi dan penggunaan struktur data linear.', 'core', 'important', 1),
      ('IF2403', 'Tree, BST & Heap', 'Traversal pohon biner dan struktur data prioritas.', 'core', 'important', 2),
      ('IF2403', 'Graph & Shortest Path', 'BFS, DFS, serta algoritma pencarian jalur terpendek.', 'core', 'advanced', 3),

      -- IF2404: Sistem Operasi
      ('IF2404', 'Arsitektur Komputer Dasar', 'Interaksi CPU, memori, register, dan perangkat I/O.', 'fundamental', 'fundamental', 1),
      ('IF2404', 'Pengenalan CLI Linux', 'Navigasi direktori, permission file, dan manajemen proses dasar.', 'fundamental', 'fundamental', 2),
      ('IF2404', 'Process, Thread & CPU Scheduling', 'Siklus hidup proses dan algoritma penjadwalan CPU.', 'core', 'important', 1),
      ('IF2404', 'Synchronization & Deadlock', 'Race condition, mutex, semaphore, dan pencegahan deadlock.', 'core', 'advanced', 2),
      ('IF2404', 'Memory Management & Virtual Memory', 'Paging, segmentation, dan page replacement.', 'core', 'important', 3),

      -- IF2405: Jaringan Komputer
      ('IF2405', 'Konsep Dasar Jaringan & Topologi', 'LAN, WAN, bandwidth, latency, dan perangkat jaringan.', 'fundamental', 'fundamental', 1),
      ('IF2405', 'Sistem Bilangan Biner & IPv4 Dasar', 'Konversi biner-desimal untuk pemahaman alamat IP.', 'fundamental', 'fundamental', 2),
      ('IF2405', 'Model OSI & TCP/IP', 'Lapisan protokol jaringan dan enkapsulasi paket.', 'core', 'important', 1),
      ('IF2405', 'Subnetting & Routing Dasar', 'Perhitungan CIDR, subnet mask, dan static/dynamic routing.', 'core', 'important', 2),
      ('IF2405', 'HTTP, DNS & Keamanan Jaringan', 'Protokol application layer dan konsep keamanan dasar.', 'core', 'advanced', 3),

      -- IF2406: Rekayasa Perangkat Lunak
      ('IF2406', 'Siklus Hidup Perangkat Lunak (SDLC)', 'Perbedaan Waterfall, Iterative, dan Agile/Scrum.', 'fundamental', 'fundamental', 1),
      ('IF2406', 'Requirement Engineering & User Story', 'Menggali kebutuhan fungsional dan non-fungsional.', 'core', 'important', 1),
      ('IF2406', 'UML Diagram (Use Case, Class, Sequence)', 'Pemodelan arsitektur dan alur sistem perangkat lunak.', 'core', 'important', 2),
      ('IF2406', 'Testing & Software Quality', 'Unit testing, integration testing, dan manajemen bug.', 'core', 'advanced', 3),

      -- IF2407: Pemrograman Web
      ('IF2407', 'HTML Semantik & CSS Layout', 'Struktur dokumen aksesibel, Flexbox, dan Grid.', 'fundamental', 'fundamental', 1),
      ('IF2407', 'JavaScript ES6+ & DOM', 'Async/await, array methods, fetch API, dan event handling.', 'fundamental', 'fundamental', 2),
      ('IF2407', 'Component-Based Architecture (React)', 'Props, state, hooks, dan modularisasi antarmuka.', 'core', 'important', 1),
      ('IF2407', 'REST API Integration & Auth', 'Konsumsi API, autentikasi token, dan penanganan error.', 'core', 'advanced', 2),

      -- IF2408: Matematika Diskrit & Statistika
      ('IF2408', 'Logika Proposisional & Himpunan', 'Tabel kebenaran, ekuivalensi logika, dan operasi himpunan.', 'fundamental', 'fundamental', 1),
      ('IF2408', 'Relasi, Fungsi & Kombinatorika', 'Sifat relasi, fungsi bijektif, permutasi, dan kombinasi.', 'core', 'important', 1),
      ('IF2408', 'Teori Graf Dasar', 'Derajat simpul, jalur, sirkuit, dan graf berarah/tak berarah.', 'core', 'important', 2),
      ('IF2408', 'Probabilitas & Statistika Deskriptif', 'Mean, varians, distribusi probabilitas, dan interpretasi data.', 'core', 'advanced', 3)
  )
  insert into public.topics (user_id, course_id, title, description, level, priority, status, sort_order)
  select
    v_user_id,
    c.id,
    st.title,
    st.description,
    st.level,
    st.priority,
    'not_started',
    st.sort_order
  from seed_topics st
  join public.courses c
    on c.user_id = v_user_id
   and c.code = st.course_code
  on conflict (course_id, level, title) do nothing;

  raise notice 'Seed Study Hub V3 selesai untuk user_id: %', v_user_id;
end;
$$;
