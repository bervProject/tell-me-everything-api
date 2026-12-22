import 'package:flutter_test/flutter_test.dart';
import 'package:tsfs/main.dart';
import 'package:tsfs/screens/login/login_screen.dart';

void main() {
  testWidgets('App starts on the login screen', (WidgetTester tester) async {
    await tester.pumpWidget(MyApp());
    expect(find.byType(LoginScreen), findsOneWidget);
  });
}
