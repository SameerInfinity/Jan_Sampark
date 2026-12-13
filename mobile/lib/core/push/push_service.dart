import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/account_api.dart';
import '../auth/app_user.dart';
import '../l10n/locale_controller.dart';
import '../utils/json.dart';

/// Push notifications through Firebase Cloud Messaging.
///
/// Firebase is optional: without `google-services.json` /
/// `GoogleService-Info.plist`, [initializeFirebase] fails quietly and every
/// method here becomes a no-op. The in-app notification list still works
/// because the server stores every notification.
class PushService {
  PushService(this._ref);

  final Ref _ref;

  static bool _firebaseReady = false;

  static bool get available => _firebaseReady;

  /// Called once from main() before runApp.
  static Future<bool> initializeFirebase() async {
    try {
      await Firebase.initializeApp().timeout(const Duration(seconds: 8));
      _firebaseReady = true;
    } catch (e) {
      debugPrint('Push notifications are off: Firebase is not configured ($e)');
      _firebaseReady = false;
    }
    return _firebaseReady;
  }

  static const String _topicsKey = 'push.topics';

  String? _token;
  StreamSubscription<String>? _tokenRefresh;
  bool _started = false;

  String get _platform => defaultTargetPlatform == TargetPlatform.iOS ? 'IOS' : 'ANDROID';

  /// Wires notification taps and foreground messages to the app.
  Future<void> start({
    required void Function(String route) openRoute,
    required void Function(String? title, String? body) onForeground,
  }) async {
    if (!_firebaseReady || _started) return;
    _started = true;
    try {
      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        final route = routeForNotification(message.data);
        if (route != null) openRoute(route);
      });
      FirebaseMessaging.onMessage.listen((message) {
        onForeground(message.notification?.title, message.notification?.body);
      });
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) {
        final route = routeForNotification(initial.data);
        if (route != null) openRoute(route);
      }
    } catch (e) {
      debugPrint('Push listeners could not start: $e');
    }
  }

  /// Registers this device for the user and subscribes to the broadcast
  /// topics the server publishes to (see backend `push.service.ts` and the
  /// announcement audiences): all, citizens, students, `locality_<id>`.
  Future<void> register(AppUser user) async {
    if (!_firebaseReady) return;
    try {
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission();
      final token = await messaging.getToken();
      if (token != null && token != _token) {
        await _ref.read(meApiProvider).registerDevice(token, _platform);
        _token = token;
      }
      _tokenRefresh ??= messaging.onTokenRefresh.listen((fresh) {
        _token = fresh;
        unawaited(_registerQuietly(fresh));
      });
      await _syncTopics(_topicsFor(user));
    } catch (e) {
      debugPrint('Push registration failed: $e');
    }
  }

  Future<void> _registerQuietly(String token) async {
    try {
      await _ref.read(meApiProvider).registerDevice(token, _platform);
    } catch (e) {
      debugPrint('Device token update failed: $e');
    }
  }

  Set<String> _topicsFor(AppUser user) {
    final locality = user.localityId;
    return <String>{
      'all',
      // Students see announcements for citizens too.
      'citizens',
      if (user.isStudent) 'students',
      if (locality != null) 'locality_$locality',
    };
  }

  Future<void> _syncTopics(Set<String> wanted) async {
    final prefs = _ref.read(sharedPrefsProvider);
    final previous = (prefs.getStringList(_topicsKey) ?? <String>[]).toSet();
    final messaging = FirebaseMessaging.instance;
    // Subscribing is idempotent, so every wanted topic is sent again; this
    // also covers a reinstall that restored old preferences.
    for (final topic in wanted) {
      await messaging.subscribeToTopic(topic);
    }
    for (final topic in previous.difference(wanted)) {
      await messaging.unsubscribeFromTopic(topic);
    }
    await prefs.setStringList(_topicsKey, wanted.toList());
  }

  /// Removes this device from the account. Needs a valid session.
  Future<void> unregister() async {
    if (!_firebaseReady) return;
    String? token = _token;
    try {
      token ??= await FirebaseMessaging.instance.getToken();
      if (token != null) await _ref.read(meApiProvider).unregisterDevice(token);
    } catch (e) {
      debugPrint('Device token removal failed: $e');
    }
    await forget();
  }

  /// Stops pushes to this device without calling the API.
  Future<void> forget() async {
    if (!_firebaseReady) return;
    try {
      await _syncTopics(<String>{});
      await FirebaseMessaging.instance.deleteToken();
    } catch (e) {
      debugPrint('Push reset failed: $e');
    }
    _token = null;
  }
}

final pushServiceProvider = Provider<PushService>((ref) => PushService(ref));

/// Maps a notification's `data` payload to a screen. Used for push taps and
/// for rows in the notification list.
String? routeForNotification(Map<String, dynamic> data) {
  final complaintId = strOrNull(data['complaintId']);
  if (complaintId != null) return '/complaints/$complaintId';
  final applicationId = strOrNull(data['applicationId']);
  if (applicationId != null) return '/applications/$applicationId';
  final appointmentId = strOrNull(data['appointmentId']);
  if (appointmentId != null) return '/appointments/$appointmentId';
  final eventId = strOrNull(data['eventId']);
  if (eventId != null) return '/events/$eventId';
  final announcementId = strOrNull(data['announcementId']);
  if (announcementId != null) return '/announcements/$announcementId';
  return null;
}
