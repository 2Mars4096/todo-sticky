import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';

import '../app.dart' show amber, errorText, ink, mutedInk;
import '../interface_locale.dart';
import '../models/models.dart';
import 'mynit_citation.dart';
import 'task_tile.dart' show backSwipeClearance;

typedef MeetingRequest = Future<Map<String, dynamic>> Function(
  String path, [
  Map<String, dynamic>? body,
]);

/// Suggestions skipped on this device, per account. The server only clears
/// whole meetings, so single skips stay local until their meeting is done.
abstract class MeetingSkipStore {
  Future<Map<String, List<int>>> read();
  Future<void> write(Map<String, List<int>> skips);
}

class MemoryMeetingSkipStore implements MeetingSkipStore {
  Map<String, List<int>> value = {};
  @override
  Future<Map<String, List<int>>> read() async => {
    for (final e in value.entries) e.key: [...e.value],
  };
  @override
  Future<void> write(Map<String, List<int>> skips) async => value = {
    for (final e in skips.entries) e.key: [...e.value],
  };
}

class FileMeetingSkipStore implements MeetingSkipStore {
  FileMeetingSkipStore(this.owner);
  final String owner;

  Future<File> get _file async {
    final dir = await getApplicationSupportDirectory();
    final name = base64Url.encode(utf8.encode(owner)).replaceAll('=', '');
    return File('${dir.path}/meeting-skips-$name.json');
  }

  @override
  Future<Map<String, List<int>>> read() async {
    try {
      final file = await _file;
      if (!await file.exists()) return {};
      final value = jsonDecode(await file.readAsString());
      if (value is! Map) return {};
      return {
        for (final e in value.entries)
          if (e.value is List) '${e.key}': List<int>.from(e.value as List),
      };
    } catch (_) {
      return {};
    }
  }

  @override
  Future<void> write(Map<String, List<int>> skips) async {
    try {
      final file = await _file;
      if (skips.isEmpty) {
        if (await file.exists()) await file.delete();
      } else {
        await file.writeAsString(jsonEncode(skips));
      }
    } catch (_) {}
  }
}

String followupCount(BuildContext context, int suggestions, int meetings) =>
    suggestions == 1
    ? tr(context, "1 follow-up from 1 meeting")
    : meetings == 1
    ? tr(context, "{0} follow-ups from 1 meeting", [suggestions])
    : tr(context, "{0} follow-ups from {1} meetings", [suggestions, meetings]);

/// Reviewed meetings, their suggestions, and what this device has done with
/// them. Shared by the Today line and the review sheet.
class _Followups extends ChangeNotifier {
  _Followups(this.request, this.onAdded, this.store);

  final MeetingRequest request;
  final VoidCallback onAdded;
  final MeetingSkipStore store;

  List<Map<String, dynamic>> reviews = [];
  int? head, before;
  int depth = 1;
  bool loading = false, loaded = false;
  String? error;
  final previews = <String, Map<String, dynamic>>{};
  final previewErrors = <String, String>{};
  final reviewErrors = <String, String>{};
  final skipped = <String, Set<int>>{};
  final busy = <String>{};
  final _requestIds = <String, String>{};
  final _fetching = <String>{};
  final _clearTimers = <String, Timer>{};
  ({String key, int index})? lastSkip;
  Timer? _undoTimer;
  bool _closed = false;

  static String keyOf(Map r) => '${r['meeting_id']}/${r['analysis_id']}';

  void _changed() {
    if (!_closed) notifyListeners();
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

  bool pushed(Map r, int i) {
    final actions = actionsOf(r);
    return i < actions.length && actions[i]['pushed'] == true;
  }

  List<int> waiting(Map r) =>
      indicesOf(r)
          .where((i) => !(skipped[keyOf(r)]?.contains(i) ?? false))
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
    for (final e in saved.entries) {
      skipped[e.key] = e.value.toSet();
    }
    await load();
  }

  Future<void> load({bool older = false}) async {
    if (loading || (older && before == null)) return;
    loading = true;
    error = null;
    _changed();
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
      reviews = rows;
      head = newest;
      before = cursor;
      depth = pages;
      loaded = true;
      final keys = reviews.map(keyOf).toSet();
      previews.removeWhere((k, _) => !keys.contains(k));
    } catch (e) {
      error = errorText(e);
    } finally {
      loading = false;
      _changed();
    }
    unawaited(_fetchPreviews());
  }

  Future<void> _fetchPreviews() async {
    final missing = reviews
        .where((r) => !previews.containsKey(keyOf(r)))
        .where((r) => !_fetching.contains(keyOf(r)))
        .toList();
    var next = 0;
    Future<void> worker() async {
      while (next < missing.length && !_closed) {
        await fetch(missing[next++]);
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
      final value = await request(
        'meetings/${Uri.encodeComponent(r['meeting_id'] as String)}/todo-push',
      );
      if (_closed) return;
      if (value['analysis_id'] != r['analysis_id']) {
        throw StateError(ui("The meeting analysis changed. Refresh the list."));
      }
      previews[key] = value;
      _settle(r, after: Duration.zero);
    } catch (e) {
      previewErrors[key] = errorText(e);
    } finally {
      _fetching.remove(key);
      _changed();
    }
  }

  bool fetching(Map r) => _fetching.contains(keyOf(r));

  Future<void> add(Map<String, dynamic> r, List<int> indices) async {
    final key = keyOf(r);
    final data = previews[key];
    if (data == null || busy.contains(key) || indices.isEmpty) return;
    busy.add(key);
    reviewErrors.remove(key);
    _changed();
    final path =
        'meetings/${Uri.encodeComponent(r['meeting_id'] as String)}/todo-push';
    try {
      final actions = data['actions'] as List;
      for (var start = 0; start < indices.length; start += 40) {
        final chunk = indices.sublist(
          start,
          (start + 40).clamp(0, indices.length),
        );
        final body = {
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
        };
        final requestId = _requestIds.putIfAbsent(jsonEncode(body), newId);
        final receipt = await request(path, {...body, 'request_id': requestId});
        final records = receipt['records'];
        if (receipt['source_revision'] != data['transcript_revision'] ||
            records is! List ||
            !records.whereType<Map>().any(
              (row) =>
                  row['record_type'] == 'task' &&
                  row['record_id'] is String &&
                  RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$')
                      .hasMatch(row['record_id']),
            )) {
          throw StateError(
            ui("Dockit did not confirm these tasks. Reload or retry."),
          );
        }
        for (final i in chunk) {
          actions[i]['pushed'] = true;
        }
        _changed();
      }
      onAdded();
    } catch (e) {
      reviewErrors[key] = errorText(e);
    } finally {
      busy.remove(key);
      _changed();
    }
    // Leave the check marks in view briefly before the meeting goes.
    _settle(r, after: const Duration(milliseconds: 1200));
  }

  void skip(Map<String, dynamic> r, int index) {
    final key = keyOf(r);
    (skipped[key] ??= {}).add(index);
    lastSkip = (key: key, index: index);
    _undoTimer?.cancel();
    _undoTimer = Timer(const Duration(seconds: 6), () {
      lastSkip = null;
      _changed();
    });
    unawaited(_saveSkips());
    _changed();
    // A finished meeting waits out the Undo window before it is cleared.
    _settle(r, after: const Duration(seconds: 6));
  }

  void undoSkip() {
    final last = lastSkip;
    if (last == null) return;
    skipped[last.key]?.remove(last.index);
    if (skipped[last.key]?.isEmpty ?? false) skipped.remove(last.key);
    _clearTimers.remove(last.key)?.cancel();
    lastSkip = null;
    _undoTimer?.cancel();
    unawaited(_saveSkips());
    _changed();
  }

  Future<void> _saveSkips() => store.write({
    for (final e in skipped.entries)
      if (e.value.isNotEmpty) e.key: e.value.toList()..sort(),
  });

  /// Clears a meeting on the server once nothing of it is waiting.
  void _settle(Map<String, dynamic> r, {required Duration after}) {
    final key = keyOf(r);
    if (!previews.containsKey(key) || waiting(r).isNotEmpty) return;
    if (r['sequence'] is! int) return;
    _clearTimers.remove(key)?.cancel();
    _clearTimers[key] = Timer(after, () {
      _clearTimers.remove(key);
      if (!_closed && waiting(r).isEmpty) unawaited(clear(r));
    });
  }

  Future<void> clear(Map<String, dynamic> r) async {
    final key = keyOf(r);
    if (busy.contains(key)) return;
    busy.add(key);
    reviewErrors.remove(key);
    _changed();
    try {
      await request('todo-reviews/clear', {
        'through': r['sequence'],
        'meeting_id': r['meeting_id'],
      });
      if (_closed) return;
      reviews.removeWhere((row) => keyOf(row) == key);
      previews.remove(key);
      if (skipped.remove(key) != null) unawaited(_saveSkips());
      if (lastSkip?.key == key) lastSkip = null;
    } catch (e) {
      reviewErrors[key] = errorText(e);
    } finally {
      busy.remove(key);
      _changed();
    }
  }

  Future<bool> skipAll() async {
    final through = head;
    if (through == null || loading) return false;
    loading = true;
    error = null;
    _changed();
    try {
      await request('todo-reviews/clear', {'through': through});
      if (_closed) return true;
      reviews = reviews.where((r) => (r['sequence'] as int) > through).toList();
      before = null;
      skipped.clear();
      lastSkip = null;
      for (final timer in _clearTimers.values) {
        timer.cancel();
      }
      _clearTimers.clear();
      unawaited(_saveSkips());
      return true;
    } catch (e) {
      error = errorText(e);
      return false;
    } finally {
      loading = false;
      _changed();
    }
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
  final MeetingSkipStore? skips;
  const MeetingFollowups({
    super.key,
    required this.request,
    required this.onAdded,
    this.skips,
  });
  @override
  State<MeetingFollowups> createState() => _MeetingFollowupsState();
}

class _MeetingFollowupsState extends State<MeetingFollowups>
    with WidgetsBindingObserver {
  late final _Followups model;
  Timer? timer;

  @override
  void initState() {
    super.initState();
    model = _Followups(
      (path, [body]) => widget.request(path, body),
      () => widget.onAdded(),
      widget.skips ?? MemoryMeetingSkipStore(),
    );
    WidgetsBinding.instance.addObserver(this);
    model.start();
    timer = Timer.periodic(const Duration(minutes: 1), (_) {
      if (WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        model.load();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) model.load();
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    model.dispose();
    super.dispose();
  }

  Future<void> open() => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    backgroundColor: Theme.of(context).colorScheme.surface,
    builder: (_) => FractionallySizedBox(
      heightFactor: .92,
      child: _ReviewSheet(model: model),
    ),
  );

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
  const _ReviewSheet({required this.model});
  final _Followups model;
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
    if (_hadWork && !model.loading && mounted && !_closing) {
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
    if (ok == true) await model.skipAll();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: model,
    builder: (context, _) {
      final shown = model.reviews
          .where(
            (r) =>
                model
                    .indicesOf(r)
                    .any(
                      (i) =>
                          !(model.skipped[_Followups.keyOf(r)]?.contains(i) ??
                              false),
                    ) ||
                model.reviewErrors.containsKey(_Followups.keyOf(r)),
          )
          .toList();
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
                    onPressed: model.loading ? null : _skipAll,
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
          if (model.loading) const LinearProgressIndicator(minHeight: 2),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 12, 24),
              children: [
                if (model.error != null)
                  _ErrorLine(
                    text: model.error!,
                    action: tr(context, "Retry"),
                    onPressed: () => model.load(),
                  ),
                if (!model.loaded && model.error == null)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      tr(context, "Checking meetings…"),
                      style: const TextStyle(color: mutedInk),
                    ),
                  ),
                for (final r in shown)
                  _MeetingGroup(
                    key: ValueKey(_Followups.keyOf(r)),
                    model: model,
                    review: r,
                  ),
                if (model.before != null)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: model.loading
                          ? null
                          : () => model.load(older: true),
                      child: Text(
                        model.loading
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

/// A meeting and its suggestions, shown open, as faint steps of the tasks
/// they would become.
class _MeetingGroup extends StatelessWidget {
  const _MeetingGroup({super.key, required this.model, required this.review});
  final _Followups model;
  final Map<String, dynamic> review;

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
            children: [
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
    final busy = model.busy.contains(key);
    final waiting = model.waiting(review);
    final stamp = DateTime.tryParse(review['reviewed_at']?.toString() ?? '');
    final actions = model.actionsOf(review);
    final skipped = model.skipped[key] ?? const <int>{};
    return Padding(
      padding: const EdgeInsets.only(top: 14, bottom: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      review['title'] as String? ?? '',
                      style: const TextStyle(
                        fontSize: 16,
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
              if (waiting.length >= 2)
                TextButton(
                  onPressed: busy ? null : () => model.add(review, waiting),
                  child: Text(tr(context, "Add all")),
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
            _ErrorLine(
              text: error,
              // A failed add is retried with its own button.
              action: waiting.isEmpty ? tr(context, "Retry") : null,
              onPressed: busy ? null : () => model.clear(review),
            ),
          for (final i in model.indicesOf(review))
            if (!skipped.contains(i) && i < actions.length)
              _Suggestion(
                action: actions[i] as Map,
                added: model.pushed(review, i),
                busy: busy,
                onAdd: () => model.add(review, [i]),
                onSkip: () => model.skip(review, i),
                onTranscript: () => _transcript(context, actions[i] as Map),
              ),
        ],
      ),
    );
  }
}

class _Suggestion extends StatelessWidget {
  const _Suggestion({
    required this.action,
    required this.added,
    required this.busy,
    required this.onAdd,
    required this.onSkip,
    required this.onTranscript,
  });
  final Map action;
  final bool added, busy;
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
      padding: const EdgeInsets.only(left: 20, top: 4),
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
                      tr(context, "Added to your Dockit notebook"),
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
              onPressed: busy ? null : onSkip,
              icon: const Icon(Icons.close, color: mutedInk),
            ),
            IconButton.filledTonal(
              tooltip: tr(context, "Add to today"),
              onPressed: busy ? null : onAdd,
              icon: const Icon(Icons.add),
            ),
          ],
        ],
      ),
    );
  }
}
