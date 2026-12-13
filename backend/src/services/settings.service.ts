import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

/**
 * Office profile shown in the apps and printed on reports and certificates.
 * Stored as a single JSON setting so the MLA office can edit it from the
 * dashboard without a deployment.
 */
export const officeSettingsSchema = z.object({
  mlaName: z.string().trim().min(2).max(120),
  officeName: z.string().trim().min(2).max(120),
  constituencyName: z.string().trim().min(2).max(120),
  district: z.string().trim().max(80).default(''),
  officeAddress: z.string().trim().max(300).default(''),
  helpline: z.string().trim().max(30).default(''),
  email: z.string().trim().max(120).default(''),
  officeHours: z.string().trim().max(120).default(''),
  whatsapp: z.string().trim().max(30).default(''),
  website: z.string().trim().max(200).default(''),
  autoCloseResolvedDays: z.coerce.number().int().min(1).max(60).default(7),
});

export type OfficeSettings = z.infer<typeof officeSettingsSchema>;

export const DEFAULT_OFFICE_SETTINGS: OfficeSettings = {
  mlaName: 'Hon. MLA, Sahyadri Nagar',
  officeName: 'Office of the MLA',
  constituencyName: 'Sahyadri Nagar Assembly Constituency',
  district: 'Pune',
  officeAddress: 'Jan Sampark Karyalay, Station Road, Sahyadri Nagar 411 045',
  helpline: '1800 233 0101',
  email: 'office@jansampark.in',
  officeHours: 'Mon–Sat, 10:00–18:00',
  whatsapp: '',
  website: '',
  autoCloseResolvedDays: 7,
};

const KEY = 'office';

export async function getOfficeSettings(): Promise<OfficeSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  const parsed = officeSettingsSchema.safeParse({ ...DEFAULT_OFFICE_SETTINGS, ...((row?.value as object) ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_OFFICE_SETTINGS;
}

export async function saveOfficeSettings(value: OfficeSettings, updatedById: string) {
  await prisma.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value, updatedById },
    update: { value, updatedById },
  });
}
