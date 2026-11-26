/**
 * Fills a LOCAL database with deterministic synthetic data for development,
 * demos, and load testing.
 *
 *   node --env-file=.env.perf prisma/seed.js --villages 20000 --reset
 *
 * --villages N  number of villages to create (default 5000)
 * --reset       wipe every table first (otherwise refuses to seed a
 *               database that already has villages)
 *
 * Safety: it only runs against localhost or the Docker Compose `db` host,
 * so it can never touch the shared cloud database by accident.
 *
 * Data is generated from a fixed PRNG seed, so every run produces the same
 * villages, which keeps load-test runs comparable.
 */
import bcrypt from "bcrypt";
import { prisma } from "../src/config/db.js";

// ---------- Safety guard ----------

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "db"]);
const databaseHost = new URL(process.env.DATABASE_URL).hostname;

if (!LOCAL_HOSTS.has(databaseHost)) {
  console.error(
    `Refusing to seed "${databaseHost}": the seed script only runs against a local database.`
  );
  process.exit(1);
}

// ---------- Options ----------

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};

const VILLAGE_COUNT = Number(option("villages", 5000));
const RESET = args.includes("--reset");
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "qaryati-local-123";
const BATCH_SIZE = 1000;

if (!Number.isInteger(VILLAGE_COUNT) || VILLAGE_COUNT < 1) {
  console.error("--villages must be a positive integer");
  process.exit(1);
}

// ---------- Deterministic random helpers ----------

/** mulberry32: tiny seeded PRNG so every run generates identical data. */
const createRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const random = createRandom(20261201);
const pick = (items) => items[Math.floor(random() * items.length)];
const between = (min, max) => min + Math.floor(random() * (max - min + 1));
/** Roughly bell-shaped offset in [-spread, spread]. */
const jitter = (spread) => (random() + random() + random() - 1.5) * (spread / 1.5);

// ---------- Reference data ----------

// Real governorates with approximate centres; villages are placed nearby.
const GOVERNORATES = [
  ["جنين", "Jenin", 32.46, 35.3],
  ["طوباس", "Tubas", 32.32, 35.37],
  ["طولكرم", "Tulkarm", 32.31, 35.03],
  ["نابلس", "Nablus", 32.22, 35.26],
  ["قلقيلية", "Qalqilya", 32.19, 34.97],
  ["سلفيت", "Salfit", 32.08, 35.18],
  ["رام الله والبيرة", "Ramallah and Al-Bireh", 31.9, 35.2],
  ["أريحا", "Jericho", 31.86, 35.46],
  ["القدس", "Jerusalem", 31.78, 35.23],
  ["بيت لحم", "Bethlehem", 31.7, 35.2],
  ["الخليل", "Hebron", 31.53, 35.1],
  ["شمال غزة", "North Gaza", 31.54, 34.5],
  ["غزة", "Gaza", 31.5, 34.46],
  ["دير البلح", "Deir al-Balah", 31.42, 34.35],
  ["خانيونس", "Khan Yunis", 31.34, 34.3],
  ["رفح", "Rafah", 31.29, 34.25],
];

// Common place-name parts; combinations are synthetic, not real villages.
const PREFIXES = [
  ["Beit", "بيت", "Bayt"], ["Kafr", "كفر", "Kufr"], ["Deir", "دير", "Dayr"],
  ["Ein", "عين", "Ayn"], ["Khirbet", "خربة", "Khirbat"], ["Tell", "تل", "Tal"],
  ["Umm", "أم", "Um"], ["Jabal", "جبل", "Jebel"], ["Wadi", "وادي", "Wady"],
  ["Ras", "رأس", "Ra's"], ["Bir", "بئر", "Beer"], ["Burj", "برج", "Borj"],
  ["", "", ""],
];

const ROOTS = [
  ["Ummar", "أمر"], ["Sahur", "ساحور"], ["Jala", "جالا"], ["Qaddum", "قدوم"],
  ["Rumman", "رمان"], ["Zeit", "زيت"], ["Nabala", "نبالا"], ["Hanina", "حنينا"],
  ["Fajjar", "فجار"], ["Sira", "سيرا"], ["Aqab", "عقاب"], ["Tamra", "تمرة"],
  ["Dura", "دورا"], ["Salem", "سالم"], ["Rafat", "رافات"], ["Lubban", "لبن"],
  ["Qusra", "قصرة"], ["Burqa", "برقة"], ["Silwad", "سلواد"], ["Yatta", "يطا"],
  ["Taybeh", "طيبة"], ["Kobar", "كوبر"], ["Nilin", "نعلين"], ["Bidya", "بديا"],
  ["Asira", "عصيرة"], ["Jaba", "جبع"], ["Atara", "عطارة"], ["Mazra'a", "مزرعة"],
  ["Sinjil", "سنجل"], ["Yabrud", "يبرود"],
];

const SUFFIXES = [["", ""], [" al-Fauqa", " الفوقا"], [" al-Tahta", " التحتا"], [" al-Sharqiya", " الشرقية"]];

const CROPS = ["Olives", "Grapes", "Figs", "Almonds", "Wheat", "Barley", "Citrus", "Vegetables", "Za'atar"];
const ECONOMY = [
  ["Olive oil press", "Industry"], ["Stone quarry", "Industry"], ["Embroidery workshop", "Crafts"],
  ["Pottery workshop", "Crafts"], ["Local market", "Trade"], ["Guest house", "Tourism"],
];

const SOURCES = [
  { title: "Population, Housing and Establishments Census 1997", publisher: "Palestinian Central Bureau of Statistics", publicationYear: 1999 },
  { title: "Population, Housing and Establishments Census 2007", publisher: "Palestinian Central Bureau of Statistics", publicationYear: 2008 },
  { title: "Population, Housing and Establishments Census 2017", publisher: "Palestinian Central Bureau of Statistics", publicationYear: 2018 },
  { title: "Village profiles", publisher: "Applied Research Institute - Jerusalem", publicationYear: 2013 },
];

// ---------- Generators ----------

const buildVillage = (governorates) => {
  const [prefixEn, prefixAr, prefixAlt] = pick(PREFIXES);
  const [rootEn, rootAr] = pick(ROOTS);
  const [suffixEn, suffixAr] = random() < 0.15 ? pick(SUFFIXES) : SUFFIXES[0];
  const governorate = pick(governorates);
  const roll = random();

  return {
    village: {
      englishName: `${prefixEn} ${rootEn}${suffixEn}`.trim(),
      arabicName: `${prefixAr} ${rootAr}${suffixAr}`.trim(),
      governorateId: governorate.id,
      latitude: Number((governorate.latitude + jitter(0.15)).toFixed(6)),
      longitude: Number((governorate.longitude + jitter(0.12)).toFixed(6)),
      elevation: between(-250, 1000),
      landArea: between(500, 40000),
      locationDescription: `Synthetic village in ${governorate.englishName} governorate`,
      status: roll < 0.9 ? "APPROVED" : roll < 0.95 ? "PENDING" : "REJECTED",
    },
    // Alternative spellings exercise the name search across both tables.
    alternativeNames: prefixAlt
      ? [{ name: `${prefixAlt} ${rootEn}`, language: "en", nameType: "TRANSLITERATION" }]
      : [],
  };
};

const inBatches = async (rows, insert) => {
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    await insert(rows.slice(start, start + BATCH_SIZE));
  }
};

// ---------- Steps ----------

const reset = () =>
  prisma.$executeRawUnsafe(`
    TRUNCATE "AuditLog", "PublicFacility", "EconomicActivity", "AgriculturalProduct",
             "HeritageItem", "Landmark", "HistoricalEvent", "PopulationRecord",
             "AlternativeVillageName", "Village", "Source", "User", "Governorate"
    RESTART IDENTITY CASCADE
  `);

const seedUsers = async () => {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  await prisma.user.createMany({
    data: [
      { name: "Local Admin", email: "admin@qaryati.local", role: "ADMIN", passwordHash },
      { name: "Local Editor", email: "editor@qaryati.local", role: "EDITOR", passwordHash },
      { name: "Local Viewer", email: "viewer@qaryati.local", role: "VIEWER", passwordHash },
    ],
  });
};

const seedGovernorates = async () => {
  await prisma.governorate.createMany({
    data: GOVERNORATES.map(([arabicName, englishName]) => ({ arabicName, englishName })),
  });

  const rows = await prisma.governorate.findMany({ orderBy: { id: "asc" } });

  return rows.map((row, index) => ({
    ...row,
    latitude: GOVERNORATES[index][2],
    longitude: GOVERNORATES[index][3],
  }));
};

const seedVillages = async (governorates, sources) => {
  const generated = Array.from({ length: VILLAGE_COUNT }, () => buildVillage(governorates));
  const villages = [];

  await inBatches(generated, async (batch) => {
    villages.push(
      ...(await prisma.village.createManyAndReturn({
        data: batch.map((entry) => entry.village),
        select: { id: true, status: true },
      }))
    );
  });

  const alternativeNames = [];
  const populationRecords = [];
  const products = [];
  const activities = [];

  villages.forEach(({ id, status }, index) => {
    for (const name of generated[index].alternativeNames) {
      alternativeNames.push({ ...name, villageId: id });
    }

    if (status !== "APPROVED") return;

    // Census history: 1997 → 2007 → 2017 with plausible growth.
    let population = between(300, 12000);
    for (const [offset, year] of [1997, 2007, 2017].entries()) {
      populationRecords.push({ villageId: id, year, population, sourceId: sources[offset].id });
      population = Math.round(population * (1.1 + random() * 0.3));
    }

    for (const crop of new Set([pick(CROPS), pick(CROPS)])) {
      products.push({ villageId: id, name: crop });
    }

    if (random() < 0.5) {
      const [name, category] = pick(ECONOMY);
      activities.push({ villageId: id, name, category });
    }
  });

  await inBatches(alternativeNames, (data) => prisma.alternativeVillageName.createMany({ data }));
  await inBatches(populationRecords, (data) => prisma.populationRecord.createMany({ data }));
  await inBatches(products, (data) => prisma.agriculturalProduct.createMany({ data }));
  await inBatches(activities, (data) => prisma.economicActivity.createMany({ data }));

  return {
    villages: villages.length,
    alternativeNames: alternativeNames.length,
    populationRecords: populationRecords.length,
    agriculturalProducts: products.length,
    economicActivities: activities.length,
  };
};

// ---------- Main ----------

const main = async () => {
  if (RESET) {
    await reset();
  } else if ((await prisma.village.count()) > 0) {
    console.error("Database already has villages. Re-run with --reset to wipe and reseed it.");
    process.exitCode = 1;
    return;
  }

  const startedAt = Date.now();

  await seedUsers();
  const governorates = await seedGovernorates();
  await prisma.source.createMany({ data: SOURCES });
  const sources = await prisma.source.findMany({ orderBy: { id: "asc" } });
  const counts = await seedVillages(governorates, sources);

  console.table({ governorates: governorates.length, sources: sources.length, users: 3, ...counts });
  console.log(`Seeded in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
  console.log("Users: admin@ / editor@ / viewer@qaryati.local (password from SEED_PASSWORD).");
};

try {
  await main();
} finally {
  await prisma.$disconnect();
}
