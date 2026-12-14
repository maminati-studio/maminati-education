# Kebutuhan database (Supabase)

Halaman-halaman situs ini memanggil tabel, fungsi database (RPC), dan Edge Function di bawah. Daftar ini disusun dari kode di `assets/js/` dan `*.html`. Skema SQL, kebijakan RLS, isi fungsi, dan Edge Function **tidak disertakan**; daftar ini adalah kontrak yang harus dipenuhi backend Anda.

Tiruan di `assets/js/demo-backend.js` meniru kontrak ini di browser dan bisa dipakai sebagai acuan bentuk data.

## Jika Anda punya proyek Supabase versi asli

Struktur database (tanpa data) dan kode Edge Function bisa diambil dengan Supabase CLI, lalu diperiksa sebelum diunggah:

```bash
supabase login
supabase link --project-ref <ref-proyek>
supabase db dump -f supabase/schema.sql      # struktur saja; jangan pakai --data-only
supabase functions download bayar
supabase functions download bayar-doku
supabase functions download cek-doku
```

Sebelum commit, pastikan tidak ada email, nomor HP, nama siswa, kunci API, atau isi tabel yang ikut.

## Tabel

| Tabel | Kolom yang dipakai |
|---|---|
| `profiles` | `id` (= `auth.users.id`), `full_name`, `phone`, `city`, `role` (`siswa`/`admin`), `daily_target`, `created_at` |
| `classes` | `id`, `name`, `description`, `sort_order`, `is_active` |
| `class_members` | `class_id`, `user_id` |
| `subscriptions` | `user_id`, `starts_at`, `ends_at` (akses premium lama) |
| `announcements` | `title`, `body`, `created_at`, `class_id` |
| `spotlights` | `title`, `body`, `cta_text`, `cta_url`, `theme`, `sort_order` |
| `settings` | `key`, `value` (misalnya `event_title`, `event_at` untuk pita acara di beranda) |
| `news` | `slug`, `tag`, `title`, `summary`, `body`, `sources` (json), `published_on`, `is_published`, `created_at` |
| `topics` | `id`, `section` (`TWK`/`TIU`/`TKP`), `name`, `sort_order`, `premium_only`, `class_id` |
| `materials` | `id`, `topic_id`, `title`, `summary`, `body`, `minutes`, `is_free` |
| `questions` | `id`, `topic_id`, `section`, `body`, `explanation`, `in_practice`, `created_at` |
| `question_options` | `id`, `question_id`, `label`, `body`, `points` |
| `exams` | `id`, `kind` (`tryout`/`kuis`), `title`, `description`, `duration_minutes`, `passing` (json, misalnya `{"TWK":65,"TIU":80,"TKP":166}`), `is_free`, `is_published`, `class_id` |
| `exam_questions` | `exam_id`, `question_id`, `position` (unik per `exam_id,question_id`) |
| `attempts` | `id`, `user_id`, `exam_id`, `attempt_no`, `started_at`, `deadline_at`, `finished_at`, `score_total`, `passed`, `section_scores` (json) |
| `packages` | `id`, `name`, `kind` (`satuan`/`bundel`/`kelas`), `price`, `price_strike`, `description`, `is_active`, `sort_order` |
| `package_items` | `package_id`, `child_id` (isi paket bundel) |
| `user_packages` | `id`, `user_id`, `package_id`, `source` (`beli`/`bonus`/`admin`), `amount`, `note`, `created_at`, `ends_at` |
| `pay_methods` | `code`, `is_active` |
| `student_reports` | `id`, `user_id`, `period`, `target`, `teacher`, `summary`, `aspects`, `saran`, `biodata`, `stats`, `is_published`, `created_at` |

Kunci jawaban (`question_options.points`) dan `questions.explanation` tidak boleh bisa dibaca langsung oleh siswa. Siswa hanya menerimanya lewat fungsi `check_practice_answer` dan `get_attempt_review`.

## Fungsi database (RPC)

**Siswa dan umum**

| Fungsi | Parameter | Mengembalikan |
|---|---|---|
| `track` | `p_visitor`, `p_kind`, `p_source`, `p_path` | – (statistik kunjungan) |
| `mark_active` | `p_login` | – |
| `my_packages` | – | `{ packages: [{ id, name, kind, ends_at }] }` |
| `my_today_stats` | – | `{ answered_today, target, streak, total_answered, tryouts_done }` |
| `recent_activity` | `p_limit` | `[{ name, activity, at }]` (nama disamarkan) |
| `my_schedules` | – | `[{ id, class_name, title, starts_at, meeting_url, locked }]` |
| `leaderboard` | `p_kind`, `p_class` | `[{ rank, name, city, value, is_me }]` |
| `list_packages` | – | `[{ id, name, kind, price, price_strike, description, is_active, owned, question_count, tryouts: [], topics: [], children: [] }]` |
| `list_pay_methods` | `p_package` | `[{ code, label, fee, total, hint }]` |
| `my_payments` | – | `[{ order_id, package, provider, status, amount, created_at }]` |
| `list_exams` | `p_kind` | `[{ id, title, description, question_count, duration_minutes, passing, is_free, locked, packages, ongoing_attempt, attempts_done, best_score }]` |
| `start_attempt` | `p_exam` | id pengerjaan |
| `get_attempt` | `p_attempt` | `{ title, server_now, deadline_at, finished_at, questions: [{ id, section, body, options: [{ id, label, body }], answer, doubtful }] }` |
| `save_answer` | `p_attempt`, `p_question`, `p_option`, `p_doubtful` | `"ok"` atau `"expired"` |
| `finish_attempt` | `p_attempt` | – (menghitung nilai di server) |
| `get_attempt_review` | `p_attempt` | `{ exam_id, title, attempt_no, started_at, finished_at, score_total, passed, section_scores, passing, questions: [{ ..., options: [{ id, label, body, points }], answer, earned, explanation }] }` |
| `exam_leaderboard` | `p_exam`, `p_limit` | `[{ rank, name, score_total, is_me }]` |
| `list_practice_topics` | – | `[{ id, section, name, premium_only, total, done, locked, packages }]` |
| `get_practice_questions` | `p_topic` | `[{ id, number, section, body, options: [{ id, label, body }] }]` |
| `check_practice_answer` | `p_question`, `p_option` | `{ earned, max_points, options: [{ id, points }], explanation }` |
| `list_all_materials` | – | `[{ id, topic_id, section, title, summary, minutes, is_free, locked }]` |
| `my_materi_access` | – | `[{ open, satuan, need }]` |
| `search_materials` | `p_q` | `[{ id, title, summary, section, snippet, hits, locked }]` |
| `report_stats` | `p_user` | `{ profil, tryout: [], latihan: [] }` |

**Admin** (setiap fungsi wajib memeriksa bahwa pemanggil ber-`role` admin)

| Fungsi | Parameter |
|---|---|
| `admin_find_users` | `p_q` |
| `admin_list_accounts` | – |
| `admin_list_grants` | `p_limit` |
| `admin_grant_package` | `p_email`, `p_package`, `p_amount`, `p_source`, `p_note`, `p_days` |
| `admin_gift_package` | `p_email`, `p_package`, `p_source`, `p_amount`, `p_months`, `p_note` |
| `admin_ensure_topic_package` | `p_name`, `p_topics` |
| `admin_ensure_exam_package` | `p_exam`, `p_topics` |
| `admin_stats` | `p_from`, `p_to` |

## Edge Function (pembayaran online)

| Nama | Dipanggil dari | Fungsi |
|---|---|---|
| `bayar` | `paket.js` | membuat transaksi Midtrans Snap |
| `bayar-doku` | `paket.js` | membuat tagihan DOKU |
| `cek-doku` | `paket.js` | memeriksa status tagihan DOKU |

Server Key Midtrans dan kunci DOKU disimpan sebagai secret Supabase (`supabase secrets set ...`), tidak pernah di `config.js`. Notifikasi pembayaran (webhook) dari gateway juga perlu ditangani di sisi server supaya paket aktif otomatis.
