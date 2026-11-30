import '../interface_locale.dart';

import 'dart:convert';
import 'dart:io';
import 'dart:isolate';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';

import '../models/models.dart';

abstract interface class StatePersistence {
  Future<Map<String, dynamic>?> load();
  Future<void> save(Map<String, dynamic> data);
}

/// A store that accepts an already-encoded snapshot, so a save never decodes
/// the notebook again on the UI isolate.
abstract interface class EncodedPersistence {
  Future<void> saveEncoded(String json);
}

class MemoryPersistence implements StatePersistence {
  Map<String, dynamic>? data;
  @override
  Future<Map<String, dynamic>?> load() async =>
      data == null ? null : object(jsonDecode(jsonEncode(data)));
  @override
  Future<void> save(Map<String, dynamic> value) async {
    data = object(jsonDecode(jsonEncode(value)));
  }
}

class FilePersistence implements StatePersistence, EncodedPersistence {
  final Directory directory;
  String? recoveryNotice;
  FilePersistence(this.directory);
  static Future<FilePersistence> create() async =>
      FilePersistence(await getApplicationSupportDirectory());

  // Reading, decoding, validating and writing the whole notebook run on a
  // background isolate; the UI isolate keeps drawing while the file moves.
  @override
  Future<Map<String, dynamic>?> load() async {
    final path = directory.path;
    final corruptName = DateTime.now().millisecondsSinceEpoch;
    final result = await Isolate.run(() => _loadNotebook(path, corruptName));
    if (result.recovered) {
      recoveryNotice = ui(
        "Recovered the previous local save. The unreadable file was kept for recovery.",
      );
    }
    return result.data;
  }

  @override
  Future<void> save(Map<String, dynamic> data) => saveEncoded(jsonEncode(data));

  @override
  Future<void> saveEncoded(String json) {
    final path = directory.path;
    return Isolate.run(() => _saveNotebook(path, json));
  }
}

Future<({Map<String, dynamic>? data, bool recovered})> _loadNotebook(
  String path,
  int corruptName,
) async {
  final file = File('$path/sticky-todo.json');
  final backup = File('$path/sticky-todo.previous.json');
  if (!await file.exists()) {
    if (await backup.exists()) {
      return (
        data: object(jsonDecode(await backup.readAsString())),
        recovered: false,
      );
    }
    return (data: null, recovered: false);
  }
  try {
    return (
      data: object(jsonDecode(await file.readAsString())),
      recovered: false,
    );
  } catch (error) {
    if (!await backup.exists()) rethrow;
    final data = object(jsonDecode(await backup.readAsString()));
    await file.copy('$path/sticky-todo.corrupt-$corruptName.json');
    return (data: data, recovered: true);
  }
}

Future<void> _saveNotebook(String path, String json) async {
  final directory = Directory(path);
  await directory.create(recursive: true);
  final file = File('$path/sticky-todo.json');
  final backup = File('$path/sticky-todo.previous.json');
  final temp = File('$path/sticky-todo.pending.json');
  await temp.writeAsString(json, flush: true);
  // Validate bytes before publishing. Never truncate the last readable file.
  object(jsonDecode(await temp.readAsString()));
  if (await file.exists()) {
    try {
      object(jsonDecode(await file.readAsString()));
      await file.copy(backup.path);
    } catch (_) {
      /* preserve prior readable backup */
    }
  }
  await temp.rename(file.path);
}

abstract interface class CredentialStore {
  Future<String?> read(String provider);
  Future<void> write(String provider, String value);
}

class SecureCredentials implements CredentialStore {
  final FlutterSecureStorage storage;
  const SecureCredentials({this.storage = const FlutterSecureStorage()});
  @override
  Future<String?> read(String provider) =>
      storage.read(key: 'sticky-ai-$provider');
  @override
  Future<void> write(String provider, String value) => value.isEmpty
      ? storage.delete(key: 'sticky-ai-$provider')
      : storage.write(key: 'sticky-ai-$provider', value: value);
}

class MemoryCredentials implements CredentialStore {
  final Map<String, String> values = {};
  @override
  Future<String?> read(String provider) async => values[provider];
  @override
  Future<void> write(String provider, String value) async {
    values[provider] = value;
  }
}
