import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/services/album_history.dart';
import 'package:sticky_todo/services/persistence.dart';

void main() {
  Map<String, dynamic> album(String artist, String title) => {
    'artist': artist,
    'title': title,
    'year': 2000,
    'fit': 'Sparse piano',
    'bestFor': 'Quiet focus',
  };
  AlbumBatch batch(int n) => AlbumBatch(
    at: DateTime.utc(2026, 12, 1, 0, n).toIso8601String(),
    date: '2026-12-01',
    tasks: const ['Read'],
    albums: [album('Artist $n', 'Title $n')],
  );

  test('editions count as repeats and similar titles do not', () {
    final shown = [
      {'artist': 'The Necks', 'title': 'Drive By'},
      {'artist': 'Nils Frahm', 'title': 'All Melody'},
    ];
    List<Object?> kept(String artist, String title) => [
      for (final row in newAlbums([album(artist, title)], shown)) row['title'],
    ];
    expect(kept('Necks', 'drive  by (2011 Remaster)'), isEmpty);
    expect(kept('Nils Frahm', 'All Melody - Deluxe Edition'), isEmpty);
    expect(kept('Nils Frahm', 'All Melody [Expanded Edition]'), isEmpty);
    expect(kept('Nils Frahm', 'All Encores'), ['All Encores']);
    expect(kept('The Necks', 'Drive By Night'), ['Drive By Night']);
    expect(kept('Artist', '(Deluxe Edition)'), ['(Deluxe Edition)']);
  });

  test('batches survive a restart and a damaged file starts empty', () {
    final folder = Directory.systemTemp.createTempSync('albums');
    addTearDown(() => folder.deleteSync(recursive: true));
    final history = AlbumHistory(FilePersistence(folder));
    expect(history.batches, isEmpty);
    for (var n = 0; n < AlbumHistory.maxBatches + 2; n++) {
      history.add(batch(n));
    }
    final reopened = AlbumHistory(FilePersistence(folder));
    expect(reopened.batches, hasLength(AlbumHistory.maxBatches));
    expect(reopened.batches.last.toJson(), batch(61).toJson());
    expect(reopened.shown.first, {'artist': 'Artist 2', 'title': 'Title 2'});
    expect(folder.listSync(), hasLength(1));
    File('${folder.path}/album-history.json').writeAsStringSync('[{');
    expect(AlbumHistory(FilePersistence(folder)).batches, isEmpty);
  });

  test('without a file the history lasts for the session', () {
    final history = AlbumHistory(MemoryPersistence())..add(batch(1));
    expect(history.batches, hasLength(1));
  });
}
