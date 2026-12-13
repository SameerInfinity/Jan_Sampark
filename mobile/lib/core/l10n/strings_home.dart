part of 'strings.dart';

/// Home, notifications and the About screen.
extension HomeStrings on S {
  String greeting(String firstName) => firstName.isEmpty
      ? _p('Namaskar', 'नमस्कार', 'नमस्कार')
      : _p('Namaskar, $firstName', 'नमस्कार, $firstName', 'नमस्कार, $firstName');

  String get reportTitle => _p(
        'Something wrong in your area?',
        'आपके इलाके में कोई समस्या है?',
        'आपल्या भागात काही समस्या आहे?',
      );
  String get reportBody => _p(
        'Roads, water, electricity, garbage, drainage. Tell the office with a photo.',
        'सड़क, पानी, बिजली, कचरा, नाली। फ़ोटो के साथ कार्यालय को बताएँ।',
        'रस्ते, पाणी, वीज, कचरा, गटार. फोटोसह कार्यालयाला कळवा.',
      );
  String get fileComplaint => _p('File a complaint', 'शिकायत दर्ज करें', 'तक्रार नोंदवा');
  String get trackByDocket => _p('Track by docket number', 'डॉकेट क्रमांक से स्थिति देखें', 'डॉकेट क्रमांकाने स्थिती पाहा');

  String get openComplaints => _p('Open complaints', 'खुली शिकायतें', 'चालू तक्रारी');
  String get resolvedComplaints => _p('Resolved', 'निपटाई गई', 'निकाली निघालेल्या');
  String get activeAppointments => _p('Appointments', 'भेंट अनुरोध', 'भेटी');
  String get activeApplications => _p('Applications', 'आवेदन', 'अर्ज');
  String get eventsRegistered => _p('Events', 'कार्यक्रम', 'कार्यक्रम');

  String get latestAnnouncements => _p('From the office', 'कार्यालय की सूचनाएँ', 'कार्यालयाच्या सूचना');
  String get upcomingEvents => _p('Upcoming events', 'आगामी कार्यक्रम', 'आगामी कार्यक्रम');
  String get contactOffice => _p('Contact the office', 'कार्यालय से संपर्क', 'कार्यालयाशी संपर्क');

  // Notifications
  String get notifications => _p('Notifications', 'सूचनाएँ', 'सूचना');
  String get markAllRead => _p('Mark all read', 'सभी पढ़ी हुई करें', 'सर्व वाचल्या');
  String get noNotifications => _p('No notifications', 'कोई सूचना नहीं', 'कोणतीही सूचना नाही');
  String get noNotificationsHint => _p(
        'Updates on your complaints, appointments and applications will appear here.',
        'आपकी शिकायतों, भेंट और आवेदनों की जानकारी यहाँ दिखेगी।',
        'आपल्या तक्रारी, भेटी आणि अर्जांविषयीच्या सूचना इथे दिसतील.',
      );

  // About
  String get aboutBody => _p(
        'Jan Sampark is the public service desk of the MLA office. Citizens can raise grievances and follow them to resolution, request meetings, register for events and find government schemes. Students can apply for internships with the office and receive verifiable certificates.',
        'जनसंपर्क विधायक कार्यालय की जनसेवा खिड़की है। नागरिक शिकायत दर्ज कर उसके निपटारे तक स्थिति देख सकते हैं, भेंट का समय माँग सकते हैं, कार्यक्रमों में नाम दर्ज कर सकते हैं और सरकारी योजनाएँ खोज सकते हैं। विद्यार्थी कार्यालय में इंटर्नशिप के लिए आवेदन कर सत्यापित होने योग्य प्रमाणपत्र पा सकते हैं।',
        'जनसंपर्क ही आमदार कार्यालयाची लोकसेवा खिडकी आहे. नागरिक तक्रार नोंदवून ती निकाली निघेपर्यंत स्थिती पाहू शकतात, भेटीची वेळ मागू शकतात, कार्यक्रमांसाठी नाव नोंदवू शकतात आणि सरकारी योजना शोधू शकतात. विद्यार्थी कार्यालयातील इंटर्नशिपसाठी अर्ज करून पडताळता येणारे प्रमाणपत्र मिळवू शकतात.',
      );
  String get officeHours => _p('Office hours', 'कार्यालय का समय', 'कार्यालयीन वेळ');
  String get callHelpline => _p('Call the helpline', 'हेल्पलाइन पर कॉल करें', 'हेल्पलाईनवर कॉल करा');
  String get whatsapp => _p('WhatsApp', 'व्हाट्सऐप', 'व्हॉट्सॲप');
  String get emailOffice => _p('Email the office', 'कार्यालय को ईमेल करें', 'कार्यालयाला ईमेल करा');
  String get website => _p('Website', 'वेबसाइट', 'संकेतस्थळ');
  String get officeDetailsUnavailable => _p(
        'Office details could not be loaded. Check your connection.',
        'कार्यालय की जानकारी लोड नहीं हो सकी। इंटरनेट जाँचें।',
        'कार्यालयाची माहिती मिळाली नाही. इंटरनेट तपासा.',
      );
  String get projectNote => _p(
        'Built as an industry internship project with NKSKILLEDGE Private Limited.',
        'NKSKILLEDGE Private Limited के साथ उद्योग इंटर्नशिप परियोजना के रूप में निर्मित।',
        'NKSKILLEDGE Private Limited सोबत उद्योग इंटर्नशिप प्रकल्प म्हणून विकसित.',
      );
}
