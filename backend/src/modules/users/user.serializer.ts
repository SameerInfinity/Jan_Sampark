import { prisma } from '../../lib/prisma.js';
import { ALL_PERMISSIONS } from '../../lib/permissions.js';
import { notFound } from '../../lib/errors.js';
import { localizedName, type Lang } from '../../lib/i18n.js';

export const userInclude = {
  department: { select: { id: true, name: true } },
  citizenProfile: {
    include: {
      locality: {
        select: {
          id: true,
          type: true,
          name: true,
          nameHi: true,
          nameMr: true,
          constituency: { select: { id: true, name: true, nameHi: true, nameMr: true } },
        },
      },
    },
  },
  studentProfile: { include: { resumeFile: { select: { id: true, originalName: true, sizeBytes: true, createdAt: true } } } },
} as const;

type UserWithProfiles = NonNullable<Awaited<ReturnType<typeof loadUserWithProfiles>>>;

async function loadUserWithProfiles(id: string) {
  return prisma.user.findUnique({ where: { id }, include: userInclude });
}

export function serializeUser(user: UserWithProfiles, lang: Lang = 'en') {
  const cp = user.citizenProfile;
  const sp = user.studentProfile;
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    email: user.email,
    language: user.language,
    designation: user.designation,
    department: user.department,
    permissions: user.role === 'ADMIN' ? ALL_PERMISSIONS : user.role === 'STAFF' ? user.permissions : [],
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    citizenProfile: cp
      ? {
          address: cp.address,
          pincode: cp.pincode,
          gender: cp.gender,
          dateOfBirth: cp.dateOfBirth,
          alternatePhone: cp.alternatePhone,
          locality: {
            id: cp.locality.id,
            type: cp.locality.type,
            name: localizedName(cp.locality, lang),
            constituency: { id: cp.locality.constituency.id, name: localizedName(cp.locality.constituency, lang) },
          },
        }
      : null,
    studentProfile: sp
      ? {
          email: sp.email,
          institution: sp.institution,
          course: sp.course,
          qualification: sp.qualification,
          yearOfStudy: sp.yearOfStudy,
          graduationYear: sp.graduationYear,
          technicalSkills: sp.technicalSkills,
          softSkills: sp.softSkills,
          interests: sp.interests,
          bio: sp.bio,
          linkedinUrl: sp.linkedinUrl,
          portfolioUrl: sp.portfolioUrl,
          resume: sp.resumeFile,
        }
      : null,
  };
}

export async function getSerializedUser(id: string, lang: Lang = 'en') {
  const user = await loadUserWithProfiles(id);
  if (!user) throw notFound('User');
  return serializeUser(user, lang);
}
