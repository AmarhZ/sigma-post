import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("penulis"),
  active: boolean("active").notNull().default(true),
  sessionVersion: integer("session_version").notNull().default(0),
  totpSecret: text("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  totpLastStep: integer("totp_last_step").notNull().default(0),
  recoveryCodes: jsonb("recovery_codes").$type<string[]>().notNull().default([]),
  bio: text("bio").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_key_idx").on(t.key, t.at)],
);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
});

/** Liputan khusus: sekumpulan berita tentang satu peristiwa atau tema yang berjalan lama. */
export const series = pgTable("series", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const articles = pgTable(
  "articles",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull().default(""),
    summary: text("summary").notNull().default(""),
    body: text("body").notNull().default(""),
    kind: text("kind").notNull().default("berita"),
    categoryId: integer("category_id").references(() => categories.id),
    seriesId: integer("series_id").references(() => series.id, { onDelete: "set null" }),
    authorId: integer("author_id").references(() => users.id),
    status: text("status").notNull().default("draf"),
    imageUrl: text("image_url").notNull().default(""),
    imageThumbUrl: text("image_thumb_url").notNull().default(""),
    imageWidth: integer("image_width").notNull().default(0),
    imageHeight: integer("image_height").notNull().default(0),
    imageAlt: text("image_alt").notNull().default(""),
    imageCaption: text("image_caption").notNull().default(""),
    imageCredit: text("image_credit").notNull().default(""),
    metaDescription: text("meta_description").notNull().default(""),
    correctionNote: text("correction_note").notNull().default(""),
    correctionAt: timestamp("correction_at", { withTimezone: true }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    views: integer("views").notNull().default(0),
    lockedBy: integer("locked_by").references(() => users.id),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("articles_status_published_idx").on(t.status, t.publishedAt),
    index("articles_category_idx").on(t.categoryId),
    index("articles_series_idx").on(t.seriesId),
  ],
);

export const revisions = pgTable("revisions", {
  id: serial("id").primaryKey(),
  articleId: integer("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notes = pgTable("notes", {
  id: serial("id").primaryKey(),
  articleId: integer("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  href: text("href").notNull().default(""),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homepage = pgTable("homepage", {
  id: integer("id").primaryKey(),
  featuredId: integer("featured_id").references(() => articles.id, { onDelete: "set null" }),
  tickerOn: boolean("ticker_on").notNull().default(true),
  tickerText: text("ticker_text").notNull().default("Terkini"),
  picks: jsonb("picks").$type<number[]>().notNull().default([]),
});

export type Article = typeof articles.$inferSelect;
export type User = typeof users.$inferSelect;

export const tags = pgTable("tags", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const articleTags = pgTable(
  "article_tags",
  {
    articleId: integer("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
    tagId: integer("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.tagId] }), index("article_tags_tag_idx").on(t.tagId)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    userName: text("user_name").notNull(), // salinan nama saat kejadian, supaya catatan tetap terbaca bila nama diganti
    category: text("category").notNull(), // artikel, akun, pengguna, beranda
    action: text("action").notNull(),
    targetType: text("target_type").notNull().default(""),
    targetId: integer("target_id"),
    detail: text("detail").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt), index("audit_log_category_idx").on(t.category, t.createdAt)],
);

/**
 * Kunjungan per berita per hari (zona Asia/Jakarta) per jenis sumber. Hanya hitungan: tidak ada alamat IP,
 * pengenal pengunjung, atau alamat perujuk lengkap yang disimpan.
 */
export const articleViewsDaily = pgTable(
  "article_views_daily",
  {
    articleId: integer("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    source: text("source").notNull(), // langsung, pencarian, sosial, internal, lainnya
    views: integer("views").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.day, t.source] }), index("views_daily_day_idx").on(t.day)],
);

/** Laporan kesalahan dari pembaca. `contact` (email) opsional dan dihapus bersama laporan lama oleh cron harian. */
export const articleReports = pgTable(
  "article_reports",
  {
    id: serial("id").primaryKey(),
    articleId: integer("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // fakta, ketik, foto, lainnya
    message: text("message").notNull(),
    contact: text("contact").notNull().default(""),
    status: text("status").notNull().default("baru"), // baru, selesai, ditolak
    handledBy: integer("handled_by").references(() => users.id, { onDelete: "set null" }),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("article_reports_status_idx").on(t.status, t.createdAt), index("article_reports_article_idx").on(t.articleId)],
);

/** Nilai kecil milik sistem, misalnya waktu terakhir tugas terjadwal berjalan. */
export const systemState = pgTable("system_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Galat yang dicatat sendiri oleh aplikasi, dikelompokkan menurut sidik jari (jenis galat + sumber), bukan per kejadian.
 * Isinya sudah dibersihkan (lib/errors.ts): tanpa nilai kueri, email, kata sandi, alamat IP, atau parameter alamat halaman.
 */
export const errorLog = pgTable(
  "error_log",
  {
    id: serial("id").primaryKey(),
    fingerprint: text("fingerprint").notNull().unique(),
    source: text("source").notNull(), // server atau browser
    message: text("message").notNull(),
    stack: text("stack").notNull().default(""),
    path: text("path").notNull().default("/"),
    count: integer("count").notNull().default(1),
    status: text("status").notNull().default("baru"), // baru atau selesai
    firstAt: timestamp("first_at", { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
    alertedAt: timestamp("alerted_at", { withTimezone: true }),
  },
  (t) => [index("error_log_last_idx").on(t.status, t.lastAt)],
);
