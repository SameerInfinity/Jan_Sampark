import type { Lang } from './i18n.js';
import type { ApplicationStatus, ComplaintStatus } from '../generated/prisma/enums.js';

/**
 * Server-side message catalogue for notifications. Each user receives
 * notifications in the language they selected in the app.
 */

export const complaintStatusLabel: Record<ComplaintStatus, Record<Lang, string>> = {
  SUBMITTED: { en: 'Submitted', hi: 'दर्ज', mr: 'नोंदवली' },
  UNDER_REVIEW: { en: 'Under review', hi: 'समीक्षाधीन', mr: 'पडताळणी सुरू' },
  ASSIGNED: { en: 'Assigned', hi: 'सौंपी गई', mr: 'सोपवली' },
  IN_PROGRESS: { en: 'In progress', hi: 'कार्य प्रगति पर', mr: 'काम सुरू' },
  RESOLVED: { en: 'Resolved', hi: 'निराकरण हुआ', mr: 'निकाली निघाली' },
  CLOSED: { en: 'Closed', hi: 'बंद', mr: 'बंद' },
};

export const applicationStatusLabel: Record<ApplicationStatus, Record<Lang, string>> = {
  APPLIED: { en: 'Applied', hi: 'आवेदन किया', mr: 'अर्ज केला' },
  UNDER_REVIEW: { en: 'Under review', hi: 'समीक्षाधीन', mr: 'छाननी सुरू' },
  SHORTLISTED: { en: 'Shortlisted', hi: 'शॉर्टलिस्ट', mr: 'निवड यादीत' },
  SELECTED: { en: 'Selected', hi: 'चयनित', mr: 'निवड झाली' },
  REJECTED: { en: 'Not selected', hi: 'चयन नहीं हुआ', mr: 'निवड झाली नाही' },
  COMPLETED: { en: 'Completed', hi: 'पूर्ण', mr: 'पूर्ण' },
  WITHDRAWN: { en: 'Withdrawn', hi: 'वापस लिया', mr: 'मागे घेतला' },
};

type Params = Record<string, string>;
type Template = Record<Lang, { title: string; body: string }>;

export const templates = {
  complaintCreated: {
    en: { title: 'Complaint registered', body: 'Your complaint has been registered with docket number {id}. You can track it in the app.' },
    hi: { title: 'शिकायत दर्ज हुई', body: 'आपकी शिकायत डॉकेट क्रमांक {id} के साथ दर्ज की गई है। आप ऐप में इसकी स्थिति देख सकते हैं।' },
    mr: { title: 'तक्रार नोंदवली', body: 'आपली तक्रार डॉकेट क्रमांक {id} सह नोंदवली गेली आहे. ॲपमध्ये तिची स्थिती पाहता येईल.' },
  },
  complaintStatus: {
    en: { title: 'Complaint {id}: {status}', body: 'Your complaint “{title}” is now {status}.' },
    hi: { title: 'शिकायत {id}: {status}', body: 'आपकी शिकायत “{title}” की स्थिति अब: {status}।' },
    mr: { title: 'तक्रार {id}: {status}', body: 'आपल्या “{title}” तक्रारीची स्थिती आता: {status}.' },
  },
  applicationStatus: {
    en: { title: 'Internship application {ref}', body: 'Your application for “{title}” is now: {status}.' },
    hi: { title: 'इंटर्नशिप आवेदन {ref}', body: '“{title}” के लिए आपके आवेदन की स्थिति अब: {status}।' },
    mr: { title: 'इंटर्नशिप अर्ज {ref}', body: '“{title}” साठीच्या आपल्या अर्जाची स्थिती आता: {status}.' },
  },
  placementOffered: {
    en: { title: 'Placement offer', body: 'You have been offered a placement for “{title}” starting {date}. Open the app to confirm.' },
    hi: { title: 'प्लेसमेंट प्रस्ताव', body: '“{title}” के लिए {date} से प्लेसमेंट का प्रस्ताव मिला है। पुष्टि करने के लिए ऐप खोलें।' },
    mr: { title: 'प्लेसमेंट प्रस्ताव', body: '“{title}” साठी {date} पासून प्लेसमेंटचा प्रस्ताव आला आहे. निश्चित करण्यासाठी ॲप उघडा.' },
  },
  certificateRevoked: {
    en: { title: 'Certificate withdrawn', body: 'Certificate {no} has been withdrawn by the MLA office. Reason: {reason}' },
    hi: { title: 'प्रमाणपत्र वापस लिया गया', body: 'विधायक कार्यालय ने प्रमाणपत्र {no} वापस ले लिया है। कारण: {reason}' },
    mr: { title: 'प्रमाणपत्र मागे घेतले', body: 'आमदार कार्यालयाने प्रमाणपत्र {no} मागे घेतले आहे. कारण: {reason}' },
  },
  certificateIssued: {
    en: { title: 'Certificate issued', body: 'Your completion certificate {no} for “{title}” is ready to download.' },
    hi: { title: 'प्रमाणपत्र जारी', body: '“{title}” के लिए आपका प्रमाणपत्र {no} डाउनलोड के लिए तैयार है।' },
    mr: { title: 'प्रमाणपत्र जारी', body: '“{title}” साठीचे आपले प्रमाणपत्र {no} डाउनलोडसाठी तयार आहे.' },
  },
  appointmentConfirmed: {
    en: { title: 'Appointment confirmed', body: 'Your appointment {ref} is confirmed for {when} at {location}.' },
    hi: { title: 'भेंट की पुष्टि', body: 'आपकी भेंट {ref} की पुष्टि {when} को {location} में हुई है।' },
    mr: { title: 'भेटीची निश्चिती', body: 'आपली भेट {ref} {when} रोजी {location} येथे निश्चित झाली आहे.' },
  },
  appointmentRescheduled: {
    en: { title: 'Appointment rescheduled', body: 'Your appointment {ref} has been moved to {when} at {location}.' },
    hi: { title: 'भेंट का समय बदला', body: 'आपकी भेंट {ref} अब {when} को {location} में होगी।' },
    mr: { title: 'भेटीची वेळ बदलली', body: 'आपली भेट {ref} आता {when} रोजी {location} येथे होईल.' },
  },
  appointmentRejected: {
    en: { title: 'Appointment request declined', body: 'Your appointment request {ref} could not be accommodated.' },
    hi: { title: 'भेंट अनुरोध अस्वीकार', body: 'आपका भेंट अनुरोध {ref} स्वीकार नहीं किया जा सका।' },
    mr: { title: 'भेटीची विनंती नाकारली', body: 'आपली भेटीची विनंती {ref} स्वीकारता आली नाही.' },
  },
  eventCancelled: {
    en: { title: 'Event cancelled', body: '“{title}” scheduled for {when} has been cancelled.' },
    hi: { title: 'कार्यक्रम रद्द', body: '{when} को होने वाला “{title}” रद्द कर दिया गया है।' },
    mr: { title: 'कार्यक्रम रद्द', body: '{when} रोजी होणारा “{title}” रद्द करण्यात आला आहे.' },
  },
} satisfies Record<string, Template>;

export type MessageKey = keyof typeof templates;

const fill = (text: string, params: Params) => text.replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? '');

/** "the Public Works Department", "the Water Supply & Sanitation department" — never "Department department". */
export const departmentPhrase = (name: string) => (/\bdepartment\b/i.test(name) ? `the ${name}` : `the ${name} department`);

export function message(key: MessageKey, lang: Lang, params: Params = {}) {
  const t = templates[key][lang] ?? templates[key].en;
  return { title: fill(t.title, params), body: fill(t.body, params) };
}

const LOCALE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

/** Today's date in India Standard Time as YYYY-MM-DD, for file names. */
export const istDateStamp = (d = new Date()) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export function formatDateTime(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatDate(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(date);
}
