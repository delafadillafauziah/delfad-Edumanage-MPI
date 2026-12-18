import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {doc, getDocFromServer, getFirestore} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const firebaseMeta = {
  projectId: firebaseConfig.projectId,
  databaseId: firebaseConfig.firestoreDatabaseId,
  authDomain: firebaseConfig.authDomain,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatReadableFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  let msg = raw;
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error) msg = parsed.error;
  } catch {
    // keep raw message
  }

  if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
    return 'Akses ditolak oleh aturan keamanan Firestore (Missing or insufficient permissions). Pastikan akun Anda memiliki hak akses peran yang sesuai.';
  }
  if (msg.includes('not-found') || msg.includes('NOT_FOUND')) {
    return 'Database Cloud Firestore tidak ditemukan. Periksa projectId dan firestoreDatabaseId pada firebase-applet-config.json.';
  }
  if (
    msg.includes('the client is offline') ||
    msg.includes('Failed to fetch') ||
    msg.includes('unavailable') ||
    msg.includes('UNAVAILABLE')
  ) {
    return 'Koneksi ke server Cloud Firestore terputus atau offline. Data tidak disimpan.';
  }
  if (
    msg.includes('Quota exceeded') ||
    msg.includes('insufficient quota') ||
    msg.includes('resource-exhausted') ||
    msg.includes('RESOURCE_EXHAUSTED')
  ) {
    return `Kuota harian Cloud Firestore terlampaui (reset setiap tengah malam waktu Pasifik). Periksa kuota atau peningkatan paket di: https://console.firebase.google.com/project/${firebaseMeta.projectId}/firestore/databases/${firebaseMeta.databaseId}/data?openUpgradeDialog=true`;
  }
  return `Gagal menyimpan ke Cloud Firestore: ${msg}`;
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  message: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      connected: true,
      message: 'Terhubung ke Cloud Firestore Enterprise',
    };
  } catch (error) {
    const code = ((error as {code?: string})?.code ?? '').toLowerCase();
    const rawMessage = error instanceof Error ? error.message : String(error);
    const normalized = `${code} ${rawMessage}`.toLowerCase();

    if (
      code === 'permission-denied' ||
      normalized.includes('missing or insufficient permissions') ||
      normalized.includes('permission_denied')
    ) {
      // Server merespons dan aturan keamanan aktif menandakan koneksi database hidup.
      return {
        connected: true,
        message: 'Terhubung ke Cloud Firestore Enterprise',
      };
    }

    if (code === 'not-found' || normalized.includes('not-found') || normalized.includes('does not exist')) {
      return {
        connected: false,
        message:
          'Database Cloud Firestore tidak ditemukan. Periksa projectId dan firestoreDatabaseId di firebase-applet-config.json.',
      };
    }

    if (
      code === 'unavailable' ||
      normalized.includes('the client is offline') ||
      normalized.includes('failed to fetch') ||
      normalized.includes('network')
    ) {
      return {
        connected: false,
        message:
          'Koneksi ke Cloud Firestore offline atau jaringan terputus. Periksa koneksi internet dan konfigurasi Firebase.',
      };
    }

    return {
      connected: false,
      message: `Koneksi Cloud Firestore bermasalah (${rawMessage}). Periksa projectId, apiKey, dan firestoreDatabaseId.`,
    };
  }
}
