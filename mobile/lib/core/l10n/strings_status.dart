part of 'strings.dart';

/// Labels for server enum values. Complaint, application and appointment
/// reason labels match the server's own catalogue (backend
/// `src/lib/messages.ts` and `appointments.routes.ts`) so a notification and
/// the screen it opens use the same words.
extension StatusStrings on S {
  String complaintStatus(String status) => switch (status) {
        'SUBMITTED' => _p('Submitted', 'दर्ज', 'नोंदवली'),
        'UNDER_REVIEW' => _p('Under review', 'समीक्षाधीन', 'पडताळणी सुरू'),
        'ASSIGNED' => _p('Assigned', 'सौंपी गई', 'सोपवली'),
        'IN_PROGRESS' => _p('In progress', 'कार्य प्रगति पर', 'काम सुरू'),
        'RESOLVED' => _p('Resolved', 'निराकरण हुआ', 'निकाली निघाली'),
        'CLOSED' => _p('Closed', 'बंद', 'बंद'),
        _ => status,
      };

  String complaintStatusHelp(String status) => switch (status) {
        'SUBMITTED' => _p('Waiting to be read by the office', 'कार्यालय द्वारा देखे जाने की प्रतीक्षा', 'कार्यालयाने पाहण्याची प्रतीक्षा'),
        'UNDER_REVIEW' => _p('The office is checking the details', 'कार्यालय विवरण जाँच रहा है', 'कार्यालय माहिती तपासत आहे'),
        'ASSIGNED' => _p('An officer has been given this work', 'यह काम एक अधिकारी को सौंपा गया है', 'हे काम एका अधिकाऱ्याकडे सोपवले आहे'),
        'IN_PROGRESS' => _p('Work has started on the ground', 'मौके पर काम शुरू हो गया है', 'प्रत्यक्ष काम सुरू झाले आहे'),
        'RESOLVED' => _p('The office has marked this as done', 'कार्यालय ने इसे पूरा बताया है', 'कार्यालयाने हे पूर्ण झाल्याचे नोंदवले आहे'),
        'CLOSED' => _p('This complaint is closed', 'यह शिकायत बंद है', 'ही तक्रार बंद आहे'),
        _ => '',
      };

  String applicationStatus(String status) => switch (status) {
        'APPLIED' => _p('Applied', 'आवेदन किया', 'अर्ज केला'),
        'UNDER_REVIEW' => _p('Under review', 'समीक्षाधीन', 'छाननी सुरू'),
        'SHORTLISTED' => _p('Shortlisted', 'शॉर्टलिस्ट', 'निवड यादीत'),
        'SELECTED' => _p('Selected', 'चयनित', 'निवड झाली'),
        'REJECTED' => _p('Not selected', 'चयन नहीं हुआ', 'निवड झाली नाही'),
        'COMPLETED' => _p('Completed', 'पूर्ण', 'पूर्ण'),
        'WITHDRAWN' => _p('Withdrawn', 'वापस लिया', 'मागे घेतला'),
        _ => status,
      };

  String applicationStatusHelp(String status) => switch (status) {
        'APPLIED' => _p(
            'Your application has reached the office.',
            'आपका आवेदन कार्यालय तक पहुँच गया है।',
            'आपला अर्ज कार्यालयात पोहोचला आहे.',
          ),
        'UNDER_REVIEW' => _p(
            'The internship team is reading applications.',
            'इंटर्नशिप टीम आवेदन देख रही है।',
            'इंटर्नशिप टीम अर्जांची छाननी करत आहे.',
          ),
        'SHORTLISTED' => _p(
            'You are on the shortlist. The office may call you.',
            'आप शॉर्टलिस्ट में हैं। कार्यालय आपको फ़ोन कर सकता है।',
            'आपले नाव निवड यादीत आहे. कार्यालय आपल्याला फोन करू शकते.',
          ),
        'SELECTED' => _p(
            'You have been selected. A placement offer will follow.',
            'आपका चयन हो गया है। जल्द ही प्लेसमेंट प्रस्ताव मिलेगा।',
            'आपली निवड झाली आहे. लवकरच नियुक्तीचा प्रस्ताव येईल.',
          ),
        'REJECTED' => _p(
            'You were not selected this time. You can apply to other internships.',
            'इस बार आपका चयन नहीं हुआ। आप अन्य इंटर्नशिप के लिए आवेदन कर सकते हैं।',
            'या वेळी आपली निवड झाली नाही. आपण इतर इंटर्नशिपसाठी अर्ज करू शकता.',
          ),
        'COMPLETED' => _p(
            'You have completed this internship.',
            'आपने यह इंटर्नशिप पूरी कर ली है।',
            'आपण ही इंटर्नशिप पूर्ण केली आहे.',
          ),
        'WITHDRAWN' => _p(
            'You withdrew this application.',
            'आपने यह आवेदन वापस ले लिया है।',
            'आपण हा अर्ज मागे घेतला आहे.',
          ),
        _ => '',
      };

  String placementStatus(String status) => switch (status) {
        'OFFERED' => _p('Offered', 'प्रस्ताव मिला', 'प्रस्ताव आला'),
        'CONFIRMED' => _p('Confirmed', 'पुष्टि हुई', 'निश्चित'),
        'DECLINED' => _p('Declined', 'अस्वीकार किया', 'नाकारली'),
        'ONGOING' => _p('Ongoing', 'जारी', 'सुरू'),
        'COMPLETED' => _p('Completed', 'पूर्ण', 'पूर्ण'),
        'CANCELLED' => _p('Cancelled', 'रद्द', 'रद्द'),
        _ => status,
      };

  String appointmentStatus(String status) => switch (status) {
        'REQUESTED' => _p('Requested', 'अनुरोध भेजा', 'विनंती केली'),
        'CONFIRMED' => _p('Confirmed', 'पुष्टि हुई', 'निश्चित'),
        'RESCHEDULED' => _p('Time changed', 'समय बदला', 'वेळ बदलली'),
        'REJECTED' => _p('Declined', 'अस्वीकार', 'नाकारली'),
        'CANCELLED' => _p('Cancelled', 'रद्द', 'रद्द'),
        'COMPLETED' => _p('Completed', 'संपन्न', 'पूर्ण'),
        _ => status,
      };

  String appointmentStatusHelp(String status) => switch (status) {
        'REQUESTED' => _p(
            'The office will confirm a time and notify you.',
            'कार्यालय समय तय करके आपको सूचित करेगा।',
            'कार्यालय वेळ निश्चित करून आपल्याला कळवेल.',
          ),
        'CONFIRMED' => _p(
            'Please arrive ten minutes early with your reference number.',
            'कृपया संदर्भ क्रमांक के साथ दस मिनट पहले पहुँचें।',
            'कृपया संदर्भ क्रमांकासह दहा मिनिटे आधी या.',
          ),
        'RESCHEDULED' => _p(
            'The office has moved this to the time shown above.',
            'कार्यालय ने इसे ऊपर दिए समय पर कर दिया है।',
            'कार्यालयाने ही भेट वर दिलेल्या वेळेवर हलवली आहे.',
          ),
        'REJECTED' => _p(
            'The office could not fit this in. You can request another time.',
            'कार्यालय यह भेंट तय नहीं कर सका। आप दूसरे समय का अनुरोध कर सकते हैं।',
            'कार्यालयाला ही भेट ठरवता आली नाही. आपण दुसऱ्या वेळेची विनंती करू शकता.',
          ),
        'CANCELLED' => _p('This appointment was cancelled.', 'यह भेंट रद्द हो गई।', 'ही भेट रद्द झाली.'),
        'COMPLETED' => _p('This meeting has taken place.', 'यह भेंट हो चुकी है।', 'ही भेट झाली आहे.'),
        _ => '',
      };

  String appointmentReason(String reason) => switch (reason) {
        'GRIEVANCE_FOLLOW_UP' => _p('Follow-up on a complaint', 'शिकायत पर अनुवर्ती', 'तक्रारीचा पाठपुरावा'),
        'PERSONAL_MEETING' => _p('Personal meeting', 'व्यक्तिगत भेंट', 'वैयक्तिक भेट'),
        'DELEGATION' => _p('Delegation / group meeting', 'प्रतिनिधिमंडल / समूह भेंट', 'शिष्टमंडळ / गट भेट'),
        'INVITATION' => _p('Invitation to an event', 'कार्यक्रम का निमंत्रण', 'कार्यक्रमाचे निमंत्रण'),
        'DOCUMENT_SUPPORT' => _p('Letter or document support', 'पत्र या दस्तावेज़ सहायता', 'पत्र किंवा कागदपत्र सहाय्य'),
        'OTHER' => _p('Other', 'अन्य', 'इतर'),
        _ => reason,
      };

  String registrationStatus(String status) => switch (status) {
        'REGISTERED' => _p('Registered', 'पंजीकृत', 'नोंदणी झाली'),
        'CANCELLED' => _p('Cancelled', 'रद्द', 'रद्द'),
        'ATTENDED' => _p('Attended', 'उपस्थित रहे', 'उपस्थित'),
        _ => status,
      };

  String eventType(String type) => switch (type) {
        'PUBLIC_MEETING' => _p('Public meeting', 'जनसभा', 'जाहीर सभा'),
        'JANATA_DARBAR' => _p('Janata Darbar', 'जनता दरबार', 'जनता दरबार'),
        'HEALTH_CAMP' => _p('Health camp', 'स्वास्थ्य शिविर', 'आरोग्य शिबिर'),
        'WORKSHOP' => _p('Workshop', 'कार्यशाला', 'कार्यशाळा'),
        'PROGRAM' => _p('Programme', 'कार्यक्रम', 'कार्यक्रम'),
        _ => _p('Event', 'कार्यक्रम', 'कार्यक्रम'),
      };

  String announcementType(String type) => switch (type) {
        'GENERAL' => _p('General', 'सामान्य', 'सर्वसाधारण'),
        'MEETING' => _p('Meeting', 'बैठक', 'बैठक'),
        'EVENT' => _p('Event', 'कार्यक्रम', 'कार्यक्रम'),
        'GRIEVANCE_UPDATE' => _p('Complaint update', 'शिकायत अपडेट', 'तक्रार अपडेट'),
        'INTERNSHIP' => _p('Internship', 'इंटर्नशिप', 'इंटर्नशिप'),
        'DEVELOPMENT' => _p('Development work', 'विकास कार्य', 'विकासकामे'),
        'PUBLIC_SERVICE' => _p('Public service', 'जनसेवा', 'लोकसेवा'),
        'NOTICE' => _p('Notice', 'सूचना', 'नोटीस'),
        _ => type,
      };

  String schemeLevel(String level) => switch (level) {
        'CENTRAL' => _p('Central', 'केंद्र', 'केंद्र'),
        'STATE' => _p('State', 'राज्य', 'राज्य'),
        'LOCAL' => _p('Local', 'स्थानीय', 'स्थानिक'),
        _ => level,
      };

  /// Scheme categories are free text on the server; the seeded ones are
  /// translated and anything else is shown as written.
  String schemeCategory(String name) => switch (name) {
        'Agriculture' => _p('Agriculture', 'कृषि', 'शेती'),
        'Education' => _p('Education', 'शिक्षा', 'शिक्षण'),
        'Employment' => _p('Employment', 'रोज़गार', 'रोजगार'),
        'Health' => _p('Health', 'स्वास्थ्य', 'आरोग्य'),
        'Housing' => _p('Housing', 'आवास', 'गृहनिर्माण'),
        'Social Welfare' => _p('Social welfare', 'समाज कल्याण', 'समाजकल्याण'),
        'Women & Child' => _p('Women and child', 'महिला एवं बाल', 'महिला व बालकल्याण'),
        _ => name,
      };

  String workMode(String mode) => switch (mode) {
        'ONSITE' => _p('At the office', 'कार्यालय में', 'कार्यालयात'),
        'REMOTE' => _p('Remote', 'घर से', 'घरून'),
        'HYBRID' => _p('Hybrid', 'मिश्रित', 'मिश्र'),
        _ => mode,
      };

  String genderLabel(String gender) => switch (gender) {
        'FEMALE' => _p('Female', 'महिला', 'स्त्री'),
        'MALE' => _p('Male', 'पुरुष', 'पुरुष'),
        'OTHER' => _p('Other', 'अन्य', 'इतर'),
        'UNDISCLOSED' => _p('Prefer not to say', 'बताना नहीं चाहते', 'सांगू इच्छित नाही'),
        _ => gender,
      };
}
