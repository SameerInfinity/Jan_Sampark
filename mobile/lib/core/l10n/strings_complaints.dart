part of 'strings.dart';

/// Filing, listing and tracking complaints.
extension ComplaintStrings on S {
  String get complaint => _p('Complaint', 'शिकायत', 'तक्रार');
  String get complaints => _p('Complaints', 'शिकायतें', 'तक्रारी');
  String get myComplaints => _p('My complaints', 'मेरी शिकायतें', 'माझ्या तक्रारी');
  String get newComplaint => _p('New complaint', 'नई शिकायत', 'नवीन तक्रार');
  String get docketNumber => _p('Docket number', 'डॉकेट क्रमांक', 'डॉकेट क्रमांक');

  String get noOpenComplaints => _p('No open complaints', 'कोई खुली शिकायत नहीं', 'एकही चालू तक्रार नाही');
  String get noResolvedComplaints => _p('No resolved complaints yet', 'अभी कोई शिकायत निपटाई नहीं गई', 'अजून एकही तक्रार निकाली नाही');
  String get noComplaints => _p('You have not filed a complaint', 'आपने कोई शिकायत दर्ज नहीं की है', 'आपण अजून तक्रार नोंदवलेली नाही');
  String get noComplaintsHint => _p(
        'Use “New complaint” to report a problem in your area.',
        'अपने इलाके की समस्या बताने के लिए “नई शिकायत” चुनें।',
        'आपल्या भागातील समस्या कळवण्यासाठी “नवीन तक्रार” निवडा.',
      );
  String get pastTargetDate => _p('Past the target date', 'लक्ष्य तिथि निकल गई', 'उद्दिष्ट तारीख उलटली');

  // New complaint
  String get whatIsItAbout => _p('What is it about?', 'समस्या किस बारे में है?', 'समस्या कशाबद्दल आहे?');
  String slaHint(int days) => _p(
        'The office aims to act on this within $days days.',
        'कार्यालय इस पर $days दिनों में कार्रवाई का प्रयास करता है।',
        'कार्यालय यावर $days दिवसांत कार्यवाहीचा प्रयत्न करते.',
      );
  String get whereIsIt => _p('Where is the problem?', 'समस्या कहाँ है?', 'समस्या कुठे आहे?');
  String get complaintTitle => _p('Short title', 'संक्षिप्त शीर्षक', 'थोडक्यात शीर्षक');
  String get complaintTitleHint => _p(
        'e.g. Street light not working near school',
        'जैसे स्कूल के पास स्ट्रीट लाइट बंद है',
        'उदा. शाळेजवळील पथदिवा बंद आहे',
      );
  String get describeProblem => _p('Describe the problem', 'समस्या का विवरण', 'समस्येचे वर्णन');
  String get describeProblemHelp => _p(
        'Since when, how many people are affected, anything already tried.',
        'कब से, कितने लोग प्रभावित हैं, अब तक क्या किया गया।',
        'कधीपासून, किती लोकांना त्रास होतो, आतापर्यंत काय केले.',
      );
  String get describeProblemHint => _p(
        'At least 20 characters',
        'कम से कम 20 अक्षर',
        'किमान 20 अक्षरे',
      );
  String get exactAddress => _p('Exact location', 'सटीक स्थान', 'नेमके ठिकाण');
  String get exactAddressHint => _p('Street, lane or building', 'सड़क, गली या इमारत', 'रस्ता, गल्ली किंवा इमारत');
  String get landmark => _p('Landmark', 'पहचान चिह्न', 'खूण');
  String get landmarkHint => _p('Near the temple, opposite the bus stop', 'मंदिर के पास, बस स्टॉप के सामने', 'मंदिराजवळ, बस थांब्यासमोर');
  String get photos => _p('Photos', 'फ़ोटो', 'फोटो');
  String photosHint(int max) => _p(
        'Up to $max photos. Clear photos help the office act faster.',
        'अधिकतम $max फ़ोटो। साफ़ फ़ोटो से कार्यवाही जल्दी होती है।',
        'जास्तीत जास्त $max फोटो. स्पष्ट फोटोमुळे कार्यवाही लवकर होते.',
      );
  String photoLimit(int max) => _p(
        'Only $max photos can be added',
        'केवल $max फ़ोटो जोड़ी जा सकती हैं',
        'फक्त $max फोटो जोडता येतात',
      );
  String get addPhoto => _p('Add photo', 'फ़ोटो जोड़ें', 'फोटो जोडा');
  String get takePhoto => _p('Take a photo', 'फ़ोटो खींचें', 'फोटो काढा');
  String get chooseFromGallery => _p('Choose from gallery', 'गैलरी से चुनें', 'गॅलरीमधून निवडा');
  String get uploadingPhotos => _p('Uploading photos', 'फ़ोटो अपलोड हो रही हैं', 'फोटो अपलोड होत आहेत');
  String get submitComplaint => _p('Submit complaint', 'शिकायत भेजें', 'तक्रार पाठवा');
  String get submitNote => _p(
        'You will get a docket number to track it.',
        'स्थिति देखने के लिए आपको डॉकेट क्रमांक मिलेगा।',
        'स्थिती पाहण्यासाठी आपल्याला डॉकेट क्रमांक मिळेल.',
      );
  String get discardComplaintTitle => _p('Discard this complaint?', 'यह शिकायत छोड़ दें?', 'ही तक्रार रद्द करायची?');
  String get discardComplaintBody => _p(
        'What you have entered will be lost.',
        'आपके द्वारा भरी गई जानकारी हट जाएगी।',
        'आपण भरलेली माहिती जाईल.',
      );

  // Receipt
  String get complaintRegistered => _p('Complaint registered', 'शिकायत दर्ज हुई', 'तक्रार नोंदवली');
  String get keepDocketTitle => _p('Keep this number', 'यह क्रमांक संभालकर रखें', 'हा क्रमांक जपून ठेवा');
  String get keepDocketBody => _p(
        'Quote it when you call or visit the office. Long-press the number to copy it.',
        'कार्यालय में फ़ोन या मुलाक़ात के समय यही क्रमांक बताएँ। कॉपी करने के लिए क्रमांक को दबाकर रखें।',
        'कार्यालयात फोन किंवा भेट देताना हाच क्रमांक सांगा. कॉपी करण्यासाठी क्रमांक दाबून धरा.',
      );
  String get filedOn => _p('Filed on', 'दर्ज करने की तारीख', 'नोंदणीची तारीख');
  String get targetDate => _p('Target date', 'लक्ष्य तिथि', 'उद्दिष्ट तारीख');
  String get resolvedOn => _p('Resolved on', 'निपटारे की तारीख', 'निकाली निघाल्याची तारीख');
  String get weWillNotify => _p(
        'You will be notified when the status changes.',
        'स्थिति बदलने पर आपको सूचना मिलेगी।',
        'स्थिती बदलल्यावर आपल्याला सूचना मिळेल.',
      );
  String get trackThisComplaint => _p('Track this complaint', 'इस शिकायत की स्थिति देखें', 'या तक्रारीची स्थिती पाहा');

  // Detail
  String get overdueNote => _p(
        'This is taking longer than the target. The office has been alerted.',
        'इसमें लक्ष्य से अधिक समय लग रहा है। कार्यालय को सूचित किया गया है।',
        'याला उद्दिष्टापेक्षा जास्त वेळ लागत आहे. कार्यालयाला कळवले आहे.',
      );
  String get officeResolutionNote => _p('What the office did', 'कार्यालय की कार्यवाही', 'कार्यालयाने केलेली कार्यवाही');
  String get noUpdatesYet => _p('No updates yet', 'अभी कोई अपडेट नहीं', 'अजून काही अपडेट नाही');
  String get byTheOffice => _p('by the office', 'कार्यालय द्वारा', 'कार्यालयाकडून');
  String get timelineCreated => _p(
        'Complaint submitted through the Jan Sampark app',
        'जनसंपर्क ऐप से शिकायत दर्ज की गई',
        'जनसंपर्क ॲपद्वारे तक्रार नोंदवली',
      );
  String timelineAssigned(String? department) => department == null || department.isEmpty
      ? _p(
          'Assigned to an officer for action.',
          'कार्रवाई के लिए अधिकारी को सौंपी गई।',
          'कार्यवाहीसाठी अधिकाऱ्याकडे सोपवली.',
        )
      : _p(
          // Department names often already contain the word ("Public Works Department",
          // "सार्वजनिक बांधकाम विभाग"); never say it twice.
          RegExp(r'\bdepartment\b', caseSensitive: false).hasMatch(department)
              ? 'Assigned to the $department for action.'
              : 'Assigned to the $department department for action.',
          department.endsWith('विभाग')
              ? 'कार्रवाई के लिए $department को सौंपी गई।'
              : 'कार्रवाई के लिए $department विभाग को सौंपी गई।',
          department.endsWith('विभाग')
              ? 'कार्यवाहीसाठी $departmentाकडे सोपवली.'
              : 'कार्यवाहीसाठी $department विभागाकडे सोपवली.',
        );
  String timelineType(String type) => switch (type) {
        'CREATED' => _p('Submitted', 'दर्ज', 'नोंदवली'),
        'ASSIGNED' => _p('Assigned', 'सौंपी गई', 'सोपवली'),
        'NOTE' => _p('Update from the office', 'कार्यालय से अपडेट', 'कार्यालयाकडून अपडेट'),
        'FEEDBACK' => _p('Your feedback', 'आपकी प्रतिक्रिया', 'आपला अभिप्राय'),
        _ => _p('Update', 'अपडेट', 'अपडेट'),
      };

  // Feedback
  String get rateResolution => _p('How was the resolution?', 'निपटारा कैसा रहा?', 'निपटारा कसा वाटला?');
  String get rateResolutionHint => _p(
        'Your rating closes the complaint. A low rating is sent to the office for follow-up.',
        'आपकी रेटिंग से शिकायत बंद होगी। कम रेटिंग पर कार्यालय दोबारा देखेगा।',
        'आपल्या रेटिंगने तक्रार बंद होईल. कमी रेटिंग असल्यास कार्यालय पुन्हा पाहील.',
      );
  String ratingWord(int n) => switch (n) {
        1 => _p('Very poor', 'बहुत खराब', 'खूप वाईट'),
        2 => _p('Poor', 'खराब', 'वाईट'),
        3 => _p('Okay', 'ठीक', 'ठीक'),
        4 => _p('Good', 'अच्छा', 'चांगले'),
        _ => _p('Very good', 'बहुत अच्छा', 'खूप चांगले'),
      };
  String get feedbackCommentHint => _p('Anything to add', 'कुछ और कहना हो तो', 'आणखी काही सांगायचे असल्यास');
  String get sendFeedback => _p('Send feedback', 'प्रतिक्रिया भेजें', 'अभिप्राय पाठवा');
  String get thanksForFeedback => _p('Thank you for your feedback', 'आपकी प्रतिक्रिया के लिए धन्यवाद', 'अभिप्रायाबद्दल धन्यवाद');
  String get yourRating => _p('Your rating', 'आपकी रेटिंग', 'आपले रेटिंग');

  // Track
  String get trackComplaint => _p('Track a complaint', 'शिकायत की स्थिति', 'तक्रारीची स्थिती');
  String get trackIntro => _p(
        'Enter the docket number from your receipt or SMS.',
        'रसीद या SMS में मिला डॉकेट क्रमांक डालें।',
        'पावती किंवा SMS मधील डॉकेट क्रमांक टाका.',
      );
  String get trackOwnOnly => _p(
        'Only complaints filed from your account can be opened here. For others, call the office helpline.',
        'यहाँ केवल आपके खाते से दर्ज शिकायतें खुलती हैं। अन्य के लिए कार्यालय की हेल्पलाइन पर कॉल करें।',
        'इथे फक्त आपल्या खात्यातून नोंदवलेल्या तक्रारी उघडतात. इतरांसाठी कार्यालयाच्या हेल्पलाईनवर कॉल करा.',
      );
}
