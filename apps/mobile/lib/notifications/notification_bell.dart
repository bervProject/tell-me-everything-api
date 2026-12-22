import 'dart:async';

import 'package:flutter/material.dart';

import 'badge.dart';
import 'unread_service.dart';

/// Bell icon with an unread count badge.
///
/// Loads the count on mount, refetches on message events, pauses the socket
/// while the app is in the background and refetches on resume. A failed
/// fetch keeps the previous count.
class NotificationBell extends StatefulWidget {
  const NotificationBell({
    super.key,
    required this.service,
    this.onPressed,
  });

  /// Source of the unread count and events. Tests can pass a fake that
  /// implements [UnreadService].
  final UnreadService service;

  /// Called when the bell is tapped.
  final VoidCallback? onPressed;

  @override
  State<NotificationBell> createState() => _NotificationBellState();
}

class _NotificationBellState extends State<NotificationBell>
    with WidgetsBindingObserver {
  int _count = 0;
  StreamSubscription<void>? _subscription;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _subscribe();
    _refresh();
  }

  @override
  void didUpdateWidget(NotificationBell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.service != widget.service) {
      _subscription?.cancel();
      _subscribe();
      _refresh();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _subscription?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    switch (state) {
      case AppLifecycleState.paused:
        widget.service.pause();
      case AppLifecycleState.resumed:
        widget.service.resume();
        _refresh();
      default:
        break;
    }
  }

  void _subscribe() {
    _subscription = widget.service.events().listen((_) => _refresh());
  }

  Future<void> _refresh() async {
    final service = widget.service;
    try {
      final count = await service.fetchUnreadCount();
      if (!mounted || service != widget.service) return;
      if (count != _count) setState(() => _count = count);
    } catch (e) {
      // Keep the previous count.
      debugPrint('Unread count refresh failed: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = formatBadge(_count);
    return Semantics(
      label: bellSemanticLabel(_count),
      button: true,
      excludeSemantics: true,
      onTap: widget.onPressed,
      child: IconButton(
        onPressed: widget.onPressed,
        icon: Stack(
          clipBehavior: Clip.none,
          children: [
            const Icon(Icons.notifications),
            if (text.isNotEmpty)
              Positioned(
                right: -6,
                top: -6,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  constraints:
                      const BoxConstraints(minWidth: 16, minHeight: 16),
                  decoration: BoxDecoration(
                    color: Colors.red,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    text,
                    key: const Key('notification_badge'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Colors.white, fontSize: 10),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
