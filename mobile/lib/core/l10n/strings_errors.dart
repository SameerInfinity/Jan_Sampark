part of 'strings.dart';

/// Error text. The server writes messages in English only, so the app maps
/// each error `code` to its own wording in all three languages and falls back
/// to the server message (English) or a generic line (Hindi, Marathi).
extension ErrorStrings on S {
  String errorText(Object error) {
    if (error is! ApiException) return _somethingWrong;
    final known = _codeText(error);
    if (known != null) return known;
    if (lang == AppLang.en && error.message.isNotEmpty) return error.message;
    final status = error.status ?? 0;
    if (status >= 500) return _serverDown;
    return _somethingWrong;
  }

  /// A field message from the server, in English; Hindi and Marathi users get
  /// a short prompt to check the field.
  String serverFieldError(String message) => lang == AppLang.en && message.isNotEmpty
      ? message
      : _p('Please check this', 'कृपया इसे जाँचें', 'कृपया हे तपासा');

  String get _somethingWrong => _p(
        'Something went wrong. Please try again.',
        'कुछ गड़बड़ हुई। कृपया फिर से कोशिश करें।',
        'काहीतरी चुकले. कृपया पुन्हा प्रयत्न करा.',
      );

  String get _serverDown => _p(
        'The server is having trouble. Please try again in a while.',
        'सर्वर में दिक्कत है। कृपया थोड़ी देर बाद कोशिश करें।',
        'सर्व्हरमध्ये अडचण आहे. कृपया थोड्या वेळाने प्रयत्न करा.',
      );

  String? _codeText(ApiException e) {
    switch (e.code) {
      case 'NETWORK':
        return _p(
          'No connection to the server. Check your internet and try again.',
          'सर्वर से संपर्क नहीं हो पाया। इंटरनेट जाँचकर फिर कोशिश करें।',
          'सर्व्हरशी संपर्क झाला नाही. इंटरनेट तपासून पुन्हा प्रयत्न करा.',
        );
      case 'TIMEOUT':
        return _p(
          'The server took too long to reply. Please try again.',
          'सर्वर ने जवाब देने में बहुत देर लगाई। कृपया फिर कोशिश करें।',
          'सर्व्हरने उत्तर द्यायला खूप वेळ घेतला. कृपया पुन्हा प्रयत्न करा.',
        );
      case 'CANCELLED':
        return _p('Cancelled', 'रद्द किया गया', 'रद्द केले');
      case 'BAD_RESPONSE':
      case 'INTERNAL_ERROR':
        return _serverDown;
      case 'UNAUTHORIZED':
      case 'SESSION_EXPIRED':
      case 'TOKEN_EXPIRED':
      case 'INVALID_TOKEN':
      case 'INVALID_REFRESH_TOKEN':
      case 'REFRESH_TOKEN_REUSED':
        return _p(
          'Your session has ended. Please sign in again.',
          'आपका सत्र समाप्त हो गया। कृपया फिर से साइन इन करें।',
          'आपले सत्र संपले. कृपया पुन्हा साइन इन करा.',
        );
      case 'FORBIDDEN':
        return _p(
          'This is not available for your account.',
          'यह आपके खाते के लिए उपलब्ध नहीं है।',
          'हे आपल्या खात्यासाठी उपलब्ध नाही.',
        );
      case 'NOT_FOUND':
      case 'ROUTE_NOT_FOUND':
        return _p(
          'This could not be found. It may have been removed.',
          'यह नहीं मिला। हो सकता है इसे हटा दिया गया हो।',
          'हे सापडले नाही. कदाचित ते काढून टाकले असेल.',
        );
      case 'TOO_MANY_REQUESTS':
        return _p(
          'Too many attempts. Please wait a few minutes.',
          'बहुत अधिक प्रयास। कृपया कुछ मिनट रुकें।',
          'खूप जास्त प्रयत्न झाले. कृपया काही मिनिटे थांबा.',
        );
      case 'VALIDATION_ERROR':
        return errFixFields;

      // Sign in and registration
      case 'OTP_RESEND_TOO_SOON':
        final wait = RegExp(r'\d+').firstMatch(e.message)?.group(0);
        if (wait == null) {
          return _p(
            'Please wait a little before asking for another code.',
            'नया कोड माँगने से पहले कृपया थोड़ा रुकें।',
            'नवीन कोड मागण्यापूर्वी कृपया थोडे थांबा.',
          );
        }
        return _p(
          'Please wait $wait seconds before asking for another code.',
          'नया कोड माँगने से पहले कृपया $wait सेकंड रुकें।',
          'नवीन कोड मागण्यापूर्वी कृपया $wait सेकंद थांबा.',
        );
      case 'OTP_HOURLY_LIMIT':
        return _p(
          'Too many codes for this number. Try again in an hour.',
          'इस नंबर के लिए बहुत अधिक कोड माँगे गए। एक घंटे बाद कोशिश करें।',
          'या क्रमांकासाठी खूप कोड मागितले. एक तासाने पुन्हा प्रयत्न करा.',
        );
      case 'OTP_EXPIRED':
        return _p(
          'This code has expired. Ask for a new one.',
          'इस कोड की समय-सीमा खत्म हो गई। नया कोड माँगें।',
          'या कोडची मुदत संपली. नवीन कोड मागवा.',
        );
      case 'OTP_LOCKED':
        return _p(
          'Too many wrong attempts. Ask for a new code.',
          'बहुत अधिक गलत प्रयास। नया कोड माँगें।',
          'खूप चुकीचे प्रयत्न झाले. नवीन कोड मागवा.',
        );
      case 'OTP_INVALID':
        return errCodeWrong;
      case 'USE_STAFF_LOGIN':
        return _p(
          'This number belongs to an office account. Sign in on the office dashboard.',
          'यह नंबर कार्यालय खाते का है। कार्यालय डैशबोर्ड पर साइन इन करें।',
          'हा क्रमांक कार्यालयीन खात्याचा आहे. कार्यालयाच्या डॅशबोर्डवर साइन इन करा.',
        );
      case 'ACCOUNT_DISABLED':
        return _p(
          'This account has been disabled. Contact the office.',
          'यह खाता बंद कर दिया गया है। कार्यालय से संपर्क करें।',
          'हे खाते बंद केले आहे. कार्यालयाशी संपर्क साधा.',
        );
      case 'ACCOUNT_NOT_FOUND':
        return _p(
          'This account no longer exists. Please sign in again.',
          'यह खाता अब मौजूद नहीं है। कृपया फिर से साइन इन करें।',
          'हे खाते आता अस्तित्वात नाही. कृपया पुन्हा साइन इन करा.',
        );
      case 'ACCOUNT_EXISTS':
        return _p(
          'An account with this number already exists. Please sign in.',
          'इस नंबर से खाता पहले से है। कृपया साइन इन करें।',
          'या क्रमांकाचे खाते आधीच आहे. कृपया साइन इन करा.',
        );
      case 'REGISTRATION_EXPIRED':
        return _p(
          'This sign-up took too long. Please verify your number again.',
          'पंजीकरण में बहुत समय लगा। कृपया नंबर फिर से सत्यापित करें।',
          'नोंदणीला खूप वेळ लागला. कृपया क्रमांक पुन्हा पडताळा.',
        );
      case 'PHONE_TAKEN':
        return _p(
          'This number is already linked to another account.',
          'यह नंबर पहले से किसी अन्य खाते से जुड़ा है।',
          'हा क्रमांक आधीच दुसऱ्या खात्याशी जोडलेला आहे.',
        );
      case 'INVALID_LOCALITY':
        return errLocalityRequired;
      case 'NOT_A_CITIZEN':
        return _p(
          'Office accounts cannot use this.',
          'कार्यालय खाते इसका उपयोग नहीं कर सकते।',
          'कार्यालयीन खात्यांना हे वापरता येत नाही.',
        );

      // Complaints
      case 'COMPLAINT_DAILY_LIMIT':
        return _p(
          'You have reached today’s limit for new complaints. Please try again tomorrow.',
          'आज की नई शिकायतों की सीमा पूरी हो गई। कृपया कल फिर कोशिश करें।',
          'आजच्या नवीन तक्रारींची मर्यादा पूर्ण झाली. कृपया उद्या पुन्हा प्रयत्न करा.',
        );
      case 'LOCALITY_REQUIRED':
        return errLocalityRequired;
      case 'INVALID_CATEGORY':
        return errCategoryRequired;
      case 'INVALID_ATTACHMENTS':
      case 'INVALID_IMAGE':
        return _p(
          'One of the photos could not be used. Remove it and add it again.',
          'एक फ़ोटो का उपयोग नहीं हो सका। उसे हटाकर फिर से जोड़ें।',
          'एक फोटो वापरता आला नाही. तो काढून पुन्हा जोडा.',
        );
      case 'NOT_RESOLVED':
        return _p(
          'Feedback can be given once the complaint is resolved.',
          'शिकायत का निपटारा होने के बाद ही प्रतिक्रिया दी जा सकती है।',
          'तक्रार निकाली निघाल्यावरच अभिप्राय देता येतो.',
        );
      case 'FEEDBACK_EXISTS':
        return _p(
          'You have already rated this complaint.',
          'आप इस शिकायत को पहले ही रेट कर चुके हैं।',
          'आपण या तक्रारीला आधीच रेटिंग दिले आहे.',
        );

      // Events
      case 'REGISTRATION_CLOSED':
        return registrationClosed;
      case 'ALREADY_REGISTERED':
        return _p(
          'You are already registered for this event.',
          'आप इस कार्यक्रम के लिए पहले से पंजीकृत हैं।',
          'आपली या कार्यक्रमासाठी आधीच नोंदणी झाली आहे.',
        );
      case 'EVENT_FULL':
        return _p(
          'Not enough seats left for that many people.',
          'इतने लोगों के लिए स्थान नहीं बचे हैं।',
          'इतक्या लोकांसाठी जागा शिल्लक नाहीत.',
        );

      // Appointments
      case 'DATE_IN_PAST':
        return _p('Choose today or a later day.', 'आज या आगे का दिन चुनें।', 'आजचा किंवा पुढचा दिवस निवडा.');
      case 'TOO_MANY_ACTIVE':
        return _p(
          'You already have 3 pending requests. Wait for the office to reply or cancel one.',
          'आपके 3 अनुरोध पहले से लंबित हैं। कार्यालय के उत्तर की प्रतीक्षा करें या एक रद्द करें।',
          'आपल्या 3 विनंत्या आधीच प्रलंबित आहेत. कार्यालयाच्या उत्तराची वाट पाहा किंवा एक रद्द करा.',
        );
      case 'INVALID_COMPLAINT':
        return _p('Choose one of your complaints.', 'अपनी कोई शिकायत चुनें।', 'आपली एखादी तक्रार निवडा.');
      case 'INVALID_SLOT':
        return _p(
          'That time is no longer available. Please pick another.',
          'वह समय अब उपलब्ध नहीं है। कृपया दूसरा चुनें।',
          'ती वेळ आता उपलब्ध नाही. कृपया दुसरी निवडा.',
        );
      case 'SLOT_FULL':
        return _p(
          'That time just filled up. Please pick another.',
          'वह समय अभी-अभी भर गया। कृपया दूसरा चुनें।',
          'ती वेळ आत्ताच भरली. कृपया दुसरी निवडा.',
        );
      case 'CANNOT_CANCEL':
        return _p(
          'This can no longer be cancelled.',
          'इसे अब रद्द नहीं किया जा सकता।',
          'हे आता रद्द करता येणार नाही.',
        );

      // Internships
      case 'APPLICATIONS_CLOSED':
        return applicationsClosed;
      case 'PROFILE_INCOMPLETE':
        return _p(
          'Add your student details first.',
          'पहले अपना छात्र विवरण जोड़ें।',
          'आधी आपली विद्यार्थी माहिती भरा.',
        );
      case 'INVALID_RESUME':
        return _p(
          'Upload your resume again as a PDF.',
          'अपना बायोडाटा फिर से PDF में अपलोड करें।',
          'आपला बायोडेटा पुन्हा PDF स्वरूपात अपलोड करा.',
        );
      case 'ALREADY_APPLIED':
        return _p(
          'You have already applied for this internship.',
          'आप इस इंटर्नशिप के लिए पहले ही आवेदन कर चुके हैं।',
          'आपण या इंटर्नशिपसाठी आधीच अर्ज केला आहे.',
        );
      case 'CANNOT_WITHDRAW':
        return _p(
          'This application can no longer be withdrawn.',
          'यह आवेदन अब वापस नहीं लिया जा सकता।',
          'हा अर्ज आता मागे घेता येणार नाही.',
        );
      case 'NO_PENDING_OFFER':
        return _p(
          'There is no placement offer waiting for a reply.',
          'उत्तर के लिए कोई प्लेसमेंट प्रस्ताव लंबित नहीं है।',
          'उत्तरासाठी कोणताही नियुक्ती प्रस्ताव प्रलंबित नाही.',
        );

      // Files
      case 'UNSUPPORTED_FILE_TYPE':
        return _p(
          'This file type is not accepted. Use a photo (JPG, PNG) or a PDF.',
          'यह फ़ाइल प्रकार स्वीकार्य नहीं है। फ़ोटो (JPG, PNG) या PDF उपयोग करें।',
          'हा फाईल प्रकार स्वीकारला जात नाही. फोटो (JPG, PNG) किंवा PDF वापरा.',
        );
      case 'FILE_TOO_LARGE':
        return _p(
          'This file is too large. Files must be smaller than 10 MB.',
          'यह फ़ाइल बहुत बड़ी है। फ़ाइल 10 MB से छोटी होनी चाहिए।',
          'ही फाईल खूप मोठी आहे. फाईल 10 MB पेक्षा लहान असावी.',
        );
      case 'UPLOAD_ERROR':
      case 'FILE_REQUIRED':
        return _p(
          'The file could not be uploaded. Please try again.',
          'फ़ाइल अपलोड नहीं हो सकी। कृपया फिर कोशिश करें।',
          'फाईल अपलोड झाली नाही. कृपया पुन्हा प्रयत्न करा.',
        );
      case 'LINK_EXPIRED':
        return _p(
          'This link has expired. Go back and open it again.',
          'इस लिंक की समय-सीमा समाप्त हो गई। वापस जाकर फिर से खोलें।',
          'या लिंकची मुदत संपली. मागे जाऊन पुन्हा उघडा.',
        );
      case 'DUPLICATE':
        return _p('This already exists.', 'यह पहले से मौजूद है।', 'हे आधीच अस्तित्वात आहे.');
    }
    return null;
  }

  // Form validation, written by the app.
  String get errPhoneInvalid => _p(
        'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.',
        '6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का मोबाइल नंबर डालें।',
        '6, 7, 8 किंवा 9 ने सुरू होणारा 10 अंकी मोबाईल क्रमांक टाका.',
      );
  String get errCodeIncomplete => _p('Enter all 6 digits.', 'सभी 6 अंक डालें।', 'सर्व 6 अंक टाका.');
  String get errCodeWrong => _p(
        'That code is not right. Check the SMS and try again.',
        'यह कोड सही नहीं है। SMS देखकर फिर कोशिश करें।',
        'हा कोड बरोबर नाही. SMS पाहून पुन्हा प्रयत्न करा.',
      );
  String errCodeWrongLeft(int left) => left <= 0
      ? _p(
          'That code is not right. Ask for a new code.',
          'यह कोड सही नहीं है। नया कोड माँगें।',
          'हा कोड बरोबर नाही. नवीन कोड मागवा.',
        )
      : _p(
          left == 1 ? 'That code is not right. 1 attempt left.' : 'That code is not right. $left attempts left.',
          'यह कोड सही नहीं है। $left प्रयास बाकी।',
          'हा कोड बरोबर नाही. $left प्रयत्न शिल्लक.',
        );
  String get errNameLength => _p('Enter your full name.', 'अपना पूरा नाम लिखें।', 'आपले पूर्ण नाव लिहा.');
  String get errLocalityRequired => _p('Choose a village or ward.', 'गाँव या वार्ड चुनें।', 'गाव किंवा प्रभाग निवडा.');
  String get errAddressLength => _p(
        'Enter an address of at least 5 characters.',
        'कम से कम 5 अक्षरों का पता लिखें।',
        'किमान 5 अक्षरांचा पत्ता लिहा.',
      );
  String get errPincode => _p('Enter a 6-digit PIN code.', '6 अंकों का पिन कोड डालें।', '6 अंकी पिन कोड टाका.');
  String get errEmail => _p('Enter a valid email address.', 'सही ईमेल पता डालें।', 'योग्य ईमेल पत्ता टाका.');
  String get errRequired => _p('This is required.', 'यह आवश्यक है।', 'हे आवश्यक आहे.');
  String get errGradYear => _p(
        'Enter a year between 2000 and 2040.',
        '2000 और 2040 के बीच का वर्ष डालें।',
        '2000 ते 2040 मधील वर्ष टाका.',
      );
  String get errConsent => _p(
        'Please agree to the privacy notice to continue.',
        'आगे बढ़ने के लिए कृपया गोपनीयता सूचना से सहमति दें।',
        'पुढे जाण्यासाठी कृपया गोपनीयता सूचनेस संमती द्या.',
      );
  String get errFixFields => _p(
        'Please fix the highlighted fields.',
        'कृपया चिह्नित जानकारी ठीक करें।',
        'कृपया दाखवलेली माहिती दुरुस्त करा.',
      );
  String get errCategoryRequired => _p('Choose what the problem is about.', 'समस्या का प्रकार चुनें।', 'समस्येचा प्रकार निवडा.');
  String get errTitleLength => _p(
        'Write a title of 5 to 150 characters.',
        '5 से 150 अक्षरों का शीर्षक लिखें।',
        '5 ते 150 अक्षरांचे शीर्षक लिहा.',
      );
  String get errDescriptionLength => _p(
        'Describe the problem in at least 20 characters.',
        'समस्या कम से कम 20 अक्षरों में बताएँ।',
        'समस्या किमान 20 अक्षरांत सांगा.',
      );
  String get errPhotoFailed => _p(
        'A photo did not upload. Remove it or try again.',
        'एक फ़ोटो अपलोड नहीं हुई। उसे हटाएँ या फिर कोशिश करें।',
        'एक फोटो अपलोड झाला नाही. तो काढा किंवा पुन्हा प्रयत्न करा.',
      );
  String get errDocketFormat => _p(
        'Enter the docket number as printed, for example GRV-2026-000123.',
        'डॉकेट क्रमांक रसीद के अनुसार डालें, जैसे GRV-2026-000123।',
        'डॉकेट क्रमांक पावतीप्रमाणे टाका, उदा. GRV-2026-000123.',
      );
  String get errDocketNotFound => _p(
        'No complaint with this number was found in your account.',
        'आपके खाते में इस क्रमांक की कोई शिकायत नहीं मिली।',
        'आपल्या खात्यात या क्रमांकाची तक्रार सापडली नाही.',
      );
  String get errChooseRating => _p('Choose a rating first.', 'पहले रेटिंग चुनें।', 'आधी रेटिंग निवडा.');
  String get errChooseReason => _p('Choose a reason.', 'कारण चुनें।', 'कारण निवडा.');
  String get errChooseSlot => _p('Choose a time.', 'समय चुनें।', 'वेळ निवडा.');
  String get errChooseDate => _p('Choose a day.', 'दिन चुनें।', 'दिवस निवडा.');
  String get errPurposeLength => _p(
        'Describe the purpose in at least 10 characters.',
        'उद्देश्य कम से कम 10 अक्षरों में बताएँ।',
        'उद्देश किमान 10 अक्षरांत सांगा.',
      );
  String get errUrl => _p(
        'Enter a full link starting with https://',
        'https:// से शुरू होने वाला पूरा लिंक डालें',
        'https:// ने सुरू होणारी पूर्ण लिंक टाका',
      );
  String get errTooLong => _p('This is too long.', 'यह बहुत लंबा है।', 'हे खूप मोठे आहे.');
}
