import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tsfs/notifications/notification_bell.dart';
import 'package:tsfs/notifications/unread_service.dart';

/// Key under which the login screen stores the JWT access token.
const accessTokenPrefsKey = 'accessToken';

Future<String?> _tokenFromPrefs() async {
  final prefs = await SharedPreferences.getInstance();
  return prefs.getString(accessTokenPrefsKey);
}

class HomeScreen extends StatefulWidget {
  /// [unreadService] can be injected for tests. By default the service reads
  /// the access token from shared_preferences and is disposed with the screen.
  const HomeScreen({super.key, this.unreadService});

  final UnreadService? unreadService;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late final UnreadService _service;
  late final bool _ownsService;

  @override
  void initState() {
    super.initState();
    _ownsService = widget.unreadService == null;
    _service =
        widget.unreadService ?? UnreadService(accessToken: _tokenFromPrefs);
  }

  @override
  void dispose() {
    if (_ownsService) _service.dispose();
    super.dispose();
  }

  void _showUnread() {
    showModalBottomSheet<void>(
      context: context,
      builder: (_) => _UnreadMessagesSheet(service: _service),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Home'),
        actions: [
          NotificationBell(service: _service, onPressed: _showUnread),
        ],
      ),
      body: const Center(child: Text('Hello')),
    );
  }
}

class _UnreadMessagesSheet extends StatelessWidget {
  const _UnreadMessagesSheet({required this.service});

  final UnreadService service;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: FutureBuilder<List<Map<String, dynamic>>>(
        future: service.fetchUnreadMessages(),
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const SizedBox(
              height: 120,
              child: Center(child: CircularProgressIndicator()),
            );
          }
          if (snapshot.hasError) {
            return const SizedBox(
              height: 120,
              child: Center(child: Text('Could not load messages')),
            );
          }
          final messages = snapshot.data ?? const [];
          if (messages.isEmpty) {
            return const SizedBox(
              height: 120,
              child: Center(child: Text('No unread messages')),
            );
          }
          return ListView.builder(
            shrinkWrap: true,
            itemCount: messages.length,
            itemBuilder: (context, i) {
              final m = messages[i];
              return ListTile(
                leading: const Icon(Icons.mail_outline),
                title: Text('Message from ${m['createdBy'] ?? 'unknown'}'),
                subtitle:
                    m['createdAt'] == null ? null : Text('${m['createdAt']}'),
              );
            },
          );
        },
      ),
    );
  }
}
