import { Db, MongoClient, ServerApiVersion } from 'mongodb';
import {
  INITIAL_ADMISSION_UNITS,
  INITIAL_AI_DOCS,
  INITIAL_CATEGORIES,
  INITIAL_COURSES,
  INITIAL_EVENTS,
  INITIAL_EXAMS,
  INITIAL_MATERIALS,
  INITIAL_MATERIAL_SECRETS,
  INITIAL_NOTICES,
  INITIAL_SITE_SETTINGS,
  INITIAL_UNIVERSITIES,
  INITIAL_VIDEOS,
} from '../src/lib/seedData';

interface GlobalMongoCache {
  clientPromise: Promise<MongoClient> | null;
  indexed: boolean;
}

const g = globalThis as unknown as { __educareMongo?: GlobalMongoCache };
if (!g.__educareMongo) {
  g.__educareMongo = { clientPromise: null, indexed: false };
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

function resolveDbName(uri: string): string {
  const envDb = process.env.MONGODB_DB_NAME?.trim();
  if (envDb) return envDb;
  try {
    const parsed = new URL(uri);
    const pathName = parsed.pathname.replace(/^\//, '').trim();
    if (pathName) return pathName;
  } catch {
    // Fallback below
  }
  return 'mamuns_educare';
}

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in server environment variables.');
  }

  const cache = g.__educareMongo!;
  if (!cache.clientPromise) {
    const client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    cache.clientPromise = client.connect().catch((err) => {
      cache.clientPromise = null;
      throw err;
    });
  }

  const connectedClient = await cache.clientPromise;
  const db = connectedClient.db(resolveDbName(uri));

  if (!cache.indexed) {
    cache.indexed = true;
    await ensureIndexes(db).catch((err) => {
      console.warn('MongoDB index setup warning:', err instanceof Error ? err.message : err);
    });
  }

  return db;
}

async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection('users').createIndex({ uid: 1 }, { unique: true }),
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('admins').createIndex({ email: 1 }, { unique: true }),
    db.collection('courses').createIndex({ id: 1 }, { unique: true }),
    db.collection('course_categories').createIndex({ id: 1 }, { unique: true }),
    db.collection('universities').createIndex({ id: 1 }, { unique: true }),
    db.collection('admission_units').createIndex({ id: 1 }, { unique: true }),
    db.collection('admission_events').createIndex({ id: 1 }, { unique: true }),
    db.collection('examinations').createIndex({ id: 1 }, { unique: true }),
    db.collection('study_materials').createIndex({ id: 1 }, { unique: true }),
    db.collection('material_secrets').createIndex({ id: 1 }, { unique: true }),
    db.collection('notices').createIndex({ id: 1 }, { unique: true }),
    db.collection('youtube_videos').createIndex({ id: 1 }, { unique: true }),
    db.collection('ai_knowledge_docs').createIndex({ id: 1 }, { unique: true }),
    db.collection('site_settings').createIndex({ id: 1 }, { unique: true }),
    db.collection('enrolments').createIndex({ id: 1 }, { unique: true }),
    db.collection('enrolments').createIndex({ userId: 1, courseId: 1 }),
    db.collection('payments').createIndex({ id: 1 }, { unique: true }),
    db.collection('payments').createIndex({ userId: 1, createdAt: -1 }),
    db.collection('notifications').createIndex({ id: 1 }, { unique: true }),
    db.collection('notifications').createIndex({ userId: 1, createdAt: -1 }),
    db.collection('contact_messages').createIndex({ id: 1 }, { unique: true }),
    db.collection('ai_sessions').createIndex({ id: 1 }, { unique: true }),
    db.collection('ai_sessions').createIndex({ userId: 1, updatedAt: -1 }),
  ]);
}

export function stripMongoId<T extends Record<string, unknown>>(doc: T | null): Omit<T, '_id'> | null {
  if (!doc) return null;
  const copy = { ...doc };
  delete (copy as { _id?: unknown })._id;
  return copy;
}

export function stripMongoIds<T extends Record<string, unknown>>(docs: T[]): Array<Omit<T, '_id'>> {
  return docs.map((d) => {
    const copy = { ...d };
    delete (copy as { _id?: unknown })._id;
    return copy;
  });
}

export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(value.trim());
}

export function sanitizeString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export async function seedDatabaseCatalog(db: Db, forceUpsert = false): Promise<{ seeded: boolean }> {
  if (!forceUpsert) {
    const existingCount = await db.collection('courses').countDocuments();
    if (existingCount > 0) {
      return { seeded: false };
    }
  }

  const nowIso = new Date().toISOString();

  await db.collection('site_settings').updateOne(
    { id: 'default' },
    { $set: { ...INITIAL_SITE_SETTINGS, updatedAt: nowIso } },
    { upsert: true }
  );

  for (const cat of INITIAL_CATEGORIES) {
    await db.collection('course_categories').updateOne({ id: cat.id }, { $set: cat }, { upsert: true });
  }

  const existingCourses = await db.collection('courses').find({}, { projection: { id: 1, createdAt: 1 } }).toArray();
  const createdMap = new Map(existingCourses.map((c) => [String(c.id), c.createdAt]));
  for (const course of INITIAL_COURSES) {
    await db.collection('courses').updateOne(
      { id: course.id },
      {
        $set: {
          ...course,
          createdAt: createdMap.get(course.id) || nowIso,
          updatedAt: nowIso,
        },
      },
      { upsert: true }
    );
  }

  for (const uni of INITIAL_UNIVERSITIES) {
    await db.collection('universities').updateOne({ id: uni.id }, { $set: uni }, { upsert: true });
  }

  for (const unit of INITIAL_ADMISSION_UNITS) {
    await db.collection('admission_units').updateOne({ id: unit.id }, { $set: unit }, { upsert: true });
  }

  for (const evt of INITIAL_EVENTS) {
    await db.collection('admission_events').updateOne({ id: evt.id }, { $set: evt }, { upsert: true });
  }

  for (const exam of INITIAL_EXAMS) {
    await db.collection('examinations').updateOne({ id: exam.id }, { $set: exam }, { upsert: true });
  }

  const existingMats = await db.collection('study_materials').find({}, { projection: { id: 1, createdAt: 1 } }).toArray();
  const matCreatedMap = new Map(existingMats.map((m) => [String(m.id), m.createdAt]));
  for (const mat of INITIAL_MATERIALS) {
    await db.collection('study_materials').updateOne(
      { id: mat.id },
      {
        $set: {
          ...mat,
          createdAt: matCreatedMap.get(mat.id) || nowIso,
        },
      },
      { upsert: true }
    );
  }

  for (const sec of INITIAL_MATERIAL_SECRETS) {
    await db.collection('material_secrets').updateOne({ id: sec.id }, { $set: sec }, { upsert: true });
  }

  for (const notice of INITIAL_NOTICES) {
    await db.collection('notices').updateOne(
      { id: notice.id },
      { $set: { ...notice, publishedAt: nowIso } },
      { upsert: true }
    );
  }

  // Remove legacy starter records if upgrading/resetting
  await Promise.all([
    db.collection('courses').deleteMany({ id: { $in: ['course_science_gst_sust', 'course_combined_du_gst'] } }),
    db.collection('course_categories').deleteMany({ id: { $in: ['cat_humanities', 'cat_combined'] } }),
    db.collection('youtube_videos').deleteMany({ id: 'vid_channel_intro' }),
  ]);

  for (const vid of INITIAL_VIDEOS) {
    await db.collection('youtube_videos').updateOne({ id: vid.id }, { $set: vid }, { upsert: true });
  }

  for (const aiDoc of INITIAL_AI_DOCS) {
    await db.collection('ai_knowledge_docs').updateOne(
      { id: aiDoc.id },
      { $set: { ...aiDoc, updatedAt: nowIso } },
      { upsert: true }
    );
  }

  return { seeded: true };
}
