import 'dart:convert';
import 'dart:io';

import '../models/models.dart';
import 'persistence.dart';

/// One set of suggestions, with the work it was made for.
class AlbumBatch {
  final String at;
  final String date;
  final List<String> tasks;
  final List<Map<String, dynamic>> albums;
  const AlbumBatch({
    required this.at,
    required this.date,
    required this.tasks,
    required this.albums,
  });

  static AlbumBatch? fromJson(Object? value) {
    if (value is! Map) return null;
    final albums = newAlbums(value['albums'], const []);
    final at = value['at'], date = value['date'], tasks = value['tasks'];
    if (albums.isEmpty || at is! String || DateTime.tryParse(at) == null) {
      return null;
    }
    return AlbumBatch(
      at: at,
      date: date is String ? date : '',
      tasks: tasks is List ? tasks.whereType<String>().toList() : const [],
      albums: albums,
    );
  }

  Map<String, dynamic> toJson() => {
    'at': at,
    'date': date,
    'tasks': tasks,
    'albums': albums,
  };
}

/// Every batch suggested on this phone, oldest first, so past picks can be
/// reread and never repeat. It has its own file beside the notebook and does not sync.
class AlbumHistory {
  static const maxBatches = 60;
  final File? _file;
  List<AlbumBatch>? _batches;
  AlbumHistory(StatePersistence persistence)
    : _file = persistence is FilePersistence
          ? File('${persistence.directory.path}/album-history.json')
          : null;

  List<AlbumBatch> get batches => _batches ??= _read();

  /// Every album in the history, oldest first.
  List<Map<String, String>> get shown => [
    for (final batch in batches)
      for (final album in batch.albums)
        {
          'artist': album['artist'] as String,
          'title': album['title'] as String,
        },
  ];

  void add(AlbumBatch batch) {
    final next = [...batches, batch];
    _batches = next.length > maxBatches
        ? next.sublist(next.length - maxBatches)
        : next;
    final file = _file;
    if (file == null) return;
    try {
      File('${file.path}.pending')
        ..writeAsStringSync(
          jsonEncode([for (final batch in _batches!) batch.toJson()]),
          flush: true,
        )
        ..renameSync(file.path);
    } on FileSystemException {
      // Kept in memory until the app closes.
    }
  }

  List<AlbumBatch> _read() {
    try {
      final file = _file;
      if (file == null || !file.existsSync()) return [];
      final value = jsonDecode(file.readAsStringSync());
      return [
        if (value is List)
          for (final batch in value) ?AlbumBatch.fromJson(batch),
      ];
    } catch (_) {
      return [];
    }
  }
}

final _editionSuffix = () {
  const edition =
      r'(?:deluxe|remaster(?:ed)?|edition|anniversary|expanded|reissue|bonus|version)';
  return RegExp(
    '\\s*(?:[(\\[][^)\\]]*\\b$edition\\b[^)\\]]*[)\\]]|\\s[-–—]\\s.*\\b$edition\\b.*)\$',
  );
}();

String _normalize(String text) =>
    text.trim().replaceAll(RegExp(r'\s+'), ' ').toLowerCase();

/// Editions of one album share a key.
String _albumKey(String artist, String title) {
  final full = _normalize(title);
  final plain = full.replaceFirst(_editionSuffix, '');
  return jsonEncode([
    _normalize(artist).replaceFirst(RegExp(r'^the '), ''),
    plain.isEmpty ? full : plain,
  ]);
}

/// The complete albums in a reply that were not shown before, one per artist, at most four.
List<Map<String, dynamic>> newAlbums(
  Object? candidates,
  List<Map<String, String>> shown,
) {
  final excluded = {
    for (final album in shown) _albumKey(album['artist']!, album['title']!),
  };
  final artists = <String>{};
  final albums = <Map<String, dynamic>>[];
  if (candidates is! List) return albums;
  for (final candidate in candidates) {
    final album = object(candidate);
    final artist = album['artist'], title = album['title'];
    if ([
          artist,
          title,
          album['fit'],
          album['bestFor'],
        ].any((value) => value is! String || value.trim().isEmpty) ||
        excluded.contains(_albumKey(artist as String, title as String)) ||
        !artists.add(_normalize(artist))) {
      continue;
    }
    albums.add(album);
    if (albums.length == 4) break;
  }
  return albums;
}
