import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tsfs/notifications/notification_bell.dart';
import 'package:tsfs/notifications/unread_service.dart';
import 'package:tsfs/screens/home/home_screen.dart';

class FakeUnreadService implements UnreadService {
  int count = 0;
  bool failNext = false;
  int fetchCalls = 0;
  List<Map<String, dynamic>> messages = [];
  final StreamController<void> controller = StreamController<void>.broadcast();

  @override
  Future<int> fetchUnreadCount() async {
    fetchCalls++;
    if (failNext) throw Exception('network down');
    return count;
  }

  @override
  Future<List<Map<String, dynamic>>> fetchUnreadMessages() async => messages;

  @override
  Stream<void> events() => controller.stream;

  @override
  void pause() {}

  @override
  void resume() {}

  @override
  void dispose() {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Widget wrap(Widget child) => MaterialApp(home: child);

Finder get badge => find.byKey(const Key('notification_badge'));

void main() {
  // Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8
  group('NotificationBell', () {
    testWidgets('loads count on mount and shows badge', (tester) async {
      final service = FakeUnreadService()..count = 3;
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();
      expect(service.fetchCalls, 1);
      expect(find.text('3'), findsOneWidget);
    });

    testWidgets('zero count shows no badge', (tester) async {
      final service = FakeUnreadService();
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();
      expect(badge, findsNothing);
    });

    testWidgets('count above 99 shows 99+', (tester) async {
      final service = FakeUnreadService()..count = 100;
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();
      expect(find.text('99+'), findsOneWidget);
    });

    testWidgets('event refreshes the count', (tester) async {
      final service = FakeUnreadService()..count = 1;
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();
      expect(find.text('1'), findsOneWidget);

      service.count = 5;
      service.controller.add(null);
      await tester.pump();
      await tester.pump();
      expect(service.fetchCalls, 2);
      expect(find.text('5'), findsOneWidget);
    });

    testWidgets('failed refresh keeps the previous count', (tester) async {
      final service = FakeUnreadService()..count = 4;
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();

      service.failNext = true;
      service.controller.add(null);
      await tester.pump();
      await tester.pump();
      expect(service.fetchCalls, 2);
      expect(find.text('4'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('semantics label includes the count', (tester) async {
      final handle = tester.ensureSemantics();
      final service = FakeUnreadService()..count = 7;
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service),
      )));
      await tester.pump();
      expect(find.bySemanticsLabel('Notifications, 7 unread'), findsOneWidget);
      handle.dispose();
    });

    testWidgets('tap calls onPressed', (tester) async {
      var taps = 0;
      final service = FakeUnreadService();
      await tester.pumpWidget(wrap(Scaffold(
        body: NotificationBell(service: service, onPressed: () => taps++),
      )));
      await tester.pump();
      await tester.tap(find.byIcon(Icons.notifications));
      expect(taps, 1);
    });
  });

  group('HomeScreen', () {
    testWidgets('shows the bell in the app bar with the loaded count',
        (tester) async {
      final service = FakeUnreadService()..count = 2;
      await tester.pumpWidget(wrap(HomeScreen(unreadService: service)));
      await tester.pump();
      expect(
        find.descendant(
          of: find.byType(AppBar),
          matching: find.byType(NotificationBell),
        ),
        findsOneWidget,
      );
      expect(find.text('2'), findsOneWidget);
    });

    testWidgets('tapping the bell shows the unread list', (tester) async {
      final service = FakeUnreadService()
        ..count = 1
        ..messages = [
          {'id': 1, 'createdBy': 'alice@example.com'},
        ];
      await tester.pumpWidget(wrap(HomeScreen(unreadService: service)));
      await tester.pump();
      await tester.tap(find.byType(NotificationBell));
      await tester.pumpAndSettle();
      expect(find.text('Message from alice@example.com'), findsOneWidget);
    });
  });
}
