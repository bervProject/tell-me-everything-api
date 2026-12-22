import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'package:tsfs/endpoint.dart';

/// Returns the current JWT access token, or null when signed out.
typedef AccessTokenProvider = FutureOr<String?> Function();

/// Creates a socket for the given URL. Replaceable in tests.
typedef SocketFactory = io.Socket Function(String url);

io.Socket _defaultSocketFactory(String url) => io.io(
      url,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .disableAutoConnect()
          .enableReconnection()
          .build(),
    );

/// Loads the unread message count and exposes message events.
class UnreadService {
  UnreadService({
    required this.accessToken,
    http.Client? client,
    Uri Function(Map<String, String> query)? messagesUri,
    String Function()? socketUrl,
    SocketFactory? socketFactory,
  })  : _client = client ?? http.Client(),
        _messagesUri = messagesUri ?? ((q) => Endpoint.getMessages(q)),
        _socketUrl = socketUrl ?? Endpoint.socketUrl,
        _socketFactory = socketFactory ?? _defaultSocketFactory;

  final AccessTokenProvider accessToken;
  final http.Client _client;
  final Uri Function(Map<String, String> query) _messagesUri;
  final String Function() _socketUrl;
  final SocketFactory _socketFactory;

  io.Socket? _socket;
  StreamController<void>? _controller;

  /// Number of unread messages for the signed-in user.
  /// Throws when the request fails or the response has no numeric `total`.
  Future<int> fetchUnreadCount() async {
    final token = await accessToken();
    if (token == null || token.isEmpty) {
      throw StateError('Not authenticated');
    }
    // `openedAt=null` is parsed by Feathers query-string handling as null.
    final response = await _client.get(
      _messagesUri({'openedAt': 'null', r'$limit': '0'}),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (response.statusCode != 200) {
      throw http.ClientException(
        'Unread count request failed (${response.statusCode})',
      );
    }
    final total = (jsonDecode(response.body) as Map<String, dynamic>)['total'];
    if (total is! int) {
      throw const FormatException('Response has no numeric total');
    }
    return total;
  }

  /// Unread messages for the signed-in user, newest first.
  /// Each entry has `id`, `createdBy` and `createdAt` when the API sends them.
  /// Throws when the request fails or the response has no `data` list.
  Future<List<Map<String, dynamic>>> fetchUnreadMessages() async {
    final token = await accessToken();
    if (token == null || token.isEmpty) {
      throw StateError('Not authenticated');
    }
    final response = await _client.get(
      _messagesUri({'openedAt': 'null', r'$sort[createdAt]': '-1'}),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (response.statusCode != 200) {
      throw http.ClientException(
        'Unread messages request failed (${response.statusCode})',
      );
    }
    final body = jsonDecode(response.body);
    final data = body is Map<String, dynamic> ? body['data'] : body;
    if (data is! List) {
      throw const FormatException('Response has no data list');
    }
    return data.whereType<Map<String, dynamic>>().toList();
  }

  /// Emits once per `message created` or `message patched` event.
  /// The socket connects on first listen and closes on last cancel.
  /// Reconnects emit too, so listeners refetch the count after a drop.
  Stream<void> events() {
    return (_controller ??= StreamController<void>.broadcast(
      onListen: _connect,
      onCancel: _disconnect,
    ))
        .stream;
  }

  /// Disconnects the socket, for example when the app is backgrounded.
  void pause() => _socket?.disconnect();

  /// Reconnects after [pause]. Listeners should refetch on resume.
  void resume() => _socket?.connect();

  void _connect() {
    final socket = _socket = _socketFactory(_socketUrl());
    void emit([dynamic _]) {
      final controller = _controller;
      if (controller != null && !controller.isClosed) controller.add(null);
    }

    socket.on('message created', emit);
    socket.on('message patched', emit);
    socket.onConnect((_) async {
      try {
        final token = await accessToken();
        if (token != null) {
          socket.emit('authenticate',
              {'strategy': 'jwt', 'accessToken': token});
        }
      } catch (e) {
        debugPrint('Socket authentication failed: $e');
      }
    });
    socket.on('reconnect', emit);
    socket.connect();
  }

  void _disconnect() {
    _socket?.dispose();
    _socket = null;
  }

  void dispose() {
    _disconnect();
    _controller?.close();
    _controller = null;
    _client.close();
  }
}
