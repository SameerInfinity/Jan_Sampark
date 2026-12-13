/**
 * Demo content for Jan Sampark. The constituency, people and phone numbers are
 * fictional. Government scheme summaries are sample content for demonstration:
 * the MLA office must verify every scheme before publishing it (that is what
 * the verification workflow in the dashboard is for).
 */

export const CONSTITUENCY = {
  code: 'AC-215',
  name: 'Sahyadri Nagar',
  nameMr: 'सह्याद्री नगर',
  nameHi: 'सह्याद्रि नगर',
  district: 'Pune',
};

export const VILLAGES = [
  { name: 'Pimpalgaon', nameMr: 'पिंपळगाव', nameHi: 'पिंपलगांव', code: 'V01' },
  { name: 'Wadgaon Budruk', nameMr: 'वडगाव बुद्रुक', nameHi: 'वडगांव बुद्रुक', code: 'V02' },
  { name: 'Shirwal', nameMr: 'शिरवळ', nameHi: 'शिरवल', code: 'V03' },
  { name: 'Nandgaon', nameMr: 'नांदगाव', nameHi: 'नांदगांव', code: 'V04' },
  { name: 'Kondhanpur', nameMr: 'कोंढणपूर', nameHi: 'कोंढणपुर', code: 'V05' },
  { name: 'Ambegaon', nameMr: 'आंबेगाव', nameHi: 'आंबेगांव', code: 'V06' },
  { name: 'Sangvi Khurd', nameMr: 'सांगवी खुर्द', nameHi: 'सांगवी खुर्द', code: 'V07' },
  { name: 'Uruli', nameMr: 'उरुळी', nameHi: 'उरुली', code: 'V08' },
];

export const WARDS = [
  { name: 'Ward 1 · Shivaji Chowk', nameMr: 'प्रभाग १ · शिवाजी चौक', nameHi: 'वार्ड 1 · शिवाजी चौक', code: 'W01' },
  { name: 'Ward 2 · Station Road', nameMr: 'प्रभाग २ · स्टेशन रोड', nameHi: 'वार्ड 2 · स्टेशन रोड', code: 'W02' },
  { name: 'Ward 3 · Gandhi Nagar', nameMr: 'प्रभाग ३ · गांधी नगर', nameHi: 'वार्ड 3 · गांधी नगर', code: 'W03' },
  { name: 'Ward 4 · Ambedkar Colony', nameMr: 'प्रभाग ४ · आंबेडकर कॉलनी', nameHi: 'वार्ड 4 · आंबेडकर कॉलोनी', code: 'W04' },
  { name: 'Ward 5 · Market Yard', nameMr: 'प्रभाग ५ · मार्केट यार्ड', nameHi: 'वार्ड 5 · मार्केट यार्ड', code: 'W05' },
  { name: 'Ward 6 · Sai Nagar', nameMr: 'प्रभाग ६ · साई नगर', nameHi: 'वार्ड 6 · साई नगर', code: 'W06' },
];

export const DEPARTMENTS = [
  { key: 'pwd', name: 'Public Works Department', nameMr: 'सार्वजनिक बांधकाम विभाग', nameHi: 'लोक निर्माण विभाग', contactName: 'Executive Engineer, PWD', contactPhone: '020 2612 0101' },
  { key: 'water', name: 'Water Supply & Sanitation', nameMr: 'पाणीपुरवठा व स्वच्छता विभाग', nameHi: 'जलापूर्ति एवं स्वच्छता विभाग', contactName: 'Deputy Engineer, Water Supply', contactPhone: '020 2612 0102' },
  { key: 'power', name: 'Electricity Distribution (MSEDCL)', nameMr: 'वीज वितरण (महावितरण)', nameHi: 'विद्युत वितरण (महावितरण)', contactName: 'Assistant Engineer, MSEDCL', contactPhone: '1912' },
  { key: 'municipal', name: 'Municipal Council', nameMr: 'नगर परिषद', nameHi: 'नगर परिषद', contactName: 'Chief Officer', contactPhone: '020 2612 0104' },
  { key: 'revenue', name: 'Revenue Department (Tehsil)', nameMr: 'महसूल विभाग (तहसील)', nameHi: 'राजस्व विभाग (तहसील)', contactName: 'Tehsildar', contactPhone: '020 2612 0105' },
  { key: 'health', name: 'Health Department', nameMr: 'आरोग्य विभाग', nameHi: 'स्वास्थ्य विभाग', contactName: 'Taluka Health Officer', contactPhone: '020 2612 0106' },
  { key: 'education', name: 'Education Department', nameMr: 'शिक्षण विभाग', nameHi: 'शिक्षा विभाग', contactName: 'Block Education Officer', contactPhone: '020 2612 0107' },
] as const;

export type DeptKey = (typeof DEPARTMENTS)[number]['key'];

export const CATEGORIES: {
  slug: string;
  name: string;
  nameMr: string;
  nameHi: string;
  icon: string;
  slaDays: number;
  dept: DeptKey | null;
  description: string;
}[] = [
  { slug: 'roads', name: 'Roads & potholes', nameMr: 'रस्ते व खड्डे', nameHi: 'सड़क व गड्ढे', icon: 'construction', slaDays: 15, dept: 'pwd', description: 'Damaged roads, potholes, speed breakers, unfinished road work' },
  { slug: 'water', name: 'Water supply', nameMr: 'पाणीपुरवठा', nameHi: 'जल आपूर्ति', icon: 'droplets', slaDays: 3, dept: 'water', description: 'No supply, low pressure, leakage, contaminated water' },
  { slug: 'electricity', name: 'Electricity & streetlights', nameMr: 'वीज व पथदिवे', nameHi: 'बिजली व स्ट्रीटलाइट', icon: 'zap', slaDays: 5, dept: 'power', description: 'Power cuts, streetlights, transformers, dangerous wiring' },
  { slug: 'sanitation', name: 'Garbage & cleanliness', nameMr: 'कचरा व स्वच्छता', nameHi: 'कचरा व स्वच्छता', icon: 'trash-2', slaDays: 3, dept: 'municipal', description: 'Garbage collection, public toilets, cleanliness' },
  { slug: 'drainage', name: 'Drainage & sewage', nameMr: 'गटार व सांडपाणी', nameHi: 'नाली व सीवेज', icon: 'waves', slaDays: 7, dept: 'municipal', description: 'Blocked or open drains, sewage overflow, waterlogging' },
  { slug: 'health', name: 'Health services', nameMr: 'आरोग्य सेवा', nameHi: 'स्वास्थ्य सेवाएँ', icon: 'stethoscope', slaDays: 7, dept: 'health', description: 'Primary health centres, medicines, ambulance' },
  { slug: 'education', name: 'Schools & education', nameMr: 'शाळा व शिक्षण', nameHi: 'स्कूल व शिक्षा', icon: 'graduation-cap', slaDays: 15, dept: 'education', description: 'School buildings, teachers, facilities' },
  { slug: 'documents', name: 'Certificates & documents', nameMr: 'दाखले व कागदपत्रे', nameHi: 'प्रमाणपत्र व दस्तावेज़', icon: 'file-text', slaDays: 10, dept: 'revenue', description: 'Income, caste and domicile certificates, ration cards' },
  { slug: 'land', name: 'Land & revenue records', nameMr: 'जमीन व महसूल नोंदी', nameHi: 'भूमि व राजस्व अभिलेख', icon: 'landmark', slaDays: 30, dept: 'revenue', description: '7/12 extracts, mutation entries, boundary disputes' },
  { slug: 'other', name: 'Other', nameMr: 'इतर', nameHi: 'अन्य', icon: 'circle-help', slaDays: 10, dept: null, description: 'Anything that does not fit the categories above' },
];

export const ROADS = ['Station Road', 'Pune–Satara Highway service road', 'Market Yard Road', 'Gram Panchayat Road', 'School Lane', 'Temple Road', 'Old Bazaar Road', 'MIDC Link Road', 'Canal Road', 'Bus Stand Road'];
export const LANDMARKS = ['the bus stand', 'Hanuman Mandir', 'the Gram Panchayat office', 'Zilla Parishad school', 'the weekly market', 'the primary health centre', 'Shivaji statue', 'the water tank', 'the post office', 'Sai Baba Mandir', 'the ration shop', 'the railway crossing'];
export const AREAS = ['Patil Wasti', 'Gaothan', 'Mali Ali', 'Kumbhar Wada', 'Shinde Nagar', 'Laxmi Colony', 'Ganesh Peth', 'Jai Bhavani Nagar', 'Dattawadi', 'Siddharth Nagar'];

/** Complaint templates by category: [title, description]. Placeholders: {road} {landmark} {area} {n} */
export const COMPLAINT_TEMPLATES: Record<string, [string, string][]> = {
  roads: [
    ['Deep potholes on {road} near {landmark}', 'The stretch of {road} near {landmark} has several deep potholes. Two-wheelers have skidded here twice this month and school buses slow down to a crawl. Request urgent patching before more accidents happen.'],
    ['Road damaged after heavy rain in {area}', 'The internal road in {area} was washed out in last week’s rain. The surface has broken into loose gravel and ambulances cannot reach the houses at the far end. Please repair the road.'],
    ['Speed breaker needed outside Zilla Parishad school', 'Vehicles drive very fast on {road} in front of the Zilla Parishad school. Children cross here every morning and evening. We request a speed breaker and a zebra crossing.'],
    ['Road work left unfinished on {road}', 'Digging for road widening on {road} started two months ago and has been left half done. The heaps of soil and open trench block one side of the road and are dangerous at night.'],
  ],
  water: [
    ['No water supply for {n} days in {area}', 'Households in {area} have not received tap water for the last {n} days. Families are buying tanker water at their own cost. Please restore the supply or send a tanker.'],
    ['Contaminated water from public tap near {landmark}', 'The water from the public tap near {landmark} is yellowish and smells bad since Monday. Several children in the lane have stomach problems. Please test the water and clean the pipeline.'],
    ['Pipeline leakage on {road}', 'The main water pipeline on {road} near {landmark} has been leaking for over a week. A lot of drinking water is being wasted and the road is getting damaged.'],
    ['Very low water pressure in {area}', 'Water comes for only 20 minutes and with very low pressure in {area}. Houses on the upper side get almost nothing. Please check the valve timing.'],
  ],
  electricity: [
    ['Streetlights not working on {road}', 'About eight streetlights on {road} between {landmark} and the bus stand have not been working for two weeks. Women and students feel unsafe walking here after dark.'],
    ['Frequent power cuts in {area}', 'We face power cuts of 3–4 hours every day in {area}, without any notice. Students preparing for exams and small shops are badly affected.'],
    ['Transformer sparking near {landmark}', 'The transformer near {landmark} sparks every evening and makes a loud noise. People are afraid it may catch fire. Please inspect it urgently.'],
    ['Loose electric wires hanging near {landmark}', 'Electric wires are hanging very low near {landmark} after the storm. Tall vehicles and children are at risk. Please fix this immediately.'],
  ],
  sanitation: [
    ['Garbage not collected for a week near {landmark}', 'The garbage vehicle has not come to our lane near {landmark} for seven days. Waste is piling up on the road and stray animals are spreading it around.'],
    ['Overflowing garbage bin at {landmark}', 'The community bin at {landmark} overflows every day. It is cleared only once a week. Please increase the frequency or place another bin.'],
    ['Public toilet near {landmark} not cleaned', 'The public toilet near {landmark} has not been cleaned for many days and there is no water connection. It is unusable, especially for women.'],
  ],
  drainage: [
    ['Blocked drainage overflowing on {road}', 'The drain on {road} is blocked and dirty water is overflowing onto the road near {landmark}. The smell is unbearable and mosquitoes have increased.'],
    ['Open gutter near the school is a hazard', 'The gutter next to the school on {road} has no cover. A child fell into it last week. Please cover it with slabs.'],
    ['Sewage mixing with rainwater in {area}', 'During rain the sewage line overflows and mixes with rainwater in {area}. Houses on the low side get waterlogged with dirty water.'],
  ],
  health: [
    ['Doctor not available at primary health centre', 'The medical officer at the primary health centre is available only two days a week. Patients from nearby villages return without treatment.'],
    ['Shortage of medicines at PHC', 'Basic medicines such as paracetamol and ORS have been out of stock at the primary health centre for two weeks. Patients are sent to private chemists.'],
    ['108 ambulance takes too long to reach {area}', 'When we called the ambulance for an elderly patient in {area}, it took more than an hour to arrive. Please station an ambulance closer to our area.'],
  ],
  education: [
    ['Zilla Parishad school building needs repair', 'The roof of two classrooms in the Zilla Parishad school leaks badly. During the monsoon, classes are held in the corridor. Please sanction repairs.'],
    ['Teacher post vacant at ZP school', 'The ZP school has had one teacher post vacant since June. Two classes are being taught together. Please appoint a teacher.'],
    ['No drinking water facility at school', 'The water purifier at the school has been broken for a month. Children bring water from home or drink from the tap outside.'],
  ],
  documents: [
    ['Income certificate pending for over a month', 'I applied for an income certificate at the Setu centre over a month ago for my daughter’s scholarship. The status still shows pending and the deadline is near.'],
    ['Caste certificate application delayed', 'My caste certificate application has been pending for two months. I need it for college admission. Please help expedite it.'],
    ['Ration card update not done', 'I applied to add my newborn son’s name to our ration card three months ago. It has not been updated yet.'],
  ],
  land: [
    ['Correction in 7/12 extract pending', 'There is a spelling mistake in my name in the 7/12 extract. I submitted the correction application at the Talathi office four months ago but it has not been corrected.'],
    ['Mutation entry delayed after inheritance', 'After my father passed away, we applied for a mutation entry in the land records. It is still pending after several visits to the office.'],
  ],
  other: [
    ['Stray dog menace near {landmark}', 'A pack of stray dogs near {landmark} has bitten two children this month. People are scared to walk there in the evening.'],
    ['Bus stop shelter damaged at {landmark}', 'The bus stop shelter at {landmark} lost its roof in the storm. Passengers including elderly people wait in the sun and rain.'],
  ],
};

export const RESOLUTION_NOTES: Record<string, string[]> = {
  roads: ['Potholes filled with hot-mix asphalt by PWD on site.', 'Road surface repaired over 120 m. Speed breaker with markings installed.', 'Contractor directed to complete the pending work; trench filled and road levelled.'],
  water: ['Valve fault repaired; regular supply restored from today.', 'Pipeline flushed and chlorinated. Water sample tested safe at the district lab.', 'Leak on the main line repaired by the water supply team.'],
  electricity: ['All streetlights on the stretch replaced with LED fittings.', 'Transformer serviced and faulty fuse replaced by MSEDCL.', 'Loose wires secured and new poles installed.'],
  sanitation: ['Garbage cleared and daily collection schedule fixed for the lane.', 'Additional community bin placed; collection increased to alternate days.', 'Toilet cleaned and water connection restored.'],
  drainage: ['Drain cleaned with a jetting machine; blockage removed.', 'RCC slabs placed over the open gutter.', 'Sewage line desilted and a new chamber built.'],
  health: ['Medical officer posted for all six days from next week.', 'Medicine stock replenished; buffer stock request sent to the district store.', 'Ambulance route optimised; nearest 108 unit now based at the PHC.'],
  education: ['Repair work sanctioned under school maintenance grant; roof repaired.', 'Teacher appointed by the Block Education Officer.', 'New water purifier installed at the school.'],
  documents: ['Certificate issued; citizen informed by the Setu centre.', 'File traced and signed by the Tehsildar; certificate ready for collection.', 'Ration card updated and new card dispatched.'],
  land: ['Correction approved and updated 7/12 extract issued.', 'Mutation entry certified by the Circle Officer.'],
  other: ['Municipal team carried out sterilisation drive in the area.', 'Bus stop shelter repaired with a new roof.'],
};

export const FIRST_NAMES_M = ['Sachin', 'Rahul', 'Ganesh', 'Prakash', 'Sandeep', 'Mahesh', 'Vijay', 'Santosh', 'Dattatray', 'Nitin', 'Ajay', 'Suresh', 'Rohit', 'Amol', 'Kiran', 'Tukaram', 'Balasaheb', 'Yogesh', 'Shivaji', 'Anil', 'Ravindra', 'Mangesh', 'Pandurang', 'Akash', 'Omkar'];
export const FIRST_NAMES_F = ['Sunita', 'Pooja', 'Manisha', 'Swati', 'Vaishali', 'Kavita', 'Rupali', 'Asha', 'Sangita', 'Shubhangi', 'Priyanka', 'Jyoti', 'Rekha', 'Snehal', 'Anjali', 'Lata', 'Savita', 'Komal', 'Pallavi', 'Archana'];
export const LAST_NAMES = ['Patil', 'Jadhav', 'Shinde', 'Pawar', 'More', 'Kale', 'Gaikwad', 'Bhosale', 'Kadam', 'Chavan', 'Deshmukh', 'Kulkarni', 'Joshi', 'Mane', 'Salunkhe', 'Waghmare', 'Thorat', 'Nikam', 'Sawant', 'Londhe', 'Gawade', 'Kamble', 'Shaikh', 'Pathan', 'Inamdar', 'Yadav'];

export const INSTITUTIONS = [
  'Sahyadri College of Engineering',
  'Shivneri Arts, Science & Commerce College',
  'Sant Dnyaneshwar Polytechnic',
  'Deccan Institute of Management Studies',
  'Savitribai Phule Women’s College',
  'Indrayani Institute of Computer Applications',
];

export const COURSES: [string, string][] = [
  ['B.E. Computer Engineering', 'B.E.'],
  ['B.Sc. Computer Science', 'B.Sc.'],
  ['BCA', 'BCA'],
  ['B.Com', 'B.Com'],
  ['BA Political Science', 'B.A.'],
  ['MBA', 'MBA'],
  ['Diploma in Civil Engineering', 'Diploma'],
  ['MA Economics', 'M.A.'],
  ['B.E. Civil Engineering', 'B.E.'],
];

export const SKILLS_TECH = ['Excel', 'Python', 'SQL', 'Power BI', 'React', 'Node.js', 'Flutter', 'Canva', 'Photoshop', 'Data analysis', 'AutoCAD', 'MS Word', 'Tally', 'Video editing', 'Survey tools'];
export const SKILLS_SOFT = ['Communication', 'Teamwork', 'Public speaking', 'Marathi typing', 'Report writing', 'Field work', 'Leadership', 'Time management'];
export const INTERESTS = ['Public policy', 'Governance', 'Rural development', 'Data & technology', 'Social media', 'Education', 'Environment', 'Urban planning', 'Healthcare'];

export const SCHEMES = [
  {
    title: 'PM-KISAN Samman Nidhi',
    category: 'Agriculture',
    level: 'CENTRAL' as const,
    department: 'Ministry of Agriculture & Farmers Welfare',
    summary: 'Income support of ₹6,000 a year, paid in three instalments directly into the bank accounts of eligible landholding farmer families.',
    description: 'Under PM-KISAN, eligible landholding farmer families receive ₹6,000 per year in three equal instalments of ₹2,000 through direct benefit transfer. Land records must be seeded, and e-KYC must be completed for instalments to be released. Certain categories such as income tax payers, institutional landholders and serving or retired government employees (with some exceptions) are excluded.',
    eligibility: ['Farmer family that owns cultivable land in its name', 'Land records updated with the revenue department', 'Aadhaar-linked bank account and completed e-KYC'],
    documentsRequired: ['Aadhaar card', '7/12 extract / land ownership record', 'Bank passbook', 'Mobile number linked to Aadhaar'],
    applicationProcess: 'Register on the PM-KISAN portal using “New Farmer Registration”, or visit the nearest Common Service Centre (CSC) or the Talathi / agriculture assistant. Complete e-KYC through OTP or biometric authentication.',
    officialUrl: 'https://pmkisan.gov.in',
    translations: {
      mr: { title: 'पीएम-किसान सन्मान निधी', summary: 'पात्र जमीनधारक शेतकरी कुटुंबांना दरवर्षी ₹६,००० ची मदत, तीन हप्त्यांमध्ये थेट बँक खात्यात.' },
      hi: { title: 'पीएम-किसान सम्मान निधि', summary: 'पात्र भूमिधारक किसान परिवारों को सालाना ₹6,000 की सहायता, तीन किस्तों में सीधे बैंक खाते में।' },
    },
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Ayushman Bharat – PM Jan Arogya Yojana',
    category: 'Health',
    level: 'CENTRAL' as const,
    department: 'National Health Authority',
    summary: 'Cashless hospital treatment for eligible families at empanelled public and private hospitals.',
    description: 'AB PM-JAY provides health cover for secondary and tertiary hospitalisation to eligible families at empanelled hospitals across India. Treatment is cashless and paperless at the point of service. In Maharashtra the scheme is implemented together with the Mahatma Jyotirao Phule Jan Arogya Yojana. Check the current cover amount and eligibility on the official portal.',
    eligibility: ['Family listed in the eligible database for the scheme', 'Senior citizens as notified by the government', 'Ayushman card generated through e-KYC'],
    documentsRequired: ['Aadhaar card', 'Ration card', 'Mobile number'],
    applicationProcess: 'Check eligibility on the official portal or at an empanelled hospital’s Arogya Mitra desk. Generate the Ayushman card at a CSC, empanelled hospital or through the Ayushman app.',
    officialUrl: 'https://pmjay.gov.in',
    translations: {
      mr: { title: 'आयुष्मान भारत – प्रधानमंत्री जन आरोग्य योजना', summary: 'पात्र कुटुंबांना अंगीकृत सरकारी व खासगी रुग्णालयांमध्ये कॅशलेस उपचार.' },
      hi: { title: 'आयुष्मान भारत – प्रधानमंत्री जन आरोग्य योजना', summary: 'पात्र परिवारों को सूचीबद्ध सरकारी और निजी अस्पतालों में कैशलेस इलाज।' },
    },
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Pradhan Mantri Awas Yojana – Gramin',
    category: 'Housing',
    level: 'CENTRAL' as const,
    department: 'Ministry of Rural Development',
    summary: 'Financial assistance to houseless families and those living in kutcha houses in rural areas to build a pucca house.',
    description: 'PMAY-G provides financial assistance for the construction of a pucca house with basic amenities to eligible rural households. Beneficiaries are identified from government survey lists and verified by the Gram Sabha. Assistance is released in instalments linked to construction progress.',
    eligibility: ['Houseless household or household living in a kutcha / dilapidated house', 'Name in the PMAY-G permanent wait list', 'Approved by the Gram Sabha'],
    documentsRequired: ['Aadhaar card', 'Bank account details', 'Job card under MGNREGA (if available)', 'Consent for Aadhaar use'],
    applicationProcess: 'Contact the Gram Panchayat or the Block Development Office to check your name in the wait list. Selection is through the Gram Sabha.',
    officialUrl: 'https://pmayg.nic.in',
    translations: {
      mr: { title: 'प्रधानमंत्री आवास योजना – ग्रामीण', summary: 'ग्रामीण भागातील बेघर किंवा कच्च्या घरात राहणाऱ्या कुटुंबांना पक्के घर बांधण्यासाठी आर्थिक मदत.' },
      hi: { title: 'प्रधानमंत्री आवास योजना – ग्रामीण', summary: 'ग्रामीण क्षेत्रों में बेघर या कच्चे घरों में रहने वाले परिवारों को पक्का घर बनाने के लिए आर्थिक सहायता।' },
    },
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Mukhyamantri Majhi Ladki Bahin Yojana',
    category: 'Women & Child',
    level: 'STATE' as const,
    department: 'Women & Child Development Department, Government of Maharashtra',
    summary: 'Monthly financial assistance to eligible women in Maharashtra, paid directly into their Aadhaar-linked bank account.',
    description: 'The scheme provides monthly financial support to eligible women residents of Maharashtra to improve their economic independence and health. Eligibility conditions include age limits and an annual family income ceiling. Check the latest eligibility rules and benefit amount on the official portal.',
    eligibility: ['Woman resident of Maharashtra', 'Within the notified age group', 'Annual family income below the notified limit', 'Aadhaar-linked bank account in her own name'],
    documentsRequired: ['Aadhaar card', 'Domicile certificate or birth certificate', 'Income certificate or yellow/orange ration card', 'Bank passbook', 'Photograph'],
    applicationProcess: 'Apply online on the official portal or through the Nari Shakti Doot app, or submit the form at the Anganwadi centre / Gram Panchayat / ward office.',
    officialUrl: 'https://ladakibahin.maharashtra.gov.in',
    translations: {
      mr: { title: 'मुख्यमंत्री माझी लाडकी बहीण योजना', summary: 'महाराष्ट्रातील पात्र महिलांना दरमहा आर्थिक मदत, थेट आधार-संलग्न बँक खात्यात.' },
      hi: { title: 'मुख्यमंत्री माझी लाडकी बहीण योजना', summary: 'महाराष्ट्र की पात्र महिलाओं को मासिक आर्थिक सहायता, सीधे आधार से जुड़े बैंक खाते में।' },
    },
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Post-Matric Scholarships on MahaDBT',
    category: 'Education',
    level: 'STATE' as const,
    department: 'Social Justice & Special Assistance Department, Government of Maharashtra',
    summary: 'Tuition, exam fee and maintenance support for eligible students in post-matric courses, applied for on the MahaDBT portal.',
    description: 'Several state scholarships for post-matric students from eligible categories are offered through the MahaDBT portal. Benefits typically cover tuition and examination fees and, in some schemes, a maintenance allowance. Each scheme has its own category, income and academic conditions.',
    eligibility: ['Domicile of Maharashtra', 'Admitted to a recognised post-matric course', 'Belongs to an eligible category for the chosen scheme', 'Family income within the scheme limit'],
    documentsRequired: ['Aadhaar card', 'Caste certificate (where applicable)', 'Income certificate', 'Previous year mark sheet', 'Admission receipt / bonafide certificate', 'Bank account linked with Aadhaar'],
    applicationProcess: 'Register on the MahaDBT portal, complete your profile, choose the scheme you are eligible for and submit the application with documents before the deadline. Your college verifies the application online.',
    officialUrl: 'https://mahadbt.maharashtra.gov.in',
    translations: {
      mr: { title: 'महाडीबीटी वरील मॅट्रिकोत्तर शिष्यवृत्ती', summary: 'पात्र विद्यार्थ्यांना शिक्षण शुल्क, परीक्षा शुल्क व निर्वाह भत्त्यासाठी मदत, महाडीबीटी पोर्टलवर अर्ज.' },
      hi: { title: 'महाडीबीटी पर पोस्ट-मैट्रिक छात्रवृत्ति', summary: 'पात्र विद्यार्थियों को ट्यूशन, परीक्षा शुल्क और निर्वाह भत्ते की सहायता, महाडीबीटी पोर्टल पर आवेदन।' },
    },
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Pradhan Mantri Ujjwala Yojana',
    category: 'Social Welfare',
    level: 'CENTRAL' as const,
    department: 'Ministry of Petroleum & Natural Gas',
    summary: 'Deposit-free LPG connections for women from eligible low-income households.',
    description: 'PMUY provides deposit-free LPG connections to adult women from eligible poor households so that families can switch to clean cooking fuel. The connection is issued in the name of the woman of the household.',
    eligibility: ['Adult woman from an eligible low-income household', 'No existing LPG connection in the household'],
    documentsRequired: ['Aadhaar card of the applicant', 'Ration card', 'Bank account details', 'Self-declaration as per format'],
    applicationProcess: 'Apply online on the PMUY portal or visit the nearest LPG distributor with the documents.',
    officialUrl: 'https://pmuy.gov.in',
    translations: null,
    status: 'PUBLISHED' as const,
  },
  {
    title: 'PM Vishwakarma',
    category: 'Employment',
    level: 'CENTRAL' as const,
    department: 'Ministry of Micro, Small & Medium Enterprises',
    summary: 'Recognition, skill training, toolkit support and collateral-free credit for traditional artisans and craftspeople.',
    description: 'PM Vishwakarma supports artisans and craftspeople in notified trades such as carpentry, blacksmithy, pottery, tailoring and masonry. Benefits include a PM Vishwakarma certificate and ID card, skill upgradation with a stipend, a toolkit incentive and concessional, collateral-free loans in tranches.',
    eligibility: ['Artisan working with hands and tools in one of the notified trades', 'Self-employed on an unorganised basis', 'Minimum age as notified'],
    documentsRequired: ['Aadhaar card', 'Mobile number', 'Bank account details', 'Ration card'],
    applicationProcess: 'Register through a Common Service Centre. Applications are verified at the Gram Panchayat / urban local body level and then by the district committee.',
    officialUrl: 'https://pmvishwakarma.gov.in',
    translations: null,
    status: 'PUBLISHED' as const,
  },
  {
    title: 'Pradhan Mantri Mudra Yojana',
    category: 'Employment',
    level: 'CENTRAL' as const,
    department: 'Department of Financial Services',
    summary: 'Collateral-free loans through banks and NBFCs for small non-farm businesses.',
    description: 'Under PMMY, banks and lending institutions give loans to micro and small enterprises in the categories Shishu, Kishore and Tarun. Check the current loan limits with your bank.',
    eligibility: ['Indian citizen with a business plan for a non-farm income generating activity', 'No default with any bank'],
    documentsRequired: ['Identity and address proof', 'Business proof / quotation of machinery', 'Bank statements', 'Photographs'],
    applicationProcess: 'Apply at any bank branch or through the Udyamimitra portal.',
    officialUrl: 'https://www.mudra.org.in',
    translations: null,
    status: 'PENDING_APPROVAL' as const,
  },
  {
    title: 'Atal Pension Yojana',
    category: 'Social Welfare',
    level: 'CENTRAL' as const,
    department: 'Pension Fund Regulatory and Development Authority',
    summary: 'A guaranteed monthly pension after 60 for workers in the unorganised sector, based on contributions made.',
    description: 'APY offers a guaranteed minimum monthly pension after the age of 60, depending on the contribution amount and the age of joining. Contributions are auto-debited from the subscriber’s savings account.',
    eligibility: ['Indian citizen within the notified joining age', 'Savings bank account', 'Not an income tax payer (for those joining after the notified date)'],
    documentsRequired: ['Aadhaar card', 'Savings bank account', 'Mobile number'],
    applicationProcess: 'Enrol through your bank branch or the bank’s net banking / mobile app.',
    officialUrl: 'https://www.npscra.nsdl.co.in',
    translations: null,
    status: 'PENDING_APPROVAL' as const,
  },
  {
    title: 'Constituency water conservation incentive (draft)',
    category: 'Agriculture',
    level: 'LOCAL' as const,
    department: 'MLA Local Area Development',
    summary: 'Proposed support for farm ponds and recharge pits in water-stressed villages. Details under discussion.',
    description: 'Draft entry prepared by the office. Do not publish until the scheme guidelines are finalised.',
    eligibility: ['To be finalised'],
    documentsRequired: ['To be finalised'],
    applicationProcess: 'To be finalised after approval.',
    officialUrl: null,
    translations: null,
    status: 'DRAFT' as const,
  },
];
