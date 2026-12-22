const int _maxBadge = 99;

/// Returns the badge text for an unread count: empty for 0 or less,
/// the number for 1 to 99, and "99+" above 99.
String formatBadge(int count) {
  if (count <= 0) return '';
  if (count > _maxBadge) return '$_maxBadge+';
  return count.toString();
}

/// Returns the semantic label for the notification bell.
String bellSemanticLabel(int count) {
  return 'Notifications, $count unread';
}
