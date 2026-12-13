part of 'strings.dart';

/// Words used across the app: actions, tabs, shared labels and messages.
extension CommonStrings on S {
  // Brand
  String get tagline => _p(
        'Connecting citizens. Empowering students. Strengthening public service.',
        'नागरिकों से जुड़ाव। विद्यार्थियों का सशक्तिकरण। जनसेवा को मज़बूती।',
        'नागरिकांशी संवाद. विद्यार्थ्यांचे सक्षमीकरण. लोकसेवेचे बळकटीकरण.',
      );
  String get developedBy => _p(
        'Platform developed by NKSKILLEDGE Private Limited',
        'प्लेटफ़ॉर्म विकास: NKSKILLEDGE Private Limited',
        'प्लॅटफॉर्म विकास: NKSKILLEDGE Private Limited',
      );
  String versionLabel(String version) => _p('Version $version', 'संस्करण $version', 'आवृत्ती $version');

  // Tabs
  String get tabHome => _p('Home', 'होम', 'मुख्यपृष्ठ');
  String get tabComplaints => _p('Complaints', 'शिकायतें', 'तक्रारी');
  String get tabUpdates => _p('Updates', 'सूचनाएँ', 'घडामोडी');
  String get tabMe => _p('Me', 'मेरा खाता', 'माझे खाते');

  // Actions
  String get cancel => _p('Cancel', 'रद्द करें', 'रद्द करा');
  String get close => _p('Close', 'बंद करें', 'बंद करा');
  String get retry => _p('Try again', 'फिर से कोशिश करें', 'पुन्हा प्रयत्न करा');
  String get save => _p('Save', 'सहेजें', 'जतन करा');
  String get remove => _p('Remove', 'हटाएँ', 'काढून टाका');
  String get open => _p('Open', 'खोलें', 'उघडा');
  String get search => _p('Search', 'खोजें', 'शोधा');
  String get next => _p('Next', 'आगे', 'पुढे');
  String get skip => _p('Skip', 'छोड़ें', 'वगळा');
  String get continueLabel => _p('Continue', 'आगे बढ़ें', 'पुढे चला');
  String get getStarted => _p('Get started', 'शुरू करें', 'सुरू करा');
  String get seeAll => _p('See all', 'सभी देखें', 'सर्व पाहा');
  String get loadMore => _p('Load more', 'और देखें', 'आणखी पाहा');
  String get discard => _p('Discard', 'छोड़ दें', 'रद्द करा');
  String get track => _p('Track', 'स्थिति देखें', 'स्थिती पाहा');
  String get apply => _p('Apply', 'आवेदन करें', 'अर्ज करा');
  String get register => _p('Register', 'नाम दर्ज करें', 'नाव नोंदवा');
  String get more => _p('More', 'बढ़ाएँ', 'वाढवा');
  String get fewer => _p('Fewer', 'घटाएँ', 'कमी करा');
  String get copyNumber => _p('Copy number', 'क्रमांक कॉपी करें', 'क्रमांक कॉपी करा');
  String get copyCode => _p('Copy code', 'कोड कॉपी करें', 'कोड कॉपी करा');
  String get copied => _p('Copied', 'कॉपी हो गया', 'कॉपी झाले');
  String get backToHome => _p('Back to home', 'होम पर लौटें', 'मुख्यपृष्ठावर जा');

  // Shared labels
  String get optional => _p('Optional', 'वैकल्पिक', 'ऐच्छिक');
  String get filterAll => _p('All', 'सभी', 'सर्व');
  String get filterOpen => _p('Open', 'खुली', 'चालू');
  String get filterResolved => _p('Resolved', 'निपटाई गई', 'निकाली');
  String get upcoming => _p('Upcoming', 'आगामी', 'आगामी');
  String get past => _p('Past', 'पिछले', 'झालेले');
  String get date => _p('Date', 'तारीख', 'तारीख');
  String get time => _p('Time', 'समय', 'वेळ');
  String get place => _p('Place', 'स्थान', 'ठिकाण');
  String get people => _p('People', 'व्यक्ति', 'व्यक्ती');
  String get history => _p('History', 'इतिहास', 'इतिहास');
  String get update => _p('Update', 'अपडेट', 'अपडेट');
  String get department => _p('Department', 'विभाग', 'विभाग');
  String get category => _p('Category', 'श्रेणी', 'प्रकार');
  String get address => _p('Address', 'पता', 'पत्ता');
  String get email => _p('Email', 'ईमेल', 'ईमेल');
  String get language => _p('Language', 'भाषा', 'भाषा');
  String get villageOrWard => _p('Village or ward', 'गाँव या वार्ड', 'गाव किंवा प्रभाग');
  String get villages => _p('Villages', 'गाँव', 'गावे');
  String get wards => _p('Wards', 'वार्ड', 'प्रभाग');
  String get chooseLocality => _p('Choose village or ward', 'गाँव या वार्ड चुनें', 'गाव किंवा प्रभाग निवडा');
  String get chooseDate => _p('Choose a date', 'तारीख चुनें', 'तारीख निवडा');
  String get noMatches => _p('No matches', 'कोई मेल नहीं मिला', 'काहीही जुळले नाही');
  String get nothingHereYet => _p('Nothing here yet', 'अभी यहाँ कुछ नहीं है', 'इथे अजून काही नाही');
  String get commaSeparated =>
      _p('Separate with commas', 'अल्पविराम (,) से अलग करें', 'स्वल्पविरामाने (,) वेगळे करा');
  String get pageNotFound => _p('This page could not be found', 'यह पेज नहीं मिला', 'हे पान सापडले नाही');
  String get languageLaterHint => _p(
        'You can change this later in your profile.',
        'इसे बाद में अपनी प्रोफ़ाइल से बदल सकते हैं।',
        'हे नंतर आपल्या प्रोफाइलमधून बदलता येईल.',
      );

  // Files and links
  String get photoUnavailable =>
      _p('This photo could not be loaded', 'यह फ़ोटो लोड नहीं हो सकी', 'हा फोटो उघडता आला नाही');
  String get couldNotOpenLink => _p('Could not open the link', 'लिंक नहीं खुल सका', 'लिंक उघडता आली नाही');
  String get couldNotOpenFile => _p(
        'Could not open the file. Try again in a moment.',
        'फ़ाइल नहीं खुल सकी। थोड़ी देर में फिर कोशिश करें।',
        'फाइल उघडता आली नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.',
      );
  String get couldNotOpenFiles =>
      _p('Could not open your files', 'फ़ाइलें नहीं खुल सकीं', 'फाइल्स उघडता आल्या नाहीत');
  String get couldNotOpenPhotos => _p(
        'Could not open the camera or photos. Check the app’s permissions.',
        'कैमरा या फ़ोटो नहीं खुल सके। ऐप की अनुमतियाँ जाँचें।',
        'कॅमेरा किंवा फोटो उघडता आले नाहीत. ॲपच्या परवानग्या तपासा.',
      );
  String get couldNotSave => _p(
        'Could not save the file. Use “Copy all” instead.',
        'फ़ाइल सहेजी नहीं जा सकी। “सब कॉपी करें” का उपयोग करें।',
        'फाइल जतन करता आली नाही. “सर्व कॉपी करा” वापरा.',
      );
  String get pdfOnly => _p('PDF, up to 10 MB', 'PDF, अधिकतम 10 MB', 'PDF, जास्तीत जास्त 10 MB');

  // Counts
  String peopleCount(int n) => _p(
        n == 1 ? '1 person' : '$n people',
        '$n व्यक्ति',
        '$n व्यक्ती',
      );
  String stepOf(int step, int total) => _p('Step $step of $total', 'चरण $step / $total', 'टप्पा $step / $total');
  String yearN(int n) => _p(
        switch (n) {
          1 => '1st year',
          2 => '2nd year',
          3 => '3rd year',
          _ => '${n}th year',
        },
        'वर्ष $n',
        'वर्ष $n',
      );
  String weeks(int n) => _p(n == 1 ? '1 week' : '$n weeks', '$n सप्ताह', '$n आठवडे');
}
