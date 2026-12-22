import 'package:flutter_test/flutter_test.dart';
import 'package:tsfs/notifications/badge.dart';

// Validates: Requirements 6.3, 6.4, 6.8
void main() {
  group('formatBadge boundaries', () {
    const table = <int, String>{
      0: '',
      1: '1',
      99: '99',
      100: '99+',
    };
    table.forEach((count, expected) {
      test('count $count -> "$expected"', () {
        expect(formatBadge(count), expected);
      });
    });
  });

  test('bellSemanticLabel includes the count', () {
    expect(bellSemanticLabel(0), 'Notifications, 0 unread');
    expect(bellSemanticLabel(100), 'Notifications, 100 unread');
  });
}
