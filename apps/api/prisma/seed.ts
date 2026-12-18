import { Priority, PrismaClient, Role, TaskStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/** Password sama untuk semua akun demo (didokumentasikan di README). */
const DEMO_PASSWORD = 'Password123!';

const USER_IDS = {
  admin: '00000000-0000-4000-8000-000000000001',
  manager: '00000000-0000-4000-8000-000000000002',
  member: '00000000-0000-4000-8000-000000000003',
  member2: '00000000-0000-4000-8000-000000000004',
} as const;

const users = [
  { id: USER_IDS.admin, email: 'admin@taskplatform.test', name: 'Admin Platform', role: Role.ADMIN },
  { id: USER_IDS.manager, email: 'manager@taskplatform.test', name: 'Manager Riset', role: Role.MANAGER },
  { id: USER_IDS.member, email: 'member@taskplatform.test', name: 'Analyst Watchlist', role: Role.MEMBER },
  { id: USER_IDS.member2, email: 'member2@taskplatform.test', name: 'Analyst Backtest', role: Role.MEMBER },
];

const daysFromNow = (days: number): Date => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
};

const tasks = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Analisis fundamental BBCA — valuasi P/E & PBV',
    description: 'Bandingkan P/E dan PBV BBCA terhadap rata-rata 5 tahun dan peer perbankan.',
    status: TaskStatus.IN_PROGRESS,
    priority: Priority.HIGH,
    dueDate: daysFromNow(3),
    createdById: USER_IDS.manager,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Review laporan keuangan TLKM Q3 2026',
    description: 'Cek pertumbuhan pendapatan, margin EBITDA, dan belanja modal.',
    status: TaskStatus.IN_REVIEW,
    priority: Priority.HIGH,
    dueDate: daysFromNow(1),
    createdById: USER_IDS.manager,
    assigneeId: USER_IDS.member2,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Screening saham IDX sektor perbankan',
    description: 'Filter: kapitalisasi > 20T, ROE > 12%, DER < 2. Hasilkan shortlist 10 emiten.',
    status: TaskStatus.TODO,
    priority: Priority.MEDIUM,
    dueDate: daysFromNow(7),
    createdById: USER_IDS.admin,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Update watchlist energi & komoditas',
    description: 'Tinjau ulang harga acuan batu bara dan CPO untuk emiten watchlist.',
    status: TaskStatus.TODO,
    priority: Priority.LOW,
    dueDate: daysFromNow(12),
    createdById: USER_IDS.member2,
    assigneeId: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Backtest strategi breakout 20 hari',
    description: 'Uji pada 5 tahun data historis; laporkan win rate, drawdown, dan Sharpe ratio.',
    status: TaskStatus.IN_PROGRESS,
    priority: Priority.MEDIUM,
    dueDate: daysFromNow(9),
    createdById: USER_IDS.member2,
    assigneeId: USER_IDS.member2,
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    title: 'Dokumentasi metodologi DCF',
    description: 'Tulis asumsi WACC, terminal growth, dan sensitivitas valuasi.',
    status: TaskStatus.DONE,
    priority: Priority.MEDIUM,
    dueDate: daysFromNow(-5),
    createdById: USER_IDS.manager,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Verifikasi data dividen yield BBRI',
    description: 'Cek payout ratio dan jadwal cum-dividend terhadap pengumuman emiten.',
    status: TaskStatus.TODO,
    priority: Priority.HIGH,
    dueDate: daysFromNow(2),
    createdById: USER_IDS.member,
    assigneeId: USER_IDS.member2,
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Analisis risiko portofolio semester ini',
    description: 'Hitung VaR sederhana dan konsentrasi sektor pada portofolio contoh.',
    status: TaskStatus.IN_PROGRESS,
    priority: Priority.URGENT,
    dueDate: daysFromNow(1),
    createdById: USER_IDS.admin,
    assigneeId: USER_IDS.manager,
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Migrasi data historis harga ke Postgres',
    description: 'Pindahkan 10 tahun OHLC dari CSV ke tabel harga harian.',
    status: TaskStatus.DONE,
    priority: Priority.LOW,
    dueDate: daysFromNow(-12),
    createdById: USER_IDS.admin,
    assigneeId: USER_IDS.member2,
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    title: 'Validasi sumber data fundamental emiten',
    description: 'Bandingkan angka laporan keuangan dari 2 sumber berbeda untuk 20 emiten.',
    status: TaskStatus.TODO,
    priority: Priority.MEDIUM,
    dueDate: daysFromNow(14),
    createdById: USER_IDS.manager,
    assigneeId: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    title: 'Buat ringkasan mingguan pasar untuk tim',
    description: 'IHSG, sektor unggulan, dan katalis minggu depan. Maksimal 1 halaman.',
    status: TaskStatus.TODO,
    priority: Priority.LOW,
    dueDate: daysFromNow(4),
    createdById: USER_IDS.member,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000012',
    title: 'Perbaiki skrip ingest harga harian',
    description: 'Skrip gagal saat sumber mengembalikan baris kosong; tambahkan retry & logging.',
    status: TaskStatus.IN_REVIEW,
    priority: Priority.URGENT,
    dueDate: daysFromNow(0),
    createdById: USER_IDS.admin,
    assigneeId: USER_IDS.member2,
  },
  {
    id: '10000000-0000-4000-8000-000000000013',
    title: 'Kajian saham teknologi AS (earnings review)',
    description: 'Ringkas hasil earnings 3 emiten teknologi besar dan implikasinya.',
    status: TaskStatus.TODO,
    priority: Priority.MEDIUM,
    dueDate: daysFromNow(10),
    createdById: USER_IDS.manager,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000014',
    title: 'Arsipkan laporan analisis kuartal lalu',
    description: 'Pindahkan laporan selesai ke folder arsip dan perbarui indeks.',
    status: TaskStatus.DONE,
    priority: Priority.LOW,
    dueDate: daysFromNow(-20),
    createdById: USER_IDS.member,
    assigneeId: USER_IDS.member,
  },
  {
    id: '10000000-0000-4000-8000-000000000015',
    title: 'Draft analisis saham delisting (dibatalkan)',
    description: 'Contoh task soft-deleted untuk menguji filter deletedAt.',
    status: TaskStatus.TODO,
    priority: Priority.LOW,
    dueDate: daysFromNow(20),
    createdById: USER_IDS.admin,
    assigneeId: null,
    deletedAt: daysFromNow(-1),
  },
];
const comments = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    taskId: '10000000-0000-4000-8000-000000000001',
    authorId: USER_IDS.manager,
    body: 'Pakai data kuartal terakhir ya, jangan data tahunan.',
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    taskId: '10000000-0000-4000-8000-000000000001',
    authorId: USER_IDS.member,
    body: 'Siap, P/E saat ini 22.4 vs rata-rata 5 tahun 24.1.',
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    taskId: '10000000-0000-4000-8000-000000000002',
    authorId: USER_IDS.member2,
    body: 'Margin EBITDA naik 180 bps QoQ. Draft slide sudah saya unggah ke folder tim.',
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    taskId: '10000000-0000-4000-8000-000000000008',
    authorId: USER_IDS.admin,
    body: 'Tolong tambahkan skenario suku bunga naik 50 bps.',
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    taskId: '10000000-0000-4000-8000-000000000012',
    authorId: USER_IDS.manager,
    body: 'Sudah dicek di staging? Kalau aman langsung merge.',
  },
];

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, passwordHash, isActive: true },
      create: { ...user, passwordHash, isActive: true },
    });
  }

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: task,
      create: task,
    });
  }

  for (const comment of comments) {
    await prisma.comment.upsert({
      where: { id: comment.id },
      update: { body: comment.body },
      create: comment,
    });
  }

  const [userCount, taskCount, commentCount] = await Promise.all([
    prisma.user.count(),
    prisma.task.count(),
    prisma.comment.count(),
  ]);

  console.log(
    `Seed selesai: ${userCount} users, ${taskCount} tasks (termasuk 1 soft-deleted), ${commentCount} comments.`,
  );
  console.log(`Akun demo: admin|manager|member|member2 @taskplatform.test / ${DEMO_PASSWORD}`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
