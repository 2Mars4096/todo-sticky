import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';

import '../app.dart' show amber, errorText, ink, mutedInk;
import '../interface_locale.dart';
import '../models/models.dart';
import '../services/cloud_sync.dart' show CloudFailure;
import 'mynit_citation.dart';
import 'notebook_motion.dart' show easeOutQuart, motionState, reduceMotion;
import 'task_tile.dart' show backSwipeClearance;

typedef MeetingRequest = Future<Map<String, dynamic>> Function(
  String path, [
  Map<String, dynamic>? body,
]);

/// The follow-ups this device last saw for one account, with skips and the
/// changes still waiting to reach the server.
abstract class MeetingFollowupStore {
  Future<Map<String, dynamic>?> read();
  Future<void> write(Map<String, dynamic> snapshot);
}

class MemoryMeetingFollowupStore implements MeetingFollowupStore {
  Map<String, dynamic>? value;
  @override
  Future<Map<String, dynamic>?> read() async =>
      value == null ? null : object(jsonDecode(jsonEncode(value)));
  @override
  Future<void> write(Map<String, dynamic> snapshot) async =>
      value = object(jsonDecode(jsonEncode(snapshot)));
}

class FileMeetingFollowupStore implements MeetingFollowupStore {
  FileMeetingFollowupStore(this.owner);
  final String owner;

  static Future<List<File>> _files(String owner) async {
    final dir = await getApplicationSupportDirectory();
    final name = base64Url.encode(utf8.encode(owner)).replaceAll('=', '');
    return [
      File('${dir.path}/meeting-followups-$name.json'),
      // Skips saved by 3.0.7, read once and then replaced.
      File('${dir.path}/meeting-skips-$name.json'),
    ];
  }

  /// Removes everything saved for [owner]; used on sign-out.
  static Future<void> forget(String owner) async {
    try {
      for (final file in await _files(owner)) {
        if (await file.exists()) await file.delete();
      }
    } catch (_) {}
  }

  @override
  Future<Map<String, dynamic>?> read() async {
    try {
      final [file, legacy] = await _files(owner);
      if (await file.exists()) {
        return object(jsonDecode(await file.readAsString()));
      }
      if (await legacy.exists()) {
        return {'skipped': jsonDecode(await legacy.readAsString())};
      }
    } catch (_) {}
    return null;
  }

  @override
  Future<void> write(Map<String, dynamic> snapshot) async {
    try {
      final [file, legacy] = await _files(owner);
      final temp = File('${file.path}.tmp');
      await temp.writeAsString(jsonEncode(snapshot));
      await temp.rename(file.path);
      if (await legacy.exists()) await legacy.delete();
    } catch (_) {}
  }
}

String followupCount(BuildContext context, int suggestions, int meetings) =>
    suggestions == 1
    ? tr(context, "1 follow-up from 1 meeting")
    : meetings == 1
    ? tr(context, "{0} follow-ups from 1 meeting", [suggestions])
    : tr(context, "{0} follow-ups from {1} meetings", [suggestions, meetings]);

/// A review's project with repeated spaces collapsed, as written; `''` when
/// the host sent none (older hosts omit the field).
String projectLabel(Map review) => review['project'] is String
    ? (review['project'] as String).trim().replaceAll(RegExp(r'\s+'), ' ')
    : '';

/// Reviews of one project share a group, compared ignoring case and repeated
/// spaces: the rule the server uses to build one parent task per project.
String projectKey(Map review) => projectLabel(review).toLowerCase();

/// Meetings of one project, or a single meeting without one.
class FollowupGroup {
  const FollowupGroup(this.key, this.label, this.reviews);

  /// The project key, or `null` for a meeting shown on its own.
  final String? key;

  /// The project as written on the group's most recent review.
  final String label;
  final List<Map<String, dynamic>> reviews;
}

/// Groups [reviews] (newest first) by project. Groups come first, ordered by
/// their most recent review; meetings without a project follow on their own
/// in their usual order.
List<FollowupGroup> groupByProject(List<Map<String, dynamic>> reviews) {
  final projects = <String, List<Map<String, dynamic>>>{};
  final loose = <FollowupGroup>[];
  for (final r in reviews) {
    final key = projectKey(r);
    if (key.isEmpty) {
      loose.add(FollowupGroup(null, '', [r]));
    } else {
      (projects[key] ??= []).add(r);
    }
  }
  int sequence(Map r) => r['sequence'] is int ? r['sequence'] as int : -1;
  return [
    for (final e in projects.entries)
      FollowupGroup(
        e.key,
        projectLabel(
          e.value.reduce((a, b) => sequence(b) > sequence(a) ? b : a),
        ),
        e.value,
      ),
    ...loose,
  ];
}

/// The server refused a change; it will not succeed by retrying.
class _Refused implements Exception {
  _Refused(this.message);
  final String message;
  @override
  String toString() => message;
}

bool _retryable(Object e) {
  if (e is _Refused) return false;
  if (e is CloudFailure) {
    return e.status == 0 ||
        e.status == 401 ||
        e.status == 408 ||
        e.status == 429 ||
        e.status >= 500 ||
        e.status < 400;
  }
  // Offline, timeouts and an account that is still reconnecting.
  return true;
}

/// Reviewed meetings, their suggestions, and what this device has done with
/// them. It starts from the saved copy, applies every change there first and
/// sends the changes in order when the server can be reached.
class _Followups extends ChangeNotifier {
  _Followups(this.request, this.onAdded, this.store);

  static const fresh = Duration(minutes: 10);

  final MeetingRequest request;
  final VoidCallback onAdded;
  final MeetingFollowupStore store;

  List<Map<String, dynamic>> reviews = [];
  int? head, before;
  int depth = 1;

  /// Whether there is anything to show: a saved copy or a first answer.
  bool loaded = false;
  bool syncing = false, loadingOlder = false;
  String? error;
  final previews = <String, Map<String, dynamic>>{};
  final previewErrors = <String, String>{};
  final reviewErrors = <String, String>{};
  final skipped = <String, Set<int>>{};
  List<Map<String, dynamic>> pending = [];
  final _fetching = <String>{};
  final _clearTimers = <String, Timer>{};

  /// The last skip while its Undo shows: meeting key to skipped indices.
  Map<String, List<int>>? lastSkip;

  /// Project groups folded on this screen; open by default and kept across
  /// refreshes and older pages while the app runs.
  final folded = <String>{};
  Timer? _undoTimer;
  bool _closed = false, _again = false;
  Future<void> _saving = Future.value();

  static String keyOf(Map r) => '${r['meeting_id']}/${r['analysis_id']}';
  static String _path(Object? meeting) =>
      'meetings/${Uri.encodeComponent(meeting as String)}/todo-push';

  void _changed() {
    if (!_closed) notifyListeners();
  }

  void _save() {
    final snapshot = {
      'v': 1,
      'head': head,
      'before': before,
      'depth': depth,
      'reviews': reviews,
      'previews': previews,
      'skipped': {
        for (final e in skipped.entries)
          if (e.value.isNotEmpty) e.key: e.value.toList()..sort(),
      },
      'pending': pending,
      'savedAt': DateTime.now().toUtc().toIso8601String(),
    };
    final copy = object(jsonDecode(jsonEncode(snapshot)));
    _saving = _saving.then((_) => store.write(copy));
  }

  List<dynamic> actionsOf(Map r) =>
      previews[keyOf(r)]?['actions'] as List? ?? const [];

  List<int> indicesOf(Map r) {
    final preview = previews[keyOf(r)];
    final all = List<int>.from(preview?['todo_indices'] ?? r['indices'] ?? []);
    if (preview == null) return all;
    final actions = actionsOf(r);
    return all.where((i) => i >= 0 && i < actions.length).toList();
  }

  /// Indices added on this device that the server has not confirmed yet.
  Set<int> waitingToAdd(Map r) => {
    for (final op in pending)
      if (op['kind'] == 'add' && op['key'] == keyOf(r))
        for (final a in (op['body'] as Map)['actions'] as List)
          (a as Map)['index'] as int,
  };

  bool pushed(Map r, int i) {
    final actions = actionsOf(r);
    return (i < actions.length && actions[i]['pushed'] == true) ||
        waitingToAdd(r).contains(i);
  }

  /// Hidden suggestions: skipped here, or on another of the account's
  /// devices unless brought back here since.
  Set<int> skipsOf(Map r) {
    final key = keyOf(r);
    final restored = <int>{};
    for (final op in pending) {
      if (op['kind'] != 'skip' || op['key'] != key) continue;
      restored.addAll((op['restore'] as List).cast<int>());
      restored.removeAll((op['skip'] as List).cast<int>());
    }
    final remote = r['skipped'] is List
        ? (r['skipped'] as List).whereType<int>()
        : const <int>[];
    return {...?skipped[key], ...remote.where((i) => !restored.contains(i))};
  }

  List<int> waiting(Map r) =>
      indicesOf(r)
          .where((i) => !skipsOf(r).contains(i))
          .where((i) => !pushed(r, i))
          .toList();

  // Only meetings whose suggestions have loaded count, so ones added on
  // another device never inflate the line.
  Iterable<Map<String, dynamic>> get _counted =>
      reviews.where((r) => previews.containsKey(keyOf(r)));
  int get total => _counted.fold(0, (n, r) => n + waiting(r).length);
  int get meetings => _counted.where((r) => waiting(r).isNotEmpty).length;

  Future<void> start() async {
    final saved = await store.read();
    if (_closed) return;
    if (saved != null) {
      head = saved['head'] as int?;
      before = saved['before'] as int?;
      depth = saved['depth'] as int? ?? 1;
      reviews = [
        for (final r in saved['reviews'] as List? ?? const []) object(r),
      ];
      for (final e in object(saved['previews'] ?? {}).entries) {
        previews[e.key] = object(e.value);
      }
      for (final e in object(saved['skipped'] ?? {}).entries) {
        if (e.value is List) skipped[e.key] = Set<int>.from(e.value as List);
      }
      pending = [
        for (final op in saved['pending'] as List? ?? const []) object(op),
      ];
      loaded = saved['savedAt'] != null;
      _changed();
    }
    await sync();
  }

  /// Sends waiting changes, then refreshes the list and any stale
  /// suggestions. What is on screen stays until newer data arrives.
  Future<void> sync() async {
    if (syncing) {
      _again = true;
      return;
    }
    syncing = true;
    try {
      do {
        _again = false;
        await _flush();
        await _refresh();
      } while (_again && !_closed);
    } finally {
      syncing = false;
      _changed();
    }
    unawaited(revalidate());
  }

  Future<void> _flush() async {
    while (pending.isNotEmpty && !_closed) {
      final op = pending.first;
      try {
        await _send(op);
      } catch (e) {
        if (_retryable(e)) return;
        _refused(op, e);
      }
      if (_closed) return;
      pending.remove(op);
      _save();
      _changed();
    }
  }

  Future<void> _send(Map<String, dynamic> op) async {
    switch (op['kind']) {
      case 'add':
        final body = object(op['body']);
        final receipt = await request(_path(op['meeting_id']), body);
        final records = receipt['records'];
        if (receipt['source_revision'] != body['transcript_revision'] ||
            records is! List ||
            !records.whereType<Map>().any(
              (row) =>
                  row['record_type'] == 'task' &&
                  row['record_id'] is String &&
                  RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$')
                      .hasMatch(row['record_id']),
            )) {
          throw _Refused(
            ui("Dockit did not confirm these tasks. Reload or retry."),
          );
        }
        final actions = previews[op['key']]?['actions'] as List?;
        for (final a in body['actions'] as List) {
          final i = (a as Map)['index'] as int;
          if (actions != null && i < actions.length) {
            (actions[i] as Map)['pushed'] = true;
          }
        }
        onAdded();
      case 'clear':
        await request('todo-reviews/clear', {
          'through': op['through'],
          'meeting_id': op['meeting_id'],
        });
      case 'clearAll':
        await request('todo-reviews/clear', {'through': op['through']});
      case 'skip':
        await request('todo-reviews/skip', {
          'meeting_id': op['meeting_id'],
          'analysis_id': op['analysis_id'],
          'skip': op['skip'],
          'restore': op['restore'],
        });
    }
  }

  /// Undoes a change the server refused, so the screen matches it again.
  void _refused(Map<String, dynamic> op, Object e) {
    final key = op['key'] as String?;
    if (op['kind'] == 'add' && key != null) {
      // The meeting was finished only because of this add.
      pending.removeWhere((o) => o['kind'] == 'clear' && o['key'] == key);
      reviewErrors[key] = errorText(e);
      previews[key]?.remove('fetchedAt');
    } else if (op['kind'] == 'skip') {
      // A refused skip (an older host, or a meeting analyzed again) stays on
      // this device without an error.
    } else if (key != null && !(e is CloudFailure && e.status == 409)) {
      reviewErrors[key] = errorText(e);
    }
  }

  Future<void> _refresh({bool older = false}) async {
    try {
      final rows = older ? [...reviews] : <Map<String, dynamic>>[];
      var cursor = older ? before : null;
      var newest = head;
      var pages = older ? depth : 0;
      final target = older ? depth + 1 : depth;
      do {
        final packet = cursor == null
            ? await request('todo-reviews/refresh', {})
            : await request('todo-reviews?before=$cursor');
        if (_closed) return;
        if (cursor == null) newest = packet['head'] as int?;
        final seen = rows.map((r) => r['meeting_id']).toSet();
        for (final value in packet['reviews'] as List) {
          final row = object(value);
          if (row['cleared'] != true &&
              (row['count'] as int? ?? 0) > 0 &&
              seen.add(row['meeting_id'])) {
            rows.add(row);
          }
        }
        cursor = packet['before'] as int?;
        pages++;
      } while (cursor != null && pages < target);
      // Changes still on their way to the server stay applied.
      final clearing = {
        for (final op in pending)
          if (op['kind'] == 'clear') op['key'],
      };
      final allThrough = pending
          .where((op) => op['kind'] == 'clearAll')
          .fold<int>(
            0,
            (n, op) => (op['through'] as int) > n ? op['through'] : n,
          );
      reviews = rows
          .where((r) => !clearing.contains(keyOf(r)))
          .where((r) => (r['sequence'] as int? ?? 1 << 30) > allThrough)
          .toList();
      head = newest;
      before = cursor;
      depth = pages;
      loaded = true;
      error = null;
      final keys = reviews.map(keyOf).toSet();
      previews.removeWhere((k, _) => !keys.contains(k));
      skipped.removeWhere((k, _) => !keys.contains(k));
      _save();
    } catch (e) {
      // With a saved copy on screen, a failed refresh stays quiet.
      if (!loaded) error = errorText(e);
    }
    _changed();
  }

  Future<void> loadOlder() async {
    if (loadingOlder || before == null) return;
    loadingOlder = true;
    _changed();
    try {
      await _refresh(older: true);
    } finally {
      loadingOlder = false;
      _changed();
    }
    unawaited(revalidate());
  }

  bool _stale(Map r) {
    final at = DateTime.tryParse(
      previews[keyOf(r)]?['fetchedAt']?.toString() ?? '',
    );
    return at == null || DateTime.now().difference(at) > fresh;
  }

  /// Fetches missing suggestions and refreshes stale ones in the background.
  Future<void> revalidate() async {
    final due = reviews
        .where(_stale)
        .where((r) => !_fetching.contains(keyOf(r)))
        .toList();
    var next = 0;
    Future<void> worker() async {
      while (next < due.length && !_closed) {
        await fetch(due[next++]);
      }
    }

    await Future.wait([for (var i = 0; i < 3; i++) worker()]);
  }

  Future<void> fetch(Map<String, dynamic> r) async {
    final key = keyOf(r);
    if (_fetching.contains(key)) return;
    _fetching.add(key);
    previewErrors.remove(key);
    _changed();
    try {
      final value = await request(_path(r['meeting_id']));
      if (_closed) return;
      if (value['analysis_id'] != r['analysis_id']) {
        throw StateError(ui("The meeting analysis changed. Refresh the list."));
      }
      value['fetchedAt'] = DateTime.now().toUtc().toIso8601String();
      previews[key] = value;
      _save();
      _settle(r, after: Duration.zero);
    } catch (e) {
      // A saved copy stays usable when it cannot be refreshed.
      if (!previews.containsKey(key)) previewErrors[key] = errorText(e);
    } finally {
      _fetching.remove(key);
      _changed();
    }
  }

  bool fetching(Map r) => _fetching.contains(keyOf(r));

  void add(Map<String, dynamic> r, List<int> indices) {
    if (!_queueAdd(r, indices)) return;
    _save();
    _changed();
    unawaited(sync());
    // Leave the check marks in view briefly before the meeting goes.
    _settle(r, after: const Duration(milliseconds: 1200));
  }

  /// Suggestions waiting in [rows] whose meetings have loaded.
  int waitingIn(Iterable<Map<String, dynamic>> rows) => rows
      .where((r) => previews.containsKey(keyOf(r)))
      .fold(0, (n, r) => n + waiting(r).length);

  /// Adds everything waiting in [rows]: one request per meeting, as when
  /// each meeting's suggestions are added on their own.
  void addMeetings(Iterable<Map<String, dynamic>> rows) {
    final added = [
      for (final r in rows.toList())
        if (_queueAdd(r, waiting(r))) r,
    ];
    if (added.isEmpty) return;
    _save();
    _changed();
    unawaited(sync());
    for (final r in added) {
      _settle(r, after: const Duration(milliseconds: 1200));
    }
  }

  bool _queueAdd(Map<String, dynamic> r, List<int> indices) {
    final key = keyOf(r);
    final data = previews[key];
    if (data == null || indices.isEmpty) return false;
    reviewErrors.remove(key);
    final actions = data['actions'] as List;
    for (var start = 0; start < indices.length; start += 40) {
      final chunk = indices.sublist(
        start,
        (start + 40).clamp(0, indices.length),
      );
      pending.add({
        'kind': 'add',
        'key': key,
        'meeting_id': r['meeting_id'],
        'body': {
          'kind': 'tasks',
          'task_date': dateKey(DateTime.now()),
          'transcript_revision': data['transcript_revision'],
          'analysis_fingerprint': data['analysis_fingerprint'],
          'actions': [
            for (final i in chunk)
              {
                'index': i,
                'text': actions[i]['todo_text'] ?? actions[i]['text'],
                'due_date':
                    RegExp(r'^\d{4}-\d{2}-\d{2}$')
                        .hasMatch(actions[i]['due_date']?.toString() ?? '')
                    ? actions[i]['due_date']
                    : null,
              },
          ],
          'request_id': newId(),
        },
      });
    }
    return true;
  }

  /// Queues a skip or its Undo, so the account's other devices follow it.
  void _sendSkip(Map r, List<int> indices, {required bool skip}) {
    pending.add({
      'kind': 'skip',
      'key': keyOf(r),
      'meeting_id': r['meeting_id'],
      'analysis_id': r['analysis_id'],
      'skip': skip ? indices : <int>[],
      'restore': skip ? <int>[] : indices,
    });
    unawaited(sync());
  }

  void skip(Map<String, dynamic> r, int index) => _skip([
    (r, [index]),
  ]);

  /// Skips everything waiting in [rows]' loaded meetings in one step with
  /// one Undo; each meeting sends its own request.
  void skipMeetings(Iterable<Map<String, dynamic>> rows) => _skip([
    for (final r in rows.toList())
      if (previews.containsKey(keyOf(r)) && waiting(r).isNotEmpty)
        (r, waiting(r)),
  ]);

  void _skip(List<(Map<String, dynamic>, List<int>)> items) {
    if (items.isEmpty) return;
    for (final (r, indices) in items) {
      (skipped[keyOf(r)] ??= {}).addAll(indices);
      _sendSkip(r, indices, skip: true);
    }
    lastSkip = {for (final (r, indices) in items) keyOf(r): indices};
    _undoTimer?.cancel();
    _undoTimer = Timer(const Duration(seconds: 6), () {
      lastSkip = null;
      _changed();
    });
    _save();
    _changed();
    // A finished meeting waits out the Undo window before it is cleared.
    for (final (r, _) in items) {
      _settle(r, after: const Duration(seconds: 6));
    }
  }

  void undoSkip() {
    final last = lastSkip;
    if (last == null) return;
    for (final MapEntry(:key, value: indices) in last.entries) {
      skipped[key]?.removeAll(indices);
      if (skipped[key]?.isEmpty ?? false) skipped.remove(key);
      final review = reviews.where((r) => keyOf(r) == key).firstOrNull;
      if (review != null) _sendSkip(review, indices, skip: false);
      _clearTimers.remove(key)?.cancel();
    }
    lastSkip = null;
    _undoTimer?.cancel();
    _save();
    _changed();
  }

  /// Clears a meeting once nothing of it is waiting.
  void _settle(Map<String, dynamic> r, {required Duration after}) {
    final key = keyOf(r);
    if (!previews.containsKey(key) || waiting(r).isNotEmpty) return;
    if (r['sequence'] is! int) return;
    _clearTimers.remove(key)?.cancel();
    _clearTimers[key] = Timer(after, () {
      _clearTimers.remove(key);
      if (_closed || waiting(r).isNotEmpty) return;
      if (!reviews.any((row) => keyOf(row) == key)) return;
      clear(r);
    });
  }

  void clear(Map<String, dynamic> r) => clearMeetings([r]);

  /// Clears each meeting in [rows] with its own request.
  void clearMeetings(Iterable<Map<String, dynamic>> rows) {
    final cleared = rows.where((r) => r['sequence'] is int).toList();
    if (cleared.isEmpty) return;
    for (final r in cleared) {
      final key = keyOf(r);
      reviewErrors.remove(key);
      reviews.removeWhere((row) => keyOf(row) == key);
      previews.remove(key);
      skipped.remove(key);
      _clearTimers.remove(key)?.cancel();
      lastSkip?.remove(key);
      if (lastSkip?.isEmpty ?? false) lastSkip = null;
      pending.add({
        'kind': 'clear',
        'key': key,
        'meeting_id': r['meeting_id'],
        'through': r['sequence'],
      });
    }
    _save();
    _changed();
    unawaited(sync());
  }

  void skipAll() {
    final through = head;
    if (through == null) return;
    reviews = reviews.where((r) => (r['sequence'] as int) > through).toList();
    before = null;
    skipped.clear();
    previews.removeWhere((k, _) => !reviews.any((r) => keyOf(r) == k));
    lastSkip = null;
    for (final timer in _clearTimers.values) {
      timer.cancel();
    }
    _clearTimers.clear();
    pending.add({'kind': 'clearAll', 'through': through});
    _save();
    _changed();
    unawaited(sync());
  }

  @override
  void dispose() {
    _closed = true;
    _undoTimer?.cancel();
    for (final timer in _clearTimers.values) {
      timer.cancel();
    }
    super.dispose();
  }
}

/// One quiet line above Today's tasks while meeting suggestions wait; it
/// opens a sheet to add or skip them.
class MeetingFollowups extends StatefulWidget {
  final MeetingRequest request;
  final VoidCallback onAdded;
  final MeetingFollowupStore? saved;
  const MeetingFollowups({
    super.key,
    required this.request,
    required this.onAdded,
    this.saved,
  });
  @override
  State<MeetingFollowups> createState() => _MeetingFollowupsState();
}

class _MeetingFollowupsState extends State<MeetingFollowups>
    with WidgetsBindingObserver {
  late final _Followups model;
  Timer? timer;
  Route<dynamic>? _sheet;

  @override
  void initState() {
    super.initState();
    model = _Followups(
      (path, [body]) => widget.request(path, body),
      () => widget.onAdded(),
      widget.saved ?? MemoryMeetingFollowupStore(),
    );
    WidgetsBinding.instance.addObserver(this);
    model.start();
    timer = Timer.periodic(const Duration(minutes: 1), (_) {
      if (WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        model.sync();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) model.sync();
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    // An open review sheet leaves with the line that owns its data.
    final sheet = _sheet;
    if (sheet != null && sheet.isActive) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (sheet.isActive) sheet.navigator?.removeRoute(sheet);
        model.dispose();
      });
    } else {
      model.dispose();
    }
    super.dispose();
  }

  Future<void> open() {
    // Shows the saved copy at once and refreshes stale meetings behind it.
    unawaited(model.revalidate());
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Theme.of(context).colorScheme.surface,
      builder: (_) => FractionallySizedBox(
        heightFactor: .92,
        child: _ReviewSheet(model: model, onRoute: (route) => _sheet = route),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: model,
    builder: (context, _) {
      final total = model.total;
      if (total == 0) return const SizedBox.shrink();
      final label = followupCount(context, total, model.meetings);
      return Padding(
        padding: const EdgeInsets.fromLTRB(backSwipeClearance, 2, 12, 6),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: open,
            child: Semantics(
              button: true,
              label: label,
              excludeSemantics: true,
              child: SizedBox(
                height: 44,
                child: Row(
                  children: [
                    // Sits in the grip and checkbox columns of the rows below.
                    const SizedBox(width: 24),
                    const SizedBox(
                      width: 40,
                      child: Icon(Icons.forum_outlined, size: 21, color: amber),
                    ),
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                          color: amber,
                        ),
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: amber),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}

class _ReviewSheet extends StatefulWidget {
  const _ReviewSheet({required this.model, required this.onRoute});
  final _Followups model;
  final void Function(Route<dynamic>? route) onRoute;
  @override
  State<_ReviewSheet> createState() => _ReviewSheetState();
}

class _ReviewSheetState extends State<_ReviewSheet> {
  _Followups get model => widget.model;
  bool _hadWork = false, _closing = false;

  @override
  void initState() {
    super.initState();
    model.addListener(_closeWhenDone);
    _hadWork = model.total > 0;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    widget.onRoute(ModalRoute.of(context));
  }

  @override
  void dispose() {
    model.removeListener(_closeWhenDone);
    super.dispose();
  }

  /// The sheet closes once every meeting has been handled.
  void _closeWhenDone() {
    if (model.total > 0 || model.reviews.isNotEmpty) {
      _hadWork = true;
      return;
    }
    if (_hadWork && mounted && !_closing) {
      _closing = true;
      Navigator.of(context).pop();
    }
  }

  Future<void> _skipAll() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr(context, "Skip all meeting follow-ups?")),
        content: Text(
          tr(context, "Your meetings and tasks already added will stay."),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(tr(context, "Cancel")),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(tr(context, "Skip all")),
          ),
        ],
      ),
    );
    if (ok == true) model.skipAll();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: model,
    builder: (context, _) {
      final shown = model.reviews
          .where(
            (r) =>
                model.indicesOf(r).any((i) => !model.skipsOf(r).contains(i)) ||
                model.reviewErrors.containsKey(_Followups.keyOf(r)),
          )
          .toList();
      final groups = groupByProject(shown);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 8, 4),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    tr(context, "Meeting follow-ups"),
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w700,
                      color: ink,
                    ),
                  ),
                ),
                if (model.head != null && shown.isNotEmpty)
                  TextButton(
                    onPressed: _skipAll,
                    child: Text(tr(context, "Skip all")),
                  ),
                IconButton(
                  tooltip: tr(context, "Close"),
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
          ),
          if (!model.loaded && model.syncing)
            const LinearProgressIndicator(minHeight: 2),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 12, 24),
              children: [
                if (model.error != null)
                  _ErrorLine(
                    text: model.error!,
                    action: tr(context, "Retry"),
                    onPressed: () => model.sync(),
                  ),
                if (!model.loaded && model.error == null)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      tr(context, "Checking meetings…"),
                      style: const TextStyle(color: mutedInk),
                    ),
                  ),
                for (final (i, group) in groups.indexed)
                  if (group.key case final project?)
                    _ProjectGroup(
                      key: ValueKey('project/$project'),
                      model: model,
                      group: group,
                      ruled: i > 0,
                    )
                  else
                    _MeetingGroup(
                      key: ValueKey(_Followups.keyOf(group.reviews.single)),
                      model: model,
                      review: group.reviews.single,
                      // Meetings without a project start below the last one.
                      ruled: i > 0 && groups[i - 1].key != null,
                    ),
                if (model.before != null)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: model.loadingOlder ? null : model.loadOlder,
                      child: Text(
                        model.loadingOlder
                            ? tr(context, "Loading older reviews…")
                            : tr(context, "Older reviews"),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 180),
            child: model.lastSkip == null
                ? const SizedBox.shrink()
                : Container(
                    key: const ValueKey('skip-undo'),
                    color: ink,
                    padding: const EdgeInsets.fromLTRB(20, 4, 8, 4),
                    child: SafeArea(
                      top: false,
                      child: Row(
                        children: [
                          Expanded(
                            child: Semantics(
                              liveRegion: true,
                              child: Text(
                                tr(context, "Skipped"),
                                style: const TextStyle(color: Colors.white),
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: model.undoSkip,
                            style: TextButton.styleFrom(
                              foregroundColor: const Color(0xfff2c14e),
                            ),
                            child: Text(tr(context, "Undo")),
                          ),
                        ],
                      ),
                    ),
                  ),
          ),
        ],
      );
    },
  );
}

class _ErrorLine extends StatelessWidget {
  const _ErrorLine({
    required this.text,
    required this.action,
    required this.onPressed,
  });
  final String text;
  final String? action;
  final VoidCallback? onPressed;
  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          text,
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      ),
      if (action != null)
        TextButton(onPressed: onPressed, child: Text(action!)),
    ],
  );
}

/// One project's meetings under a header with the project's open count and
/// actions for all of them. The header folds the meetings away.
class _ProjectGroup extends StatefulWidget {
  const _ProjectGroup({
    super.key,
    required this.model,
    required this.group,
    required this.ruled,
  });
  final _Followups model;
  final FollowupGroup group;

  /// Whether a rule separates this project from what is above it.
  final bool ruled;
  @override
  State<_ProjectGroup> createState() => _ProjectGroupState();
}

class _ProjectGroupState extends State<_ProjectGroup>
    with SingleTickerProviderStateMixin {
  bool get open => !widget.model.folded.contains(widget.group.key);
  late final AnimationController fold = AnimationController(
    vsync: this,
    value: open ? 1 : 0,
  )..addStatusListener((_) => setState(() {}));
  late final turns = fold.drive(Tween(begin: 0.0, end: .25));

  @override
  void dispose() {
    fold.dispose();
    super.dispose();
  }

  /// Folds or unfolds from wherever the motion is, so a second tap mid-way
  /// turns it around without a jump.
  void toggle() {
    final folded = widget.model.folded;
    final key = widget.group.key!;
    if (!folded.remove(key)) folded.add(key);
    if (reduceMotion(context)) {
      fold.value = open ? 1 : 0;
    } else if (open) {
      fold.animateTo(1, duration: motionState, curve: easeOutQuart);
    } else {
      // Backwards, so a folded group reports dismissed and drops its rows.
      fold.animateBack(0, duration: motionState, curve: easeOutQuart);
    }
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final model = widget.model;
    final group = widget.group;
    final count = model.waitingIn(group.reviews);
    final meetings = group.reviews.where(
      (r) =>
          model.previews.containsKey(_Followups.keyOf(r)) &&
          model.waiting(r).isNotEmpty,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.ruled) const Divider(height: _rule),
        Padding(
          // A rule brings its own space: the name then sits as far below it
          // as a meeting title does below its rule.
          padding: EdgeInsets.only(top: widget.ruled ? 0 : 8),
          child: Row(
            children: [
              Expanded(
                child: InkWell(
                  onTap: toggle,
                  borderRadius: BorderRadius.circular(10),
                  child: Semantics(
                    button: true,
                    expanded: open,
                    label: count == 0
                        ? group.label
                        : '${group.label}, '
                              '${followupCount(context, count, meetings.length)}',
                    excludeSemantics: true,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 48),
                      child: Row(
                        children: [
                          // Hangs in the step indent, so the project name
                          // lines up with its meetings' titles.
                          SizedBox(
                            width: _step,
                            // The open chevron's ink starts on the text edge.
                            child: Transform.translate(
                              offset: const Offset(-5, 0),
                              child: RotationTransition(
                                turns: turns,
                                child: const Icon(
                                  Icons.chevron_right_rounded,
                                  size: _step,
                                  color: mutedInk,
                                ),
                              ),
                            ),
                          ),
                          Expanded(
                            // Name and count share a baseline.
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.baseline,
                              textBaseline: TextBaseline.alphabetic,
                              children: [
                                Expanded(
                                  child: Text(
                                    group.label,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w600,
                                      color: ink,
                                    ),
                                  ),
                                ),
                                // One column for every project's count.
                                SizedBox(
                                  width: 40,
                                  child: Text(
                                    count == 0 ? '' : '$count',
                                    textAlign: TextAlign.end,
                                    maxLines: 1,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      color: mutedInk,
                                      fontFeatures: [
                                        FontFeature.tabularFigures(),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              // The same columns as each suggestion's Skip and Add.
              IconButton(
                tooltip: tr(context, "Skip all"),
                onPressed: count == 0
                    ? null
                    : () => model.skipMeetings(group.reviews),
                icon: const Icon(Icons.close, color: mutedInk),
              ),
              IconButton.filledTonal(
                tooltip: tr(context, "Add {0} to today", [count]),
                onPressed: count == 0
                    ? null
                    : () => model.addMeetings(group.reviews),
                icon: const Icon(Icons.add),
              ),
            ],
          ),
        ),
        if (fold.status != AnimationStatus.dismissed)
          SizeTransition(
            sizeFactor: fold,
            alignment: AlignmentDirectional.topStart,
            child: FadeTransition(
              opacity: fold,
              child: Padding(
                padding: const EdgeInsets.only(left: _step),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final r in group.reviews)
                      _MeetingGroup(
                        key: ValueKey(_Followups.keyOf(r)),
                        model: model,
                        review: r,
                      ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// The indent of one level: a meeting under its project, a suggestion under
/// its meeting.
const _step = 20.0;

/// The space a rule between projects takes.
const _rule = 17.0;

/// A meeting and its suggestions, shown open, as faint steps of the tasks
/// they would become.
class _MeetingGroup extends StatelessWidget {
  const _MeetingGroup({
    super.key,
    required this.model,
    required this.review,
    this.ruled = false,
  });
  final _Followups model;
  final Map<String, dynamic> review;
  final bool ruled;

  void _transcript(BuildContext context, Map action) {
    final preview = model.previews[_Followups.keyOf(review)];
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          '${action['todo_text'] ?? action['text']}',
          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600),
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // The short to-do is the title; the analyzer's fuller wording sits here.
              if (action['todo_text'] != null &&
                  action['todo_text'] != action['text'])
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    '${action['text']}',
                    style: const TextStyle(fontSize: 15, color: ink),
                  ),
                ),
              for (final e in action['evidence'] as List? ?? const [])
                MynitPassage(
                  meeting: review['meeting_id'],
                  revision: preview?['transcript_revision'],
                  evidence: e as Map,
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(tr(context, "Close")),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final key = _Followups.keyOf(review);
    final waiting = model.waiting(review);
    final stamp = DateTime.tryParse(review['reviewed_at']?.toString() ?? '');
    final actions = model.actionsOf(review);
    final skipped = model.skipsOf(review);
    // "Add all" centres on the title's first line, not on title and date together, with its
    // 48 px target kept and the title where it sits without the button.
    final addAll = waiting.length >= 2;
    final titleLine = MediaQuery.textScalerOf(context).scale(16) * 1.375;
    final titleTop = addAll ? math.max(0.0, (48 - titleLine) / 2) : 0.0;
    final buttonTop = addAll ? math.max(0.0, (titleLine - 48) / 2) : 0.0;
    final body = Padding(
      padding: EdgeInsets.only(top: 14 - titleTop, bottom: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(top: titleTop),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        review['title'] as String? ?? '',
                        style: const TextStyle(
                          fontSize: 16,
                          height: 1.375,
                          fontWeight: FontWeight.w600,
                          color: ink,
                        ),
                      ),
                      if (stamp != null)
                        Text(
                          tr(context, "Reviewed {0}", [
                            DateFormat.yMMMd().format(stamp.toLocal()),
                          ]),
                          style: const TextStyle(fontSize: 13, color: mutedInk),
                        ),
                    ],
                  ),
                ),
              ),
              if (addAll)
                Padding(
                  padding: EdgeInsets.only(top: buttonTop),
                  child: TextButton(
                    // The label ends on the Add buttons' edge below it.
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.only(left: 12, right: 4),
                      minimumSize: const Size(0, 48),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    onPressed: () => model.add(review, waiting),
                    child: Text(tr(context, "Add all")),
                  ),
                ),
            ],
          ),
          if (model.fetching(review) && actions.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 10),
              child: LinearProgressIndicator(minHeight: 2),
            ),
          if (model.previewErrors[key] case final error?)
            _ErrorLine(
              text: error,
              action: tr(context, "Reload"),
              onPressed: () => model.fetch(review),
            ),
          if (model.reviewErrors[key] case final error?)
            _ErrorLine(text: error, action: null, onPressed: null),
          for (final i in model.indicesOf(review))
            if (!skipped.contains(i) && i < actions.length)
              _Suggestion(
                action: actions[i] as Map,
                added: model.pushed(review, i),
                waitingToAdd: model.waitingToAdd(review).contains(i),
                onAdd: () => model.add(review, [i]),
                onSkip: () => model.skip(review, i),
                onTranscript: () => _transcript(context, actions[i] as Map),
              ),
        ],
      ),
    );
    if (!ruled) return body;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Divider(height: _rule),
        body,
      ],
    );
  }
}

class _Suggestion extends StatelessWidget {
  const _Suggestion({
    required this.action,
    required this.added,
    required this.waitingToAdd,
    required this.onAdd,
    required this.onSkip,
    required this.onTranscript,
  });
  final Map action;
  final bool added, waitingToAdd;
  final VoidCallback onAdd, onSkip, onTranscript;

  @override
  Widget build(BuildContext context) {
    final text = '${action['todo_text'] ?? action['text']}';
    final meta = [
      action['owner'],
      action['due_date'],
    ].whereType<String>().where((s) => s.trim().isNotEmpty).join(' · ');
    final hasEvidence = (action['evidence'] as List?)?.isNotEmpty ?? false;
    return Padding(
      // Indented one step level under the meeting, like a step of a task.
      padding: const EdgeInsets.only(left: _step, top: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 32,
            height: 40,
            child: Icon(
              added
                  ? Icons.check_box_rounded
                  : Icons.check_box_outline_blank_rounded,
              size: 22,
              color: added ? amber : ink.withValues(alpha: .3),
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 9),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    text,
                    style: TextStyle(
                      fontSize: 15,
                      height: 1.35,
                      color: added ? mutedInk : ink.withValues(alpha: .78),
                    ),
                  ),
                  if (added)
                    Text(
                      waitingToAdd
                          ? tr(context, "Waiting to add")
                          : tr(context, "Added to your Dockit notebook"),
                      style: const TextStyle(fontSize: 13, color: mutedInk),
                    )
                  else if (meta.isNotEmpty || hasEvidence)
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (meta.isNotEmpty)
                          Text(
                            meta,
                            style: const TextStyle(
                              fontSize: 13,
                              color: mutedInk,
                            ),
                          ),
                        if (meta.isNotEmpty && hasEvidence)
                          const Text(
                            '  ·  ',
                            style: TextStyle(fontSize: 13, color: mutedInk),
                          ),
                        if (hasEvidence)
                          InkWell(
                            onTap: onTranscript,
                            borderRadius: BorderRadius.circular(6),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 6),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.format_quote_rounded,
                                    size: 16,
                                    color: amber,
                                  ),
                                  const SizedBox(width: 3),
                                  Text(
                                    tr(context, "Transcript"),
                                    style: const TextStyle(
                                      fontSize: 13,
                                      color: amber,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                ],
              ),
            ),
          ),
          if (!added) ...[
            IconButton(
              tooltip: tr(context, "Skip"),
              onPressed: onSkip,
              icon: const Icon(Icons.close, color: mutedInk),
            ),
            IconButton.filledTonal(
              tooltip: tr(context, "Add to today"),
              onPressed: onAdd,
              icon: const Icon(Icons.add),
            ),
          ],
        ],
      ),
    );
  }
}
