part of 'strings.dart';

/// Internships, applications, placements and certificates.
/// Marathi uses नियुक्ती for placement.
extension InternshipStrings on S {
  String get internships => _p('Internships', 'इंटर्नशिप', 'इंटर्नशिप');
  String get internship => _p('Internship', 'इंटर्नशिप', 'इंटर्नशिप');
  String get searchInternships => _p('Search internships', 'इंटर्नशिप खोजें', 'इंटर्नशिप शोधा');
  String get paid => _p('Paid', 'सवेतन', 'मानधनासह');
  String get unpaid => _p('Unpaid', 'अवैतनिक', 'विनामानधन');
  String perMonth(String amount) => _p('$amount a month', '$amount प्रति माह', 'दरमहा $amount');
  String applyBy(String date) => _p('Apply by $date', '$date तक आवेदन करें', '$date पर्यंत अर्ज करा');
  String get noInternships => _p('No internships open', 'अभी कोई इंटर्नशिप खुली नहीं', 'सध्या एकही इंटर्नशिप खुली नाही');
  String get noInternshipsHint => _p(
        'New openings are announced in Updates. Check back soon.',
        'नई इंटर्नशिप की जानकारी अपडेट में दी जाती है। कुछ दिनों में फिर देखें।',
        'नवीन इंटर्नशिपची माहिती अपडेटमध्ये दिली जाते. काही दिवसांनी पुन्हा पाहा.',
      );
  String get studentPromptTitle => _p('Applying as a student', 'छात्र के रूप में आवेदन', 'विद्यार्थी म्हणून अर्ज');
  String get studentPromptBody => _p(
        'Add your college details once to apply for internships.',
        'इंटर्नशिप के लिए आवेदन करने हेतु एक बार अपने कॉलेज का विवरण जोड़ें।',
        'इंटर्नशिपसाठी अर्ज करण्यासाठी एकदा आपल्या महाविद्यालयाची माहिती भरा.',
      );
  String get addStudentProfile => _p('Add student details', 'छात्र विवरण जोड़ें', 'विद्यार्थी माहिती भरा');
  String get myApplications => _p('My applications', 'मेरे आवेदन', 'माझे अर्ज');

  // Internship detail
  String get workModeLabel => _p('Work mode', 'कार्य का तरीका', 'कामाची पद्धत');
  String get location => _p('Location', 'स्थान', 'ठिकाण');
  String get duration => _p('Duration', 'अवधि', 'कालावधी');
  String get stipend => _p('Stipend', 'मानदेय', 'मानधन');
  String get openings => _p('Openings', 'रिक्त स्थान', 'जागा');
  String get startsOn => _p('Starts on', 'शुरुआत', 'सुरुवात');
  String get lastDateToApply => _p('Last date to apply', 'आवेदन की अंतिम तिथि', 'अर्जाची शेवटची तारीख');
  String get aboutInternship => _p('About the internship', 'इंटर्नशिप के बारे में', 'इंटर्नशिपविषयी');
  String get whatYouWillDo => _p('What you will do', 'आप क्या करेंगे', 'आपण काय कराल');
  String get skills => _p('Skills', 'कौशल', 'कौशल्ये');
  String get viewApplication => _p('View your application', 'अपना आवेदन देखें', 'आपला अर्ज पाहा');
  String get applicationsClosed => _p('Applications are closed', 'आवेदन बंद हो चुके हैं', 'अर्ज बंद झाले आहेत');
  String get applyNow => _p('Apply', 'आवेदन करें', 'अर्ज करा');

  // Apply
  String get coverNote => _p('Why this internship', 'यह इंटर्नशिप क्यों', 'ही इंटर्नशिप का');
  String get coverNoteHelp => _p(
        'A few lines on your interest and anything relevant you have done.',
        'अपनी रुचि और इससे जुड़े किसी काम के बारे में कुछ पंक्तियाँ।',
        'आपली आवड आणि याच्याशी संबंधित केलेल्या कामाबद्दल काही ओळी.',
      );
  String get coverNoteHint => _p('Write here', 'यहाँ लिखें', 'इथे लिहा');
  String get resume => _p('Resume', 'बायोडाटा', 'बायोडेटा');
  String get useProfileResume => _p('Resume from my profile', 'प्रोफ़ाइल वाला बायोडाटा', 'प्रोफाइलमधील बायोडेटा');
  String get uploadedResume => _p('Resume uploaded now', 'अभी अपलोड किया बायोडाटा', 'आता अपलोड केलेला बायोडेटा');
  String get noResumeYet => _p(
        'No resume yet. You can apply without one, or upload a PDF.',
        'अभी बायोडाटा नहीं है। आप इसके बिना भी आवेदन कर सकते हैं, या PDF अपलोड करें।',
        'अजून बायोडेटा नाही. त्याशिवायही अर्ज करता येईल, किंवा PDF अपलोड करा.',
      );
  String get uploadPdf => _p('Upload PDF', 'PDF अपलोड करें', 'PDF अपलोड करा');
  String get sendApplication => _p('Send application', 'आवेदन भेजें', 'अर्ज पाठवा');
  String get applicationSent => _p('Application sent', 'आवेदन भेजा गया', 'अर्ज पाठवला');

  // Applications
  String get application => _p('Application', 'आवेदन', 'अर्ज');
  String get applications => _p('Applications', 'आवेदन', 'अर्ज');
  String get applicationNumber => _p('Application number', 'आवेदन क्रमांक', 'अर्ज क्रमांक');
  String appliedOn(String date) => _p('Applied $date', 'आवेदन $date', 'अर्ज $date');
  String get appliedOnLabel => _p('Applied on', 'आवेदन की तारीख', 'अर्जाची तारीख');
  String get noApplications => _p('No applications yet', 'अभी कोई आवेदन नहीं', 'अजून एकही अर्ज नाही');
  String get noApplicationsHint => _p(
        'Applications you send will appear here with their status.',
        'आपके भेजे आवेदन स्थिति के साथ यहाँ दिखेंगे।',
        'आपण पाठवलेले अर्ज स्थितीसह इथे दिसतील.',
      );
  String get browseInternships => _p('See internships', 'इंटर्नशिप देखें', 'इंटर्नशिप पाहा');
  String get offerWaiting => _p(
        'Placement offer waiting for your reply',
        'प्लेसमेंट प्रस्ताव आपके उत्तर की प्रतीक्षा में',
        'नियुक्तीचा प्रस्ताव आपल्या उत्तराच्या प्रतीक्षेत',
      );
  String placementLine(String status) => _p('Placement: $status', 'प्लेसमेंट: $status', 'नियुक्ती: $status');
  String get certificateIssued => _p('Certificate issued', 'प्रमाणपत्र जारी', 'प्रमाणपत्र जारी');
  String get viewInternship => _p('View internship', 'इंटर्नशिप देखें', 'इंटर्नशिप पाहा');
  String get withdraw => _p('Withdraw application', 'आवेदन वापस लें', 'अर्ज मागे घ्या');
  String get withdrawTitle => _p('Withdraw this application?', 'यह आवेदन वापस लें?', 'हा अर्ज मागे घ्यायचा?');
  String get withdrawBody => _p(
        'You can apply again later while applications are open.',
        'आवेदन खुले रहने तक आप बाद में फिर से आवेदन कर सकते हैं।',
        'अर्ज खुले असेपर्यंत आपण नंतर पुन्हा अर्ज करू शकता.',
      );
  String get applicationWithdrawn => _p('Application withdrawn', 'आवेदन वापस लिया गया', 'अर्ज मागे घेतला');

  // Placement
  String get placement => _p('Placement', 'प्लेसमेंट', 'नियुक्ती');
  String get placementOffer => _p('Placement offer', 'प्लेसमेंट प्रस्ताव', 'नियुक्तीचा प्रस्ताव');
  String get joiningDate => _p('Joining date', 'जॉइनिंग की तारीख', 'रुजू होण्याची तारीख');
  String get endDate => _p('Ends on', 'समाप्ति', 'शेवट');
  String get reportAt => _p('Report at', 'यहाँ पहुँचें', 'येथे हजर व्हा');
  String get mentor => _p('Mentor', 'मार्गदर्शक', 'मार्गदर्शक');
  String get acceptOffer => _p('Accept offer', 'प्रस्ताव स्वीकार करें', 'प्रस्ताव स्वीकारा');
  String get acceptOfferTitle => _p('Accept this placement?', 'यह प्लेसमेंट स्वीकार करें?', 'ही नियुक्ती स्वीकारायची?');
  String get acceptOfferBody => _p(
        'The office will expect you on the joining date.',
        'कार्यालय जॉइनिंग की तारीख पर आपकी प्रतीक्षा करेगा।',
        'रुजू होण्याच्या तारखेला कार्यालय आपली वाट पाहील.',
      );
  String get declineOffer => _p('Decline', 'अस्वीकार करें', 'नाकारा');
  String get declineOfferTitle => _p('Decline this placement?', 'यह प्लेसमेंट अस्वीकार करें?', 'ही नियुक्ती नाकारायची?');
  String get declineOfferBody => _p(
        'The seat may be offered to another student. You can add a reason.',
        'यह स्थान किसी अन्य छात्र को दिया जा सकता है। आप कारण लिख सकते हैं।',
        'ही जागा दुसऱ्या विद्यार्थ्याला दिली जाऊ शकते. आपण कारण लिहू शकता.',
      );
  String get declineReasonHint => _p('Reason (optional)', 'कारण (वैकल्पिक)', 'कारण (ऐच्छिक)');
  String get offerAccepted => _p('Placement accepted', 'प्लेसमेंट स्वीकार किया', 'नियुक्ती स्वीकारली');
  String get offerDeclined => _p('Placement declined', 'प्लेसमेंट अस्वीकार किया', 'नियुक्ती नाकारली');

  // Certificates
  String get certificates => _p('Certificates', 'प्रमाणपत्र', 'प्रमाणपत्रे');
  String get certificate => _p('Certificate', 'प्रमाणपत्र', 'प्रमाणपत्र');
  String get certificateNumber => _p('Certificate number', 'प्रमाणपत्र क्रमांक', 'प्रमाणपत्र क्रमांक');
  String get verificationCode => _p('Verification code', 'सत्यापन कोड', 'पडताळणी कोड');
  String get verificationHint => _p(
        'Anyone can confirm this certificate with the code above.',
        'ऊपर दिए कोड से कोई भी इस प्रमाणपत्र की पुष्टि कर सकता है।',
        'वरील कोडने कोणीही या प्रमाणपत्राची खात्री करू शकतो.',
      );
  String get openCertificate => _p('Open certificate', 'प्रमाणपत्र खोलें', 'प्रमाणपत्र उघडा');
  String get noCertificates => _p('No certificates yet', 'अभी कोई प्रमाणपत्र नहीं', 'अजून प्रमाणपत्र नाही');
  String get noCertificatesHint => _p(
        'A certificate is issued when you complete an internship.',
        'इंटर्नशिप पूरी होने पर प्रमाणपत्र जारी होता है।',
        'इंटर्नशिप पूर्ण झाल्यावर प्रमाणपत्र दिले जाते.',
      );
  String get issuedOn => _p('Issued on', 'जारी करने की तारीख', 'जारी केल्याची तारीख');

  // Application history, for messages the server writes in English.
  String get appEvSubmitted => _p('Application submitted', 'आवेदन जमा किया', 'अर्ज सादर केला');
  String get appEvResubmitted => _p('Application sent again', 'आवेदन दोबारा भेजा', 'अर्ज पुन्हा पाठवला');
  String get appEvWithdrawn => _p('You withdrew the application', 'आपने आवेदन वापस लिया', 'आपण अर्ज मागे घेतला');
  String get appEvPlacementConfirmed => _p('You accepted the placement', 'आपने प्लेसमेंट स्वीकार किया', 'आपण नियुक्ती स्वीकारली');
  String get appEvPlacementDeclined => _p('You declined the placement', 'आपने प्लेसमेंट अस्वीकार किया', 'आपण नियुक्ती नाकारली');
  String get appEvPlacementOffered => _p('The office offered you a placement', 'कार्यालय ने आपको प्लेसमेंट का प्रस्ताव दिया', 'कार्यालयाने आपल्याला नियुक्तीचा प्रस्ताव दिला');
  String get appEvStarted => _p('Internship started', 'इंटर्नशिप शुरू हुई', 'इंटर्नशिप सुरू झाली');
  String get appEvCompleted => _p('Internship completed', 'इंटर्नशिप पूरी हुई', 'इंटर्नशिप पूर्ण झाली');
  String get appEvCertificate => _p('Certificate issued', 'प्रमाणपत्र जारी हुआ', 'प्रमाणपत्र जारी झाले');
}
