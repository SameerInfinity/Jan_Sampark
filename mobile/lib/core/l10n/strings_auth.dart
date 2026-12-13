part of 'strings.dart';

/// First run, sign-in and registration.
extension AuthStrings on S {
  // Onboarding
  String get onboardTitle1 => _p(
        'Every complaint gets a docket number',
        'हर शिकायत को मिलता है डॉकेट क्रमांक',
        'प्रत्येक तक्रारीला मिळतो डॉकेट क्रमांक',
      );
  String get onboardBody1 => _p(
        'Report a problem in your village or ward with photos. The office registers it, assigns it to the right department and you can follow every step.',
        'अपने गाँव या वार्ड की समस्या फ़ोटो के साथ दर्ज करें। कार्यालय उसे दर्ज करके सही विभाग को सौंपता है, और आप हर चरण देख सकते हैं।',
        'आपल्या गावातील किंवा प्रभागातील समस्या फोटोसह नोंदवा. कार्यालय ती नोंदवून योग्य विभागाकडे सोपवते आणि प्रत्येक टप्पा तुम्हाला दिसतो.',
      );
  String get onboardTitle2 => _p(
        'The MLA office, without the queue',
        'विधायक कार्यालय, बिना कतार के',
        'आमदार कार्यालय, रांगेशिवाय',
      );
  String get onboardBody2 => _p(
        'Request a meeting, register for public events and read about government schemes, in your language.',
        'भेंट का समय माँगें, सार्वजनिक कार्यक्रमों में नाम दर्ज करें और सरकारी योजनाओं की जानकारी अपनी भाषा में पढ़ें।',
        'भेटीची वेळ मागा, सार्वजनिक कार्यक्रमांसाठी नाव नोंदवा आणि सरकारी योजनांची माहिती आपल्या भाषेत वाचा.',
      );
  String get onboardTitle3 => _p(
        'Internships for students',
        'विद्यार्थियों के लिए इंटर्नशिप',
        'विद्यार्थ्यांसाठी इंटर्नशिप',
      );
  String get onboardBody3 => _p(
        'Students can apply for internships with the office, accept a placement and download a certificate anyone can verify.',
        'विद्यार्थी कार्यालय में इंटर्नशिप के लिए आवेदन कर सकते हैं, नियुक्ति स्वीकार कर सकते हैं और ऐसा प्रमाणपत्र पा सकते हैं जिसे कोई भी सत्यापित कर सके।',
        'विद्यार्थी कार्यालयातील इंटर्नशिपसाठी अर्ज करू शकतात, नियुक्ती स्वीकारू शकतात आणि कोणालाही पडताळता येईल असे प्रमाणपत्र मिळवू शकतात.',
      );
  String get sampleCategory => _p('Water supply', 'जल आपूर्ति', 'पाणीपुरवठा');
  String get sampleLocality => _p('Ward 12, Sahyadri Nagar', 'वार्ड 12, सह्याद्री नगर', 'प्रभाग 12, सह्याद्री नगर');
  String get sampleEventTitle => _p('Janata Darbar', 'जनता दरबार', 'जनता दरबार');
  String get sampleEventMeta => _p(
        'Saturday, 11:00 AM · Community hall',
        'शनिवार, सुबह 11:00 · सामुदायिक भवन',
        'शनिवार, सकाळी 11:00 · समाज मंदिर',
      );
  String get sampleAppointmentMeta => _p(
        'Pick a time slot at the office',
        'कार्यालय में समय चुनें',
        'कार्यालयातील वेळ निवडा',
      );
  String get sampleSchemeMeta => _p(
        'Eligibility, documents and how to apply',
        'पात्रता, दस्तावेज़ और आवेदन की प्रक्रिया',
        'पात्रता, कागदपत्रे आणि अर्जाची पद्धत',
      );
  String get sampleInternship => _p('Digital governance intern', 'डिजिटल प्रशासन इंटर्न', 'डिजिटल प्रशासन इंटर्न');

  // Phone
  String get signInTitle => _p('Sign in with your mobile number', 'मोबाइल नंबर से साइन इन करें', 'मोबाईल नंबरने साइन इन करा');
  String get signInBody => _p(
        'We will send a 6-digit code by SMS. No password needed.',
        'हम SMS से 6 अंकों का कोड भेजेंगे। पासवर्ड की ज़रूरत नहीं।',
        'आम्ही SMS ने 6 अंकी कोड पाठवू. पासवर्डची गरज नाही.',
      );
  String get mobileNumber => _p('Mobile number', 'मोबाइल नंबर', 'मोबाईल नंबर');
  String get getCode => _p('Get code', 'कोड पाएँ', 'कोड मिळवा');
  String get newUserHint => _p(
        'New here? Enter your number. You can create an account after the code.',
        'नए हैं? अपना नंबर डालें। कोड के बाद खाता बना सकते हैं।',
        'नवीन आहात? आपला नंबर टाका. कोडनंतर खाते तयार करता येईल.',
      );
  String get aboutApp => _p('About Jan Sampark', 'जनसंपर्क के बारे में', 'जनसंपर्कविषयी');

  // Code
  String get enterCodeTitle => _p('Enter the code', 'कोड डालें', 'कोड टाका');
  String get codeSentTo => _p('Sent by SMS to', 'SMS से भेजा गया', 'SMS ने पाठवला');
  String get changeNumber => _p('Change number', 'नंबर बदलें', 'नंबर बदला');
  String get verifying => _p('Checking the code', 'कोड जाँचा जा रहा है', 'कोड तपासत आहोत');
  String get didNotGetCode => _p('Did not get the code?', 'कोड नहीं मिला?', 'कोड मिळाला नाही?');
  String resendIn(int seconds) {
    final mm = (seconds ~/ 60).toString();
    final ss = (seconds % 60).toString().padLeft(2, '0');
    return _p('Resend in $mm:$ss', '$mm:$ss में दोबारा भेजें', '$mm:$ss नंतर पुन्हा पाठवा');
  }

  String get resendCode => _p('Resend code', 'कोड दोबारा भेजें', 'कोड पुन्हा पाठवा');
  String get codeResent => _p('A new code has been sent', 'नया कोड भेज दिया गया है', 'नवीन कोड पाठवला आहे');
  String get demoCode => _p('Demo code:', 'डेमो कोड:', 'डेमो कोड:');
  String get useCode => _p('Use', 'भरें', 'भरा');

  // Registration
  String get createAccount => _p('Create account', 'खाता बनाएँ', 'खाते तयार करा');
  String registerIntro(String phone) => _p(
        '$phone is verified. A few details and you are done.',
        '$phone सत्यापित हो गया है। बस कुछ जानकारी भरें।',
        '$phone पडताळला गेला आहे. थोडी माहिती भरा, झाले.',
      );
  String get fullName => _p('Full name', 'पूरा नाम', 'पूर्ण नाव');
  String get fullNameHint => _p('As on your Aadhaar card', 'आधार कार्ड के अनुसार', 'आधार कार्डप्रमाणे');
  String get iAmA => _p('I am a', 'मैं हूँ', 'मी आहे');
  String get roleCitizen => _p('Citizen', 'नागरिक', 'नागरिक');
  String get roleStudent => _p('Student', 'विद्यार्थी', 'विद्यार्थी');
  String get roleCitizenHint => _p(
        'File complaints, book appointments, follow events and schemes.',
        'शिकायत दर्ज करें, भेंट का समय लें, कार्यक्रम और योजनाएँ देखें।',
        'तक्रार नोंदवा, भेटीची वेळ घ्या, कार्यक्रम आणि योजना पाहा.',
      );
  String get roleStudentHint => _p(
        'Everything a citizen can do, plus internships with the office.',
        'नागरिक की सभी सुविधाएँ, साथ में कार्यालय की इंटर्नशिप।',
        'नागरिकांच्या सर्व सुविधा, शिवाय कार्यालयातील इंटर्नशिप.',
      );
  String get whereYouLive => _p('Where you live', 'आप कहाँ रहते हैं', 'आपण कुठे राहता');
  String get studentAddressHint => _p(
        'Add it to get updates for your area and to file complaints faster.',
        'इसे जोड़ने से आपके क्षेत्र की सूचनाएँ मिलेंगी और शिकायत जल्दी दर्ज होगी।',
        'हे भरल्यास आपल्या भागातील सूचना मिळतील आणि तक्रार लवकर नोंदवता येईल.',
      );
  String get addressHint => _p('House, street, area', 'मकान, गली, इलाका', 'घर, गल्ली, परिसर');
  String get pincode => _p('PIN code', 'पिन कोड', 'पिन कोड');
  String get gender => _p('Gender', 'लिंग', 'लिंग');
  String get dateOfBirth => _p('Date of birth', 'जन्म तिथि', 'जन्मतारीख');
  String get studyDetails => _p('Your studies', 'आपकी पढ़ाई', 'आपले शिक्षण');
  String get institution => _p('College or institute', 'कॉलेज या संस्थान', 'महाविद्यालय किंवा संस्था');
  String get institutionHint => _p('e.g. Government Polytechnic, Pune', 'जैसे शासकीय पॉलिटेक्निक, पुणे', 'उदा. शासकीय तंत्रनिकेतन, पुणे');
  String get course => _p('Course', 'कोर्स', 'अभ्यासक्रम');
  String get courseHint => _p('e.g. B.Sc. Computer Science', 'जैसे B.Sc. कंप्यूटर साइंस', 'उदा. B.Sc. संगणक शास्त्र');
  String get qualification => _p('Highest qualification', 'सर्वोच्च योग्यता', 'सर्वोच्च शैक्षणिक पात्रता');
  String get qualificationHint => _p('e.g. HSC', 'जैसे 12वीं', 'उदा. बारावी');
  String get yearOfStudy => _p('Year of study', 'अध्ययन वर्ष', 'शिक्षणाचे वर्ष');
  String get graduationYear => _p('Year you finish', 'पढ़ाई पूरी होने का वर्ष', 'शिक्षण पूर्ण होण्याचे वर्ष');
  String get technicalSkills => _p('Technical skills', 'तकनीकी कौशल', 'तांत्रिक कौशल्ये');
  String get skillsHint => _p('Excel, Python, drafting', 'Excel, Python, मसौदा लेखन', 'Excel, Python, मसुदा लेखन');
  String get softSkills => _p('Other skills', 'अन्य कौशल', 'इतर कौशल्ये');
  String get softSkillsHint => _p('Public speaking, teamwork', 'भाषण, टीम में काम', 'वक्तृत्व, संघभावना');
  String get interests => _p('Interests', 'रुचियाँ', 'आवडीचे विषय');
  String get interestsHint => _p('Governance, environment', 'प्रशासन, पर्यावरण', 'प्रशासन, पर्यावरण');

  // Privacy notice (DPDP Act, 2023)
  String get privacyTitle => _p('Your data and your rights', 'आपका डेटा और आपके अधिकार', 'आपली माहिती आणि आपले हक्क');
  String get privacyBody => _p(
        'The MLA office collects your name, mobile number, address and what you submit, only to handle your complaints and requests and to send you updates. It is not sold or used for advertising. Under the Digital Personal Data Protection Act, 2023 you can download your data or delete your account at any time from your profile.',
        'विधायक कार्यालय आपका नाम, मोबाइल नंबर, पता और आपके द्वारा भेजी गई जानकारी केवल आपकी शिकायतों व अनुरोधों के निपटारे और सूचनाएँ भेजने के लिए लेता है। यह जानकारी बेची नहीं जाती और विज्ञापन में उपयोग नहीं होती। डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 के तहत आप कभी भी प्रोफ़ाइल से अपना डेटा डाउनलोड कर सकते हैं या खाता हटा सकते हैं।',
        'आमदार कार्यालय आपले नाव, मोबाईल नंबर, पत्ता आणि आपण पाठवलेली माहिती फक्त आपल्या तक्रारी व विनंत्यांच्या निपटाऱ्यासाठी आणि सूचना पाठवण्यासाठी घेते. ही माहिती विकली जात नाही किंवा जाहिरातीसाठी वापरली जात नाही. डिजिटल वैयक्तिक माहिती संरक्षण कायदा, 2023 नुसार आपण कधीही प्रोफाइलमधून आपली माहिती डाउनलोड करू शकता किंवा खाते हटवू शकता.',
      );
  String get privacyAgree => _p(
        'I have read this and agree',
        'मैंने यह पढ़ लिया है और सहमत हूँ',
        'मी हे वाचले असून मला मान्य आहे',
      );
}
