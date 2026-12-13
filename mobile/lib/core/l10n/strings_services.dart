part of 'strings.dart';

/// Schemes, announcements, events and appointments.
extension ServiceStrings on S {
  // Schemes
  String get schemes => _p('Government schemes', 'सरकारी योजनाएँ', 'शासकीय योजना');
  String get scheme => _p('Scheme', 'योजना', 'योजना');
  String get searchSchemes => _p('Search schemes', 'योजना खोजें', 'योजना शोधा');
  String get allLevels => _p('All', 'सभी', 'सर्व');
  String get allCategories => _p('All categories', 'सभी श्रेणियाँ', 'सर्व प्रकार');
  String get noSchemesFound => _p('No schemes found', 'कोई योजना नहीं मिली', 'एकही योजना सापडली नाही');
  String get noSchemesFoundHint => _p(
        'Try another word or clear the filters.',
        'कोई दूसरा शब्द आज़माएँ या फ़िल्टर हटाएँ।',
        'दुसरा शब्द वापरून पाहा किंवा फिल्टर काढा.',
      );
  String get aboutScheme => _p('About the scheme', 'योजना के बारे में', 'योजनेविषयी');
  String get whoCanApply => _p('Who can apply', 'कौन आवेदन कर सकता है', 'कोण अर्ज करू शकतो');
  String get documentsNeeded => _p('Documents needed', 'आवश्यक दस्तावेज़', 'लागणारी कागदपत्रे');
  String get howToApply => _p('How to apply', 'आवेदन कैसे करें', 'अर्ज कसा करावा');
  String lastVerified(String date) => _p(
        'Details last checked by the office on $date',
        'कार्यालय द्वारा जानकारी की अंतिम जाँच: $date',
        'कार्यालयाने माहिती शेवटची तपासली: $date',
      );
  String get openOfficialSite => _p('Open official website', 'आधिकारिक वेबसाइट खोलें', 'अधिकृत संकेतस्थळ उघडा');

  // Announcements
  String get updates => _p('Updates', 'अपडेट', 'अपडेट');
  String get announcements => _p('Announcements', 'घोषणाएँ', 'घोषणा');
  String get announcement => _p('Announcement', 'घोषणा', 'घोषणा');
  String get noAnnouncements => _p('No announcements right now', 'अभी कोई घोषणा नहीं', 'सध्या कोणतीही घोषणा नाही');
  String onlyFor(String locality) => _p('For $locality only', 'केवल $locality के लिए', 'फक्त $locality साठी');
  String validUntil(String date) => _p('Valid until $date', '$date तक मान्य', '$date पर्यंत लागू');

  // Events
  String get events => _p('Events', 'कार्यक्रम', 'कार्यक्रम');
  String get event => _p('Event', 'कार्यक्रम', 'कार्यक्रम');
  String get noUpcomingEvents => _p('No upcoming events', 'कोई आगामी कार्यक्रम नहीं', 'आगामी कार्यक्रम नाहीत');
  String get noPastEvents => _p('No past events', 'कोई पिछला कार्यक्रम नहीं', 'मागील कार्यक्रम नाहीत');
  String get myRegistrations => _p('My event registrations', 'मेरे कार्यक्रम पंजीकरण', 'माझ्या कार्यक्रम नोंदण्या');
  String get noRegistrations => _p('No registrations yet', 'अभी कोई पंजीकरण नहीं', 'अजून नोंदणी नाही');
  String get noRegistrationsHint => _p(
        'Register for a meeting, camp or workshop from the Updates tab.',
        'अपडेट टैब से किसी सभा, शिविर या कार्यशाला के लिए पंजीकरण करें।',
        'अपडेट टॅबमधून सभा, शिबिर किंवा कार्यशाळेसाठी नोंदणी करा.',
      );
  String get eventCancelled => _p('Cancelled', 'रद्द', 'रद्द');
  String get eventCancelledNote => _p(
        'This event has been cancelled by the office.',
        'यह कार्यक्रम कार्यालय ने रद्द कर दिया है।',
        'हा कार्यक्रम कार्यालयाने रद्द केला आहे.',
      );
  String get eventFull => _p('All seats taken', 'सभी स्थान भर गए', 'सर्व जागा भरल्या');
  String get eventOver => _p('This event is over', 'यह कार्यक्रम समाप्त हो चुका है', 'हा कार्यक्रम संपला आहे');
  String seatsLeft(int n) => _p(
        n == 1 ? '1 seat left' : '$n seats left',
        '$n स्थान बाकी',
        '$n जागा शिल्लक',
      );
  String seatsTaken(int taken, int capacity) => _p(
        '$taken of $capacity taken',
        '$capacity में से $taken भरे',
        '$capacity पैकी $taken भरल्या',
      );
  String get seats => _p('Seats', 'स्थान', 'जागा');
  String get venue => _p('Venue', 'स्थान', 'ठिकाण');
  String get aboutEvent => _p('About the event', 'कार्यक्रम के बारे में', 'कार्यक्रमाविषयी');
  String get registerForEvent => _p('Register', 'पंजीकरण करें', 'नोंदणी करा');
  String get registerForEventHint => _p(
        'Registration helps the office arrange seating. Entry is free.',
        'पंजीकरण से कार्यालय को बैठने की व्यवस्था में मदद मिलती है। प्रवेश निःशुल्क है।',
        'नोंदणीमुळे कार्यालयाला बैठक व्यवस्था करता येते. प्रवेश विनामूल्य आहे.',
      );
  String get howManyPeople => _p('How many people', 'कितने लोग', 'किती जण');
  String get registeredForEvent => _p('You are registered', 'आपका पंजीकरण हो गया', 'आपली नोंदणी झाली');
  String get registeredHint => _p(
        'Show your phone number at the venue if asked.',
        'पूछे जाने पर स्थल पर अपना मोबाइल नंबर बताएँ।',
        'विचारल्यास ठिकाणी आपला मोबाईल क्रमांक सांगा.',
      );
  String get cancelRegistration => _p('Cancel registration', 'पंजीकरण रद्द करें', 'नोंदणी रद्द करा');
  String get cancelRegistrationTitle => _p('Cancel your registration?', 'पंजीकरण रद्द करें?', 'नोंदणी रद्द करायची?');
  String get cancelRegistrationBody => _p(
        'Your seat will be released for someone else.',
        'आपका स्थान किसी और को दे दिया जाएगा।',
        'आपली जागा दुसऱ्या कोणाला दिली जाईल.',
      );
  String get registrationCancelled => _p('Registration cancelled', 'पंजीकरण रद्द हुआ', 'नोंदणी रद्द झाली');
  String get registrationClosed => _p('Registration is closed', 'पंजीकरण बंद है', 'नोंदणी बंद आहे');
  String get eventRegistrationsLabel => _p('Event registrations', 'कार्यक्रम पंजीकरण', 'कार्यक्रम नोंदण्या');

  // Appointments (भेंट in Hindi, भेट in Marathi)
  String get appointments => _p('Appointments', 'भेंट', 'भेटी');
  String get appointment => _p('Appointment', 'भेंट', 'भेट');
  String get bookAppointment => _p('Meet the MLA', 'विधायक से भेंट', 'आमदारांची भेट');
  String get requestAppointment => _p('Request appointment', 'भेंट का अनुरोध', 'भेटीची विनंती');
  String get noAppointments => _p('No appointments', 'कोई भेंट नहीं', 'एकही भेट नाही');
  String get noAppointmentsHint => _p(
        'Request a meeting with the MLA or the office staff.',
        'विधायक या कार्यालय के कर्मचारियों से भेंट का अनुरोध करें।',
        'आमदार किंवा कार्यालयातील कर्मचाऱ्यांच्या भेटीची विनंती करा.',
      );
  String get appointmentIntro => _p(
        'The office will confirm the time or suggest another one.',
        'कार्यालय समय की पुष्टि करेगा या दूसरा समय सुझाएगा।',
        'कार्यालय वेळ निश्चित करेल किंवा दुसरी वेळ सुचवेल.',
      );
  String get reasonForVisit => _p('Reason for the visit', 'भेंट का कारण', 'भेटीचे कारण');
  String get whichComplaint => _p('Related complaint', 'संबंधित शिकायत', 'संबंधित तक्रार');
  String get linkComplaint => _p('Choose a complaint', 'शिकायत चुनें', 'तक्रार निवडा');
  String get when => _p('When', 'कब', 'केव्हा');
  String get pickSlot => _p('Pick a slot', 'समय चुनें', 'वेळ निवडा');
  String get suggestDate => _p('Suggest a day', 'दिन सुझाएँ', 'दिवस सुचवा');
  String get suggestDateHint => _p(
        'The office will reply with a time on or near this day.',
        'कार्यालय इस दिन या इसके आसपास का समय बताएगा।',
        'कार्यालय या दिवशी किंवा जवळपासची वेळ कळवेल.',
      );
  String get noSlots => _p(
        'No open slots right now. Suggest a day instead.',
        'अभी कोई समय खाली नहीं है। इसके बजाय दिन सुझाएँ।',
        'सध्या एकही वेळ रिकामी नाही. त्याऐवजी दिवस सुचवा.',
      );
  String get slotFull => _p('Full', 'भरा हुआ', 'भरली');
  String slotLeft(int n) => _p('$n left', '$n बाकी', '$n शिल्लक');
  String get purposeOfVisit => _p('Purpose of the visit', 'भेंट का उद्देश्य', 'भेटीचा उद्देश');
  String get purposeHint => _p(
        'What would you like to discuss',
        'आप किस विषय पर बात करना चाहते हैं',
        'आपल्याला कोणत्या विषयावर बोलायचे आहे',
      );
  String get sendRequest => _p('Send request', 'अनुरोध भेजें', 'विनंती पाठवा');
  String get appointmentNote => _p(
        'You can have up to 3 pending requests at a time.',
        'एक समय में अधिकतम 3 अनुरोध लंबित रह सकते हैं।',
        'एका वेळी जास्तीत जास्त 3 विनंत्या प्रलंबित राहू शकतात.',
      );
  String get appointmentRequested => _p('Request sent', 'अनुरोध भेजा गया', 'विनंती पाठवली');
  String get appointmentNumber => _p('Reference number', 'संदर्भ क्रमांक', 'संदर्भ क्रमांक');
  String preferredDay(String date) => _p(
        'Preferred day: $date',
        'पसंदीदा दिन: $date',
        'पसंतीचा दिवस: $date',
      );
  String get requestedOn => _p('Requested on', 'अनुरोध की तारीख', 'विनंतीची तारीख');
  String get noteFromOffice => _p('Note from the office', 'कार्यालय की टिप्पणी', 'कार्यालयाची टीप');
  String get relatedComplaint => _p('Related complaint', 'संबंधित शिकायत', 'संबंधित तक्रार');
  String get cancelAppointment => _p('Cancel appointment', 'भेंट रद्द करें', 'भेट रद्द करा');
  String get cancelAppointmentTitle => _p('Cancel this appointment?', 'यह भेंट रद्द करें?', 'ही भेट रद्द करायची?');
  String get cancelAppointmentBody => _p(
        'The office will be told that you are not coming.',
        'कार्यालय को सूचित कर दिया जाएगा कि आप नहीं आ रहे हैं।',
        'आपण येत नसल्याचे कार्यालयाला कळवले जाईल.',
      );
  String get appointmentCancelled => _p('Appointment cancelled', 'भेंट रद्द हुई', 'भेट रद्द झाली');
}
