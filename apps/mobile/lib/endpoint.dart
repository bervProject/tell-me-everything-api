class Endpoint {
  static String baseUrl = 'tell-me-everything.herokuapp.com';

  static Uri getAuth() {
    return Uri.https(baseUrl, "authentication");
  }

  static Uri getMessages([Map<String, String>? query]) {
    return Uri.https(baseUrl, "message", query);
  }

  static String socketUrl() => Uri.https(baseUrl, '').toString();
}
