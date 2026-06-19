import { dbQuery } from "@/lib/db";

export function isMissingTableError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /relation .* does not exist|table .* does not exist|42P01/i.test(msg);
}

export async function getSetting<T>(key: string, fallback: T): Promise<{ value: T; missingTable: boolean }> {
  try {
    const row = (await dbQuery((p) => p.appSetting.findUnique({ where: { key } }))) as
      | { value: unknown }
      | null;
    if (!row) return { value: fallback, missingTable: false };
    return { value: row.value as T, missingTable: false };
  } catch (e) {
    if (isMissingTableError(e)) {
      return { value: fallback, missingTable: true };
    }
    throw e;
  }
}

export async function setSetting<T>(key: string, value: T): Promise<{ ok: boolean; missingTable: boolean }> {
  try {
    await dbQuery((p) =>
      p.appSetting.upsert({
        where: { key },
        create: { key, value: value as object },
        update: { value: value as object },
      }),
    );
    return { ok: true, missingTable: false };
  } catch (e) {
    if (isMissingTableError(e)) {
      return { ok: false, missingTable: true };
    }
    throw e;
  }
}
