part of 'strings.dart';

/// The Me tab, profile editing, data export and account deletion.
extension ProfileStrings on S {
  String get me => _p('Me', 'मैं', 'मी');
  String get account => _p('Account', 'खाता', 'खाते');
  String get editDetails => _p('Edit details', 'विवरण बदलें', 'माहिती बदला');
  String get studentProfile => _p('Student details', 'छात्र विवरण', 'विद्यार्थी माहिती');
  String get myRecords => _p('My records', 'मेरे रिकॉर्ड', 'माझ्या नोंदी');
  String get privacy => _p('Privacy', 'गोपनीयता', 'गोपनीयता');
  String get downloadMyData => _p('Download my data', 'मेरा डेटा डाउनलोड करें', 'माझा डेटा डाउनलोड करा');
  String get deleteAccount => _p('Delete account', 'खाता हटाएँ', 'खाते हटवा');
  String get signOut => _p('Sign out', 'साइन आउट', 'साइन आउट');
  String get signOutTitle => _p('Sign out of Jan Sampark?', 'जनसंपर्क से साइन आउट करें?', 'जनसंपर्कमधून साइन आउट करायचे?');
  String get signOutBody => _p(
        'You will need an OTP to sign in again. Your records stay safe.',
        'दोबारा साइन इन के लिए OTP लगेगा। आपके रिकॉर्ड सुरक्षित रहेंगे।',
        'पुन्हा साइन इन करण्यासाठी OTP लागेल. आपल्या नोंदी सुरक्षित राहतील.',
      );

  // Edit profile
  String get alternatePhone => _p('Alternate mobile number', 'वैकल्पिक मोबाइल नंबर', 'पर्यायी मोबाईल क्रमांक');
  String get detailsSaved => _p('Details saved', 'विवरण सहेजा गया', 'माहिती जतन केली');

  // Student profile
  String get becomeStudentNote => _p(
        'Saving these details turns your account into a student account. You can still file complaints and book appointments.',
        'यह विवरण सहेजने पर आपका खाता छात्र खाता बन जाएगा। आप शिकायत दर्ज करना और भेंट का अनुरोध करना जारी रख सकते हैं।',
        'ही माहिती जतन केल्यावर आपले खाते विद्यार्थी खाते होईल. तक्रार नोंदवणे आणि भेटीची विनंती करणे सुरूच राहील.',
      );
  String get saveAndBecomeStudent => _p('Save as student', 'छात्र के रूप में सहेजें', 'विद्यार्थी म्हणून जतन करा');
  String get aboutYou => _p('About you', 'आपके बारे में', 'आपल्याविषयी');
  String get aboutYouHint => _p(
        'A short introduction for the internship team',
        'इंटर्नशिप टीम के लिए छोटा परिचय',
        'इंटर्नशिप टीमसाठी थोडक्यात परिचय',
      );
  String get linkedin => _p('LinkedIn profile link', 'LinkedIn प्रोफ़ाइल लिंक', 'LinkedIn प्रोफाइल लिंक');
  String get portfolio => _p('Portfolio or GitHub link', 'पोर्टफ़ोलियो या GitHub लिंक', 'पोर्टफोलिओ किंवा GitHub लिंक');
  String get resumeHint => _p(
        'A PDF resume is attached to your applications unless you choose another.',
        'जब तक आप दूसरा न चुनें, यही PDF बायोडाटा आपके आवेदनों के साथ जाएगा।',
        'आपण दुसरा निवडेपर्यंत हाच PDF बायोडेटा आपल्या अर्जांसोबत जाईल.',
      );
  String get saveDetailsFirst => _p(
        'Save your student details first, then add a resume.',
        'पहले छात्र विवरण सहेजें, फिर बायोडाटा जोड़ें।',
        'आधी विद्यार्थी माहिती जतन करा, मग बायोडेटा जोडा.',
      );
  String get replaceResume => _p('Replace resume', 'बायोडाटा बदलें', 'बायोडेटा बदला');
  String get resumeSaved => _p('Resume saved', 'बायोडाटा सहेजा गया', 'बायोडेटा जतन केला');
  String get removeResumeTitle => _p('Remove your resume?', 'बायोडाटा हटाएँ?', 'बायोडेटा काढायचा?');
  String get removeResumeBody => _p(
        'Applications already sent keep the resume they were sent with.',
        'पहले भेजे गए आवेदनों के साथ वही बायोडाटा रहेगा जो उनके साथ भेजा गया था।',
        'आधी पाठवलेल्या अर्जांसोबत तोच बायोडेटा राहील जो त्यांच्यासोबत पाठवला होता.',
      );

  // Export
  String get exportIntro => _p(
        'A copy of everything this app holds about you, in JSON format.',
        'इस ऐप में आपके बारे में रखी गई सारी जानकारी की प्रति, JSON रूप में।',
        'या ॲपमध्ये आपल्याबद्दल असलेल्या सर्व माहितीची प्रत, JSON स्वरूपात.',
      );
  String get profileDetails => _p('Profile details', 'प्रोफ़ाइल विवरण', 'प्रोफाइल माहिती');
  String get included => _p('Included', 'शामिल', 'समाविष्ट');
  String get saveAsFile => _p('Save as file', 'फ़ाइल के रूप में सहेजें', 'फाईल म्हणून जतन करा');
  String get copyAll => _p('Copy all', 'सब कॉपी करें', 'सर्व कॉपी करा');
  String get showData => _p('Show the data', 'डेटा दिखाएँ', 'डेटा दाखवा');
  String get hideData => _p('Hide the data', 'डेटा छिपाएँ', 'डेटा लपवा');
  String get dataCopied => _p('Copied to clipboard', 'क्लिपबोर्ड पर कॉपी हुआ', 'क्लिपबोर्डवर कॉपी झाले');
  String get dataSaved => _p('File saved', 'फ़ाइल सहेजी गई', 'फाईल जतन झाली');

  // Delete
  String get deleteIntro => _p(
        'Deleting your account signs you out on every device and cannot be undone.',
        'खाता हटाने से आप हर डिवाइस से साइन आउट हो जाएँगे। इसे वापस नहीं किया जा सकता।',
        'खाते हटवल्यावर आपण प्रत्येक डिव्हाइसवरून साइन आउट व्हाल. हे परत करता येणार नाही.',
      );
  String get deleteErasedTitle => _p('What is erased', 'क्या हटेगा', 'काय हटवले जाईल');
  List<String> get deleteErasedItems => switch (lang) {
        AppLang.en => const [
            'Your name, mobile number, email and address',
            'Student details and your saved resume',
            'Notifications and event registrations',
            'Pending appointment requests are cancelled',
          ],
        AppLang.hi => const [
            'आपका नाम, मोबाइल नंबर, ईमेल और पता',
            'छात्र विवरण और सहेजा गया बायोडाटा',
            'सूचनाएँ और कार्यक्रम पंजीकरण',
            'लंबित भेंट अनुरोध रद्द हो जाएँगे',
          ],
        AppLang.mr => const [
            'आपले नाव, मोबाईल क्रमांक, ईमेल आणि पत्ता',
            'विद्यार्थी माहिती आणि जतन केलेला बायोडेटा',
            'सूचना आणि कार्यक्रम नोंदण्या',
            'प्रलंबित भेटीच्या विनंत्या रद्द होतील',
          ],
      };
  String get deleteKeptTitle => _p('What the office keeps', 'कार्यालय क्या रखेगा', 'कार्यालय काय ठेवेल');
  List<String> get deleteKeptItems => switch (lang) {
        AppLang.en => const [
            'Complaints you filed, without your name, so the work on them can be completed and audited',
            'Internship applications and certificates already issued, as public records',
          ],
        AppLang.hi => const [
            'आपकी दर्ज शिकायतें, आपके नाम के बिना, ताकि उन पर काम पूरा हो सके और जाँच हो सके',
            'इंटर्नशिप आवेदन और जारी प्रमाणपत्र, सार्वजनिक रिकॉर्ड के रूप में',
          ],
        AppLang.mr => const [
            'आपण नोंदवलेल्या तक्रारी, आपल्या नावाशिवाय, म्हणजे त्यावरील काम पूर्ण होईल आणि तपासणी करता येईल',
            'इंटर्नशिप अर्ज आणि जारी केलेली प्रमाणपत्रे, सार्वजनिक नोंदी म्हणून',
          ],
      };
  String get typeDeleteToConfirm => _p('Type DELETE to confirm', 'पुष्टि के लिए DELETE लिखें', 'खात्रीसाठी DELETE लिहा');
  String get deleteMyAccount => _p('Delete my account', 'मेरा खाता हटाएँ', 'माझे खाते हटवा');
  String get accountDeleted => _p('Your account has been deleted', 'आपका खाता हटा दिया गया', 'आपले खाते हटवले');
}
