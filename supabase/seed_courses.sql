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

  -- 1. Seed 8 Mata Kuliah Template (Total = 3+3+3+2+2+3+3+2 = 21 SKS)
  insert into public.courses (user_id, code, name, credits, sort_order)
  values
    (v_user_id, 'INF622202', 'Pemrograman Berorientasi Objek', 3, 1),
    (v_user_id, 'INF622204', 'Rekayasa Perangkat Lunak', 3, 2),
    (v_user_id, 'INF622206', 'Keamanan Sistem Komputer', 3, 3),
    (v_user_id, 'INF622208', 'Sistem Terdistribusi', 2, 4),
    (v_user_id, 'INF622210', 'Kecerdasan Artificial Lanjutan', 2, 5),
    (v_user_id, 'INF622212', 'Interaksi Manusia & Komputer', 3, 6),
    (v_user_id, 'INF622214', 'Grafika Komputer dan Visualisasi', 3, 7),
    (v_user_id, 'INF622216', 'Data Mining', 2, 8)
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
      ('INF622202', 'Variabel, Percabangan & Perulangan', 'Bisa bikin program kecil tanpa nyontek.', 'fundamental', 'fundamental', 1),
      ('INF622202', 'Function, Array & String', 'Parameter, return value, dan olah kumpulan data.', 'fundamental', 'fundamental', 2),
      ('INF622202', 'Referensi & Struktur Program', 'Beda nilai dan referensi, scope, baca pesan error.', 'fundamental', 'fundamental', 3),
      ('INF622202', 'Class, Object & Encapsulation', 'Atribut, method, constructor, access modifier.', 'core', 'important', 1),
      ('INF622202', 'Inheritance, Polymorphism & Interface', 'Pewarisan, overriding, abstraksi.', 'core', 'important', 2),
      ('INF622204', 'Flowchart & Dekomposisi Masalah', 'Pecah masalah jadi langkah dan modul.', 'fundamental', 'fundamental', 1),
      ('INF622204', 'Git Dasar', 'Commit, branch, merge.', 'fundamental', 'fundamental', 2),
      ('INF622204', 'Dasar Basis Data & ERD', 'Entitas, relasi, tabel.', 'fundamental', 'fundamental', 3),
      ('INF622204', 'SDLC & Agile', 'Waterfall, Scrum, dan kapan dipakai.', 'core', 'important', 1),
      ('INF622204', 'Requirement & UML', 'Use case, class, dan sequence diagram.', 'core', 'important', 2),
      ('INF622206', 'Dasar Jaringan (TCP/IP, HTTP, DNS)', 'Alur data dari client ke server.', 'fundamental', 'fundamental', 1),
      ('INF622206', 'Linux CLI & Permission', 'Navigasi, hak akses, proses.', 'fundamental', 'fundamental', 2),
      ('INF622206', 'Biner, Hex & Modulo', 'Bekal untuk memahami kriptografi.', 'fundamental', 'fundamental', 3),
      ('INF622206', 'CIA Triad & Ancaman Umum', 'Kerahasiaan, integritas, ketersediaan.', 'core', 'important', 1),
      ('INF622206', 'Kriptografi & Autentikasi', 'Enkripsi, hashing, pengelolaan password.', 'core', 'important', 2),
      ('INF622208', 'Process, Thread & Concurrency', 'Konsep dasar sistem operasi dan race condition.', 'fundamental', 'fundamental', 1),
      ('INF622208', 'Jaringan & Client-Server', 'IP, port, request-response.', 'fundamental', 'fundamental', 2),
      ('INF622208', 'API & Format Data', 'HTTP dan JSON.', 'fundamental', 'fundamental', 3),
      ('INF622208', 'Komunikasi Antar Proses', 'RPC dan message queue.', 'core', 'important', 1),
      ('INF622208', 'Replikasi & Konsistensi', 'Toleransi kegagalan dan CAP.', 'core', 'important', 2),
      ('INF622210', 'Python Dasar', 'Fungsi, list, dictionary.', 'fundamental', 'fundamental', 1),
      ('INF622210', 'Probabilitas & Aljabar Linear Dasar', 'Peluang, Bayes, vektor, matriks.', 'fundamental', 'fundamental', 2),
      ('INF622210', 'Dasar AI & Searching', 'BFS, DFS, heuristik.', 'fundamental', 'fundamental', 3),
      ('INF622210', 'Machine Learning Dasar', 'Training, testing, overfitting.', 'core', 'important', 1),
      ('INF622210', 'Neural Network', 'Neuron, bobot, fungsi aktivasi.', 'core', 'important', 2),
      ('INF622212', 'Prinsip Desain Antarmuka', 'Hierarki, konsistensi, feedback.', 'fundamental', 'fundamental', 1),
      ('INF622212', 'Wireframe & Prototype', 'Sketsa alur di kertas atau Figma.', 'fundamental', 'fundamental', 2),
      ('INF622212', 'Usability Heuristics & Evaluasi', 'Heuristik Nielsen dan usability testing.', 'core', 'important', 1),
      ('INF622212', 'User Research', 'Persona dan task analysis.', 'core', 'important', 2),
      ('INF622214', 'Vektor & Matriks', 'Operasi dasar dan perkalian matriks.', 'fundamental', 'fundamental', 1),
      ('INF622214', 'Trigonometri & Koordinat', 'Sin, cos, sudut, sistem koordinat.', 'fundamental', 'fundamental', 2),
      ('INF622214', 'Loop & Array 2D', 'Piksel sebagai grid.', 'fundamental', 'fundamental', 3),
      ('INF622214', 'Transformasi 2D & 3D', 'Translasi, rotasi, skala, proyeksi.', 'core', 'important', 1),
      ('INF622214', 'Rendering & Visualisasi Data', 'Rasterisasi, warna, pemilihan grafik.', 'core', 'important', 2),
      ('INF622216', 'Statistika Deskriptif', 'Mean, median, varians, distribusi.', 'fundamental', 'fundamental', 1),
      ('INF622216', 'SQL Dasar', 'Select, join, group by.', 'fundamental', 'fundamental', 2),
      ('INF622216', 'Python & Tabel Data', 'Baca dan bersihkan data CSV.', 'fundamental', 'fundamental', 3),
      ('INF622216', 'Preprocessing Data', 'Missing value, normalisasi.', 'core', 'important', 1),
      ('INF622216', 'Classification, Clustering & Association', 'Teknik utama data mining.', 'core', 'important', 2)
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
