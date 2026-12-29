import '../interface_locale.dart';

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../models/models.dart';
import '../state/sticky_store.dart';
import 'sync_merge.dart';
import 'workspace_assignment.dart';
export 'sync_merge.dart';

const dianeSharedOrigin = 'https://dear-diane-202610-api.web.app';
String selectedSharedServiceOrigin(String current, bool cutover) {
  if (!cutover) return current;
  if (current.isEmpty ||
      current ==
          'https://sticky-todo-sync-507920948662.asia-southeast1.run.app') {
    return dianeSharedOrigin;
  }
  return current;
}

Uri accountConfigurationUri(String origin) => Uri.parse(
  '$origin${origin == dianeSharedOrigin ? '/api/connected-apps/config?appId=todo' : '/v1/config'}',
);

({String date, String taskId})? datedNotebookTask(String id) {
  final match = RegExp(
    r'^notebook\.(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_-]{1,128})$',
  ).firstMatch(id);
  return match == null ? null : (date: match[1]!, taskId: match[2]!);
}

String? parseTodoTaskLink(String value) {
  final uri = Uri.tryParse(value);
  if (uri == null ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment) {
    return null;
  }
  final parts = uri.pathSegments;
  String? id;
  if (['todo-sticky', 'todo-sticky-preview'].contains(uri.scheme) &&
      uri.host == 'task' &&
      parts.length == 1) {
    id = parts.single;
  } else if (uri.scheme == 'https' &&
      uri.origin == 'https://dockit.pipedreams.work' &&
      parts.length == 2 &&
      parts.first == 'tasks') {
    id = parts.last;
  } else if (uri.scheme == 'https' &&
      uri.origin == dianeSharedOrigin &&
      parts.length == 4 &&
      parts.take(3).join('/') == 'apps/todo/tasks') {
    id = parts.last;
  }
  return id != null &&
          RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$').hasMatch(id)
      ? id
      : null;
}

/// Returns only metadata updates. Task bodies and old account keys stay untouched.
Map<String, dynamic> verifiedSharedOwnerMigration(
  Map<String, dynamic> metadata, {
  required String origin,
  required String projectId,
  required String uid,
  required Map<String, dynamic> identity,
}) {
  final previous = metadata['owner'];
  final next = '$projectId:$uid';
  if (previous == null || previous == next) return {};
  final aliases = identity['legacyAccounts'];
  if (origin != dianeSharedOrigin ||
      projectId != 'dear-diane-202610' ||
      identity['owner'] != uid ||
      identity['appId'] != 'todo' ||
      aliases is! List ||
      !aliases.any(
        (entry) =>
            entry is Map &&
            entry['appId'] == 'todo' &&
            '${entry['projectId']}:${entry['owner']}' == previous,
      )) {
    throw StateError(
      ui(
        "This notebook belongs to another account. The shared service has not verified its original account link.",
      ),
    );
  }
  final prefix = 'account:$previous:';
  final candidates = metadata.entries
      .where((entry) => entry.key.startsWith(prefix))
      .toList();
  for (final entry in candidates) {
    syncOrigin(entry.key.substring(prefix.length));
    final value = object(entry.value);
    if (value['enabled'] is! bool ||
        value['baseline'] is! Map ||
        value['pending'] is! Map ||
        value['conflicts'] is! List) {
      throw StateError(
        ui("Original sync metadata needs recovery. Local notes are unchanged."),
      );
    }
  }
  if (candidates.map((entry) => canonicalJson(entry.value)).toSet().length >
      1) {
    throw StateError(
      ui(
        "Several original sync histories need review. Baselines and offline changes were kept.",
      ),
    );
  }
  final target = 'account:$next:$origin';
  final updates = <String, dynamic>{};
  if (candidates.isNotEmpty) {
    final source = candidates.first;
    if (metadata.containsKey(target) &&
        canonicalJson(metadata[target]) != canonicalJson(source.value)) {
      throw StateError(
        ui(
          "The shared account has different saved sync history. Existing copies were kept for review.",
        ),
      );
    }
    if (!metadata.containsKey(target)) {
      updates[target] = jsonDecode(jsonEncode(source.value));
    }
    final receipt = 'shared-owner-migration:$next';
    if (!metadata.containsKey(receipt)) {
      updates[receipt] = {
        'fromOwner': previous,
        'toOwner': next,
        'sourceKey': source.key,
        'targetKey': target,
        'verifiedAt': DateTime.now().toIso8601String(),
      };
    }
  }
  updates['owner'] = next;
  return updates;
}

String syncOrigin(String value) {
  final uri = Uri.parse(value.trim());
  final local = ['localhost', '127.0.0.1', '::1'].contains(uri.host);
  if (!uri.hasAuthority ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment ||
      (uri.path.isNotEmpty && uri.path != '/') ||
      (uri.scheme != 'https' && !(uri.scheme == 'http' && local))) {
    throw FormatException(
      ui(
        "Enter the HTTPS service origin, such as https://sticky-sync.example.com.",
      ),
    );
  }
  return uri.origin;
}

class CloudFailure implements Exception {
  final int status;
  final String message;

  /// The machine-readable error from Google APIs, such as
  /// `INVALID_REFRESH_TOKEN`; never shown to people.
  final String? reason;
  CloudFailure(this.status, this.message, {this.reason});
  @override
  String toString() => message;
}

class CloudTransport {
  final http.Client client;
  CloudTransport({http.Client? client}) : client = client ?? http.Client();
  Future<Map<String, dynamic>> request(
    Uri uri, {
    String method = 'GET',
    Map<String, dynamic>? body,
    Map<String, String>? form,
    String? token,
    Duration timeout = const Duration(seconds: 25),
    Map<String, String> headers = const {},
  }) async {
    final request = http.Request(method, uri)..followRedirects = false;
    request.headers.addAll(headers);
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (form != null) {
      request.bodyFields = form;
    } else if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    try {
      return await (() async {
        final response = await client.send(request);
        final bytes = <int>[];
        await for (final chunk in response.stream) {
          if (bytes.length + chunk.length > 16 * 1024 * 1024) {
            throw CloudFailure(
              413,
              'The service response is too large. No local notes were changed.',
            );
          }
          bytes.addAll(chunk);
        }
        Map<String, dynamic> data;
        try {
          data = object(jsonDecode(utf8.decode(bytes)));
        } catch (_) {
          throw CloudFailure(
            response.statusCode,
            'The service returned an unreadable response. Try again.',
          );
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          final detail = data['detail'];
          final message = response.statusCode == 409
              ? ui(
                  "This note changed on another device. Sync again to review both versions.",
                )
              : response.statusCode == 401
              ? ui("Your account session expired. Sign in again.")
              : detail is String
              ? detail
              : ui("The account request failed ({0}). Try again.", [
                  response.statusCode,
                ]);
          final google = data['error'];
          throw CloudFailure(
            response.statusCode,
            message,
            reason: google is Map && google['message'] is String
                ? google['message'] as String
                : null,
          );
        }
        return data;
      })().timeout(timeout);
    } on TimeoutException {
      throw CloudFailure(
        408,
        'The account service took too long to respond. Your local notes are safe.',
      );
    } on http.ClientException {
      throw CloudFailure(
        0,
        'The account service is unreachable. Your notes remain available offline.',
      );
    }
  }

  void close() => client.close();
}

class SyncRecord {
  final String key;
  final int revision;
  final bool deleted;
  final Map<String, dynamic>? payload;
  final String mutationId;
  final String updatedAt;
  SyncRecord({
    required this.key,
    required this.revision,
    required this.deleted,
    required this.payload,
    required this.mutationId,
    required this.updatedAt,
  });
  factory SyncRecord.fromJson(Map<String, dynamic> j) {
    final key = j['key'];
    if (key is! String ||
        !RegExp(r'^(day:\d{4}-\d{2}-\d{2}|goals|focus:[A-Za-z0-9_-]{1,128})$')
            .hasMatch(key) ||
        j['revision'] is! int ||
        (j['revision'] as int) < 1 ||
        j['deleted'] is! bool ||
        (j['deleted'] == true ? j['payload'] != null : j['payload'] is! Map)) {
      throw FormatException(ui("The service returned an invalid sync record."));
    }
    if (key.startsWith('day:')) parseDate(key.substring(4));
    if (j['deleted'] != true) validateSyncPayload(key, object(j['payload']));
    return SyncRecord(
      key: key,
      revision: j['revision'] as int,
      deleted: j['deleted'] as bool,
      payload: j['payload'] == null ? null : object(j['payload']),
      mutationId: j['mutationId'] as String? ?? '',
      updatedAt: j['updatedAt'] as String? ?? '',
    );
  }
  Map<String, dynamic> toJson() => {
    'key': key,
    'revision': revision,
    'deleted': deleted,
    'payload': payload,
    'mutationId': mutationId,
    'updatedAt': updatedAt,
  };
  Map<String, dynamic> get baseline => {
    'revision': revision,
    'deleted': deleted,
    'payload': payload,
  };
}

/// Validate the entire download before any local record can be applied. Model
/// defaults are useful for local migrations but must not turn a partial remote
/// response into a request to erase a date or a goal list.
void validateSyncPayload(String key, Map<String, dynamic> payload) {
  Never invalid() => throw FormatException(
    ui("The service returned an invalid note. No local data was changed."),
  );
  void fields(
    Map<String, dynamic> value,
    Set<String> required,
    Set<String> allowed,
  ) {
    if (!required.every(value.containsKey) ||
        value.keys.any((key) => !allowed.contains(key))) {
      invalid();
    }
  }

  bool id(Object? value) =>
      value is String && RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(value);
  bool text(Object? value, {bool multiline = false, bool allowBlank = false}) =>
      value is String &&
      (allowBlank || value.trim().isNotEmpty) &&
      value.length <= 5000 &&
      (multiline || !RegExp(r'[\r\n]').hasMatch(value));
  void date(Object? value) {
    if (value is! String) invalid();
    parseDate(value);
  }

  if (utf8.encode(jsonEncode(payload)).length > 600000) invalid();
  if (key.startsWith('day:')) {
    fields(payload, {'date', 'tasks'}, {'date', 'tasks'});
    if (payload['date'] != key.substring(4)) invalid();
    date(payload['date']);
    final ids = <String>{};
    var count = 0;
    void tasks(Object? value, int depth) {
      if (value is! List || depth > 12) invalid();
      for (final raw in value) {
        final item = object(raw);
        fields(
          item,
          {'id', 'text', 'status', 'subtasks'},
          {
            'id',
            'text',
            'status',
            'subtasks',
            'finish',
            'goalId',
            'goalStepId',
          },
        );
        if (!id(item['id']) ||
            !ids.add(item['id'] as String) ||
            ++count > 2000 ||
            !text(item['text'], allowBlank: true, multiline: true) ||
            !TaskStatus.values.any((status) => status.name == item['status'])) {
          invalid();
        }
        if (item.containsKey('goalId') && !id(item['goalId'])) invalid();
        if (item.containsKey('goalStepId') &&
            (!id(item['goalStepId']) || !id(item['goalId']))) {
          invalid();
        }
        if (item['finish'] != null) {
          // Finish keys this client does not know (a newer client's fields)
          // are kept as they are, so they do not make the note invalid.
          final finish = object(item['finish']);
          // The shared brief shape; keys inside it that this client does
          // not know are kept.
          if (finish.containsKey('brief') && !validBrief(finish['brief'])) {
            invalid();
          }
          if (finish.containsKey('doneWhen') &&
              (finish['doneWhen'] is! String ||
                  (finish['doneWhen'] as String).length > 5000)) {
            invalid();
          }
          for (final name in ['by', 'originalBy']) {
            if (finish.containsKey(name) && finish[name] != '') {
              date(finish[name]);
            }
          }
          if (finish.containsKey('reviewReady') &&
              finish['reviewReady'] is! bool) {
            invalid();
          }
          if (finish.containsKey('deadlineChanges')) {
            final changes = finish['deadlineChanges'];
            if (changes is! List || changes.length > 500) invalid();
            for (final rawChange in changes) {
              final change = object(rawChange);
              fields(change, {'from', 'to', 'at'}, {'from', 'to', 'at'});
              for (final name in ['from', 'to']) {
                if (change[name] != null) date(change[name]);
              }
              if (!text(change['at']) ||
                  (change['at'] as String).length > 100) {
                invalid();
              }
            }
          }
        }
        tasks(item['subtasks'], depth + 1);
      }
    }

    tasks(payload['tasks'], 0);
  } else if (key == 'goals') {
    fields(payload, {'targets', 'recurring'}, {'targets', 'recurring'});
    for (final name in ['targets', 'recurring']) {
      final items = payload[name];
      if (items is! List || items.length > 2000) invalid();
      final ids = <String>{};
      for (final raw in items) {
        final item = object(raw);
        fields(item, {'id', 'text', 'done'}, {'id', 'text', 'done', 'plan'});
        if (!id(item['id']) ||
            !ids.add(item['id'] as String) ||
            !text(item['text'], multiline: true) ||
            item['done'] is! bool) {
          invalid();
        }
        if (item.containsKey('plan')) {
          final plan = item['plan'];
          if (plan is! List || plan.length > 200) invalid();
          final stepIds = <String>{};
          for (final rawStep in plan) {
            final step = object(rawStep);
            fields(step, {'id', 'text'}, {'id', 'text'});
            if (!id(step['id']) ||
                !stepIds.add(step['id'] as String) ||
                !text(step['text'], multiline: true)) {
              invalid();
            }
          }
        }
      }
    }
  } else {
    const names = {
      'id',
      'taskId',
      'taskText',
      'durationMinutes',
      'completedAt',
      'vehicleCode',
      'orbitIndex',
      'orbitLabel',
    };
    fields(payload, names, {...names, ..._focusFields});
    if (!id(payload['id']) || payload['id'] != key.substring(6)) invalid();
    if (payload.containsKey('goalId') && !id(payload['goalId'])) invalid();
    for (final name in ['taskId', 'taskText', 'vehicleCode', 'orbitLabel']) {
      if (!text(payload[name])) invalid();
    }
    for (final name in ['durationMinutes', 'completedAt', 'orbitIndex']) {
      final value = payload[name];
      if (value is! num ||
          !value.isFinite ||
          value < 0 ||
          value > 1000000000000000 ||
          value != value.roundToDouble()) {
        invalid();
      }
    }
    if (payload.containsKey('focusedMs')) {
      final elapsed = payload['focusedMs'];
      if (elapsed is! int ||
          elapsed < 0 ||
          elapsed > 1000000000000000 ||
          elapsed > (payload['durationMinutes'] as num) * 60000.0) {
        invalid();
      }
    }
  }
}

const _focusFields = {'goalId', 'focusedMs'};

Map<String, dynamic> _legacyMission(Map<String, dynamic> mission) =>
    {...mission}..removeWhere((field, _) => _focusFields.contains(field));

enum SyncKind { push, pull, ack, conflict, merge }

class SyncAction {
  final String key;
  SyncKind kind;
  final Map<String, dynamic>? local;
  final SyncRecord? remote;
  MergeResult? merge;
  Map<String, dynamic>? ancestor;
  bool hasAncestor = false, atomicTasks = false;
  String? mergeProblem;
  SyncAction(this.key, this.kind, this.local, this.remote);
}

bool containsGoalMetadata(Object? value) {
  if (value is List) return value.any(containsGoalMetadata);
  if (value is! Map) return false;
  if (value.containsKey('goalId') ||
      value.containsKey('goalStepId') ||
      value.containsKey('plan')) {
    return true;
  }
  return value.values.any(containsGoalMetadata);
}

/// Restore fields a v1 client could never see, without overwriting its edits.
/// Equal revisions are essential: newer cloud edits still need normal conflict
/// review. Deleted items and fields the baseline already knew stay deleted.
({Map<String, dynamic>? local, Map<String, dynamic> baseline})?
migrateGoalMetadata(
  Map<String, dynamic>? local,
  SyncRecord remote,
  Map<String, dynamic>? baseline,
) {
  if (baseline == null ||
      baseline['payloadSchemaVersion'] == 2 ||
      baseline['revision'] != remote.revision ||
      baseline['deleted'] == true ||
      remote.deleted ||
      baseline['payload'] is! Map ||
      remote.payload == null) {
    return null;
  }
  final previous = object(baseline['payload']);
  Map<String, dynamic> restore(Map<String, dynamic> candidate) {
    final copy = object(jsonDecode(jsonEncode(candidate)));
    void restoreItems(
      List<dynamic> items,
      List<dynamic> cloud,
      List<dynamic> old, {
      required bool tasks,
    }) {
      Map<String, Map<String, dynamic>> index(List<dynamic> values) {
        final result = <String, Map<String, dynamic>>{};
        void visit(List<dynamic> list) {
          for (final item in list.whereType<Map>()) {
            if (item['id'] is String) {
              result[item['id'] as String] = object(item);
            }
            if (tasks && item['subtasks'] is List) {
              visit(item['subtasks'] as List);
            }
          }
        }

        visit(values);
        return result;
      }

      final cloudById = index(cloud), oldById = index(old);
      void visit(List<dynamic> list) {
        for (final raw in list.whereType<Map>()) {
          final source = cloudById[raw['id']], known = oldById[raw['id']];
          if (source != null && known != null) {
            for (final field in tasks ? ['goalId', 'goalStepId'] : ['plan']) {
              if (!raw.containsKey(field) &&
                  !known.containsKey(field) &&
                  source.containsKey(field) &&
                  (field != 'goalStepId' ||
                      raw['goalId'] == source['goalId'])) {
                raw[field] = jsonDecode(jsonEncode(source[field]));
              }
            }
          }
          if (tasks && raw['subtasks'] is List) visit(raw['subtasks'] as List);
        }
      }

      visit(items);
    }

    if (remote.key.startsWith('day:')) {
      restoreItems(
        copy['tasks'] as List,
        remote.payload!['tasks'] as List,
        previous['tasks'] as List,
        tasks: true,
      );
    } else if (remote.key == 'goals') {
      for (final category in ['targets', 'recurring']) {
        restoreItems(
          copy[category] as List,
          remote.payload![category] as List,
          previous[category] as List,
          tasks: false,
        );
      }
    }
    return copy;
  }

  return (
    local: local == null ? null : restore(local),
    baseline: {
      ...baseline,
      'payload': restore(previous),
      'payloadSchemaVersion': 2,
    },
  );
}

bool emptyRecord(String key, Map<String, dynamic>? payload) {
  if (payload == null) return true;
  if (key.startsWith('day:')) {
    return payload['tasks'] is List && (payload['tasks'] as List).isEmpty;
  }
  if (key == 'goals') {
    return payload['targets'] is List &&
        payload['recurring'] is List &&
        (payload['targets'] as List).isEmpty &&
        (payload['recurring'] as List).isEmpty;
  }
  return false;
}

List<SyncAction> reconcileRecords(
  Map<String, Map<String, dynamic>> local,
  List<SyncRecord> cloud,
  Map<String, dynamic> baseline,
) {
  final remote = {for (final record in cloud) record.key: record};
  final keys = {...local.keys, ...remote.keys, ...baseline.keys}.toList()
    ..sort();
  final actions = <SyncAction>[];
  for (final key in keys) {
    final left = local[key];
    final record = remote[key];
    final right = record?.deleted == true ? null : record?.payload;
    final base = baseline[key] == null ? null : object(baseline[key]);
    if (key.startsWith('focus:')) {
      // Local history retention never authorizes a cloud deletion, even if
      // another client has just enriched a previously downloaded mission.
      if (left == null &&
          base != null &&
          (right == null ||
              (base['deleted'] != true &&
                  base['payload'] is Map &&
                  mapEquals(
                    _legacyMission(object(base['payload'])),
                    _legacyMission(right),
                  )))) {
        continue;
      }
      if (left != null &&
          right != null &&
          mapEquals(_legacyMission(left), _legacyMission(right)) &&
          !mapEquals(left, right)) {
        final conflict = _focusFields.any(
          (field) =>
              left.containsKey(field) &&
              right.containsKey(field) &&
              left[field] != right[field],
        );
        if (!conflict) {
          final combined = {...left, ...right};
          if (mapEquals(combined, left)) {
            actions.add(SyncAction(key, SyncKind.push, left, record));
          } else if (mapEquals(combined, right)) {
            actions.add(SyncAction(key, SyncKind.pull, left, record));
          } else {
            actions.add(
              SyncAction(key, SyncKind.merge, left, record)
                ..merge = MergeResult(combined, const []),
            );
          }
          continue;
        }
      }
    }
    SyncKind kind;
    if (canonicalJson(left) == canonicalJson(right) ||
        (emptyRecord(key, left) && record?.deleted == true)) {
      kind = SyncKind.ack;
    } else if (base == null) {
      kind = emptyRecord(key, left) && record != null
          ? SyncKind.pull
          : record == null
          ? SyncKind.push
          : SyncKind.conflict;
    } else if (record == null && (base['revision'] as int) > 0) {
      kind = SyncKind.conflict;
    } else if (canonicalJson(left) ==
        canonicalJson(base['deleted'] == true ? null : base['payload'])) {
      kind = SyncKind.pull;
    } else if (record?.revision == base['revision']) {
      kind = SyncKind.push;
    } else {
      kind = SyncKind.conflict;
    }
    if (kind == SyncKind.ack && record == null) continue;
    final action = SyncAction(key, kind, left, record);
    if (kind == SyncKind.conflict && record != null) {
      action.ancestor = base?['deleted'] == true
          ? null
          : base?['payload'] as Map<String, dynamic>?;
      action.hasAncestor = base != null;
      action.merge = mergeSyncPayload(
        key,
        action.ancestor,
        left,
        right,
        action.hasAncestor,
      );
      bool valid(Map<String, dynamic>? payload) {
        try {
          if (payload != null) validateSyncPayload(key, payload);
          return true;
        } catch (_) {
          return false;
        }
      }

      if (!valid(action.merge!.payload) && key.startsWith('day:')) {
        action.atomicTasks = true;
        action.merge = mergeSyncPayload(
          key,
          action.ancestor,
          left,
          right,
          action.hasAncestor,
          atomicTasks: true,
        );
      }
      if (action.merge!.issues.isEmpty && valid(action.merge!.payload)) {
        action.kind = SyncKind.merge;
      } else if (action.merge!.issues.isEmpty) {
        action.mergeProblem = 'Combined changes exceed sync limits. Shorten the affected list or plan before syncing.';
      }
    }
    actions.add(action);
  }
  return actions;
}

class AccountSession {
  final String origin, projectId, apiKey, uid, email, idToken, refreshToken;
  final int expiresAt;
  AccountSession({
    required this.origin,
    required this.projectId,
    required this.apiKey,
    required this.uid,
    required this.email,
    required this.idToken,
    required this.refreshToken,
    required this.expiresAt,
  });
  factory AccountSession.fromJson(Map<String, dynamic> j) => AccountSession(
    origin: syncOrigin(j['origin'] as String),
    projectId: j['projectId'] as String,
    apiKey: j['apiKey'] as String,
    uid: j['uid'] as String,
    email: j['email'] as String,
    idToken: j['idToken'] as String,
    refreshToken: j['refreshToken'] as String,
    expiresAt: j['expiresAt'] as int,
  );
  Map<String, dynamic> toJson() => {
    'origin': origin,
    'projectId': projectId,
    'apiKey': apiKey,
    'uid': uid,
    'email': email,
    'idToken': idToken,
    'refreshToken': refreshToken,
    'expiresAt': expiresAt,
  };
  String get owner => '$projectId:$uid';
}

class CloudSyncProgress {
  final String stage;
  final int? page;
  final String? detail;
  final int completed;
  final int? total;
  final DateTime startedAt, updatedAt;
  const CloudSyncProgress({
    required this.stage,
    this.page,
    this.detail,
    required this.completed,
    this.total,
    required this.startedAt,
    required this.updatedAt,
  });
}

String syncConflictFingerprint(SyncAction action) => canonicalJson({
  'key': action.key,
  'local': action.local,
  'remote': action.remote == null
      ? null
      : {
          'revision': action.remote!.revision,
          'deleted': action.remote!.deleted,
          'payload': action.remote!.payload,
        },
});

bool preserveSyncConflict(List<dynamic> copies, SyncAction action) {
  final fingerprint = syncConflictFingerprint(action);
  for (final raw in copies) {
    final copy = object(raw),
        remote = copy['remote'] == null ? null : object(copy['remote']);
    if (canonicalJson({
          'key': copy['key'],
          'local': copy['local'],
          'remote': remote == null
              ? null
              : {
                  'revision': remote['revision'],
                  'deleted': remote['deleted'],
                  'payload': remote['payload'],
                },
        }) ==
        fingerprint) {
      return false;
    }
  }
  copies.add(
    jsonDecode(
      jsonEncode({
        'key': action.key,
        'local': action.local,
        'remote': action.remote?.toJson(),
        'at': DateTime.now().toUtc().toIso8601String(),
      }),
    ),
  );
  // Recovery copies hold whole payloads; keep the newest instead of letting
  // every save grow with months of history.
  while (copies.length > maxSyncConflictCopies) {
    copies.removeAt(0);
  }
  return true;
}

const maxSyncConflictCopies = 30;

class CloudSyncController extends ChangeNotifier {
  static const sessionKey = 'account-session-v1';
  static const pendingLoginKey = 'pending-google-login-v1';
  final StickyStore store;
  final CloudTransport transport;
  final Future<bool> Function(Uri) openBrowser;
  final bool Function() isEditing;
  final Duration pollInterval;
  final Duration syncInterval;
  AccountSession? session;
  String? _remoteCacheKey, _remoteGeneration;
  bool _cachedFocusDetails = false;
  List<Map<String, dynamic>>? _remoteRecords;
  String server = '';
  String message = '';
  String? error;
  bool busy = false, background = false, signingIn = false, ready = false;
  CloudSyncProgress? progress;
  void _report(
    String stage, {
    String? detail,
    int? page,
    int? completed,
    int? total,
  }) {
    final now = DateTime.now(), previous = progress;
    progress = CloudSyncProgress(
      stage: stage,
      page: page,
      detail: detail,
      completed: completed ?? previous?.completed ?? 0,
      total: total ?? previous?.total,
      startedAt: previous?.startedAt ?? now,
      updatedAt: now,
    );
    if (!background) _notify();
  }

  void _advance() {
    final current = progress;
    if (current != null) {
      _report(
        current.stage,
        detail: current.detail,
        page: current.page,
        completed: current.completed + 1,
      );
    }
  }

  List<SyncAction> conflicts = [];
  String? lastSynced;
  bool _waitingForEdit = false;
  String? _acknowledgedContent, _acknowledgedOwner;
  bool get upToDate =>
      enabled &&
      _acknowledgedOwner == session?.owner &&
      _acknowledgedContent != null &&
      _acknowledgedContent == store.syncFingerprint &&
      store.saveError == null;
  Timer? _debounce, _poll, _retryTimer;
  int _failures = 0;
  DateTime? _retryAt;

  /// The last background sync could not reach the service.
  bool offline = false;

  /// Whether the sync host said it stores task briefs (`briefs: true` on its
  /// sync response). Missing means no: an older host refuses a day that
  /// carries `finish.brief`.
  bool hostBriefs = false;

  /// Briefs can be written when this notebook is not synced, or when its
  /// host stores them.
  bool get briefsAllowed => !enabled || hostBriefs;

  void _observeBriefs(bool value) {
    if (hostBriefs == value) return;
    hostBriefs = value;
    notifyListeners();
  }

  static bool _transient(Object cause) =>
      cause is CloudFailure &&
      (cause.status == 0 ||
          cause.status == 408 ||
          cause.status == 429 ||
          cause.status >= 500);
  bool _disposed = false, _applying = false, _active = true, _needsSync = false;
  int _epoch = 0;
  int _localRaceRetries = 0;
  String _lastObserved = '';
  int _observedRevision = -1;
  Future<void> _credentialWrites = Future<void>.value();
  Future<void> _pendingWrites = Future<void>.value();

  Future<void> _writePending(String value) {
    final write = _pendingWrites.then(
      (_) => store.credentials.write(pendingLoginKey, value),
    );
    _pendingWrites = write.catchError((_) {});
    return write;
  }

  CloudSyncController({
    required this.store,
    required this.openBrowser,
    CloudTransport? transport,
    bool Function()? isEditing,
    this.pollInterval = const Duration(milliseconds: 1500),
    this.syncInterval = const Duration(seconds: 15),
  }) : transport = transport ?? CloudTransport(),
       isEditing = isEditing ?? (() => false);

  String get _metadataKey =>
      session == null ? '' : 'account:${session!.owner}:${session!.origin}';
  Map<String, dynamic> get _meta {
    final value = store.syncMetadata[_metadataKey];
    if (value == null) {
      return {
        'enabled': false,
        'baseline': <String, dynamic>{},
        'pending': <String, dynamic>{},
        'conflicts': <dynamic>[],
      };
    }
    final meta = object(value);
    if (meta['enabled'] is! bool ||
        meta['baseline'] is! Map ||
        meta['pending'] is! Map ||
        meta['conflicts'] is! List) {
      throw FormatException(
        ui("Sync metadata needs recovery. Local notes have not changed."),
      );
    }
    for (final entry in object(meta['baseline']).values) {
      final base = object(entry);
      if (base['revision'] is! int || base['deleted'] is! bool) {
        throw FormatException(ui("Sync metadata needs recovery."));
      }
    }
    return meta;
  }

  bool get enabled {
    if (session == null) return false;
    try {
      return _meta['enabled'] == true;
    } catch (_) {
      return false;
    }
  }

  String exportRecovery() => const JsonEncoder.withIndent('  ').convert({
    'schemaVersion': 1,
    'account': session?.email,
    'conflicts': session == null ? [] : _meta['conflicts'],
  });
  void _notify() {
    if (!_disposed) notifyListeners();
  }

  Future<void> initialize() async {
    Map<String, dynamic>? pending;
    try {
      server =
          store.syncMetadata['serviceOrigin'] as String? ??
          const String.fromEnvironment(
            'SYNC_SERVER_URL',
            defaultValue: dianeSharedOrigin,
          );
      if (server.isNotEmpty) server = syncOrigin(server);
      if (const bool.fromEnvironment('DIANE_SHARED_CUTOVER') &&
          store.syncMetadata['sharedServiceCutoverApplied'] != true) {
        final nextOrigin = selectedSharedServiceOrigin(server, true);
        if (nextOrigin != server) {
          store.syncMetadata['serviceOriginBeforeDiane'] = server;
          store.syncMetadata['serviceOrigin'] = nextOrigin;
          store.syncMetadata['sharedServiceCutoverApplied'] = true;
          store.changed();
          await store.flush();
          server = nextOrigin;
        } else if (server == dianeSharedOrigin) {
          store.syncMetadata['sharedServiceCutoverApplied'] = true;
          store.changed();
          await store.flush();
        }
      }

      final raw = await store.credentials.read(sessionKey);
      if (raw != null && raw.isNotEmpty) {
        final restored = AccountSession.fromJson(object(jsonDecode(raw)));
        if (restored.origin == server) session = restored;
      }
      final saved = await store.credentials.read(pendingLoginKey);
      if (saved != null && saved.isNotEmpty) {
        final request = object(jsonDecode(saved));
        final code = RegExp(r'^[A-Za-z0-9_-]{43}$');
        if (session == null &&
            request['origin'] == server &&
            request['expires'] is int &&
            request['expires'] > DateTime.now().millisecondsSinceEpoch &&
            request['verifier'] is String &&
            code.hasMatch(request['verifier']) &&
            request['sessionId'] is String &&
            code.hasMatch(request['sessionId'])) {
          pending = request;
        } else {
          await _writePending('');
        }
      }
      if (session != null) {
        _meta;
        message = enabled ? ui("Sync ready.") : ui("Sync is off.");
      }
    } catch (_) {
      session = null;
      error = ui(
        "The saved account state could not be read. Local notes remain available. Sign in again to reconnect.",
      );
    }
    if (_disposed) return;
    _observe();
    store.addListener(_changed);
    _poll = Timer.periodic(syncInterval, (_) {
      if (_active) unawaited(synchronize(background: true));
    });
    ready = true;
    if (pending != null) unawaited(_signIn(pending));
    _schedule();
    _notify();
  }

  // Serialize secure-store writes. A cancelled request rolls back before the
  // next session is written, so its cleanup cannot erase a newer login.
  Future<bool> _persistSession(AccountSession? next, int epoch) {
    final result = _credentialWrites.then((_) async {
      if (_disposed || epoch != _epoch) return false;
      final previous = session;
      await store.credentials.write(
        sessionKey,
        next == null ? '' : jsonEncode(next.toJson()),
      );
      if (_disposed || epoch != _epoch) {
        await store.credentials.write(
          sessionKey,
          previous == null ? '' : jsonEncode(previous.toJson()),
        );
        return false;
      }
      session = next;
      return true;
    });
    _credentialWrites = result.then<void>(
      (_) {},
      onError: (Object _, StackTrace _) {},
    );
    return result;
  }

  /// The notebook as last seen, only while sync is on.
  void _observe() {
    _observedRevision = store.revision;
    _lastObserved = enabled ? store.syncFingerprint : '';
  }

  void _changed() {
    if (_disposed || !store.ready) return;
    // Save completion, date selection and notices notify without changing
    // notebook data; they must not reserialize the whole notebook.
    if (store.revision == _observedRevision) return;
    _observedRevision = store.revision;
    // Signed out or paused, nothing is sent: skip serializing the notebook.
    // Turning sync on takes a fresh baseline.
    if (!enabled) {
      _lastObserved = '';
      return;
    }
    final next = store.syncFingerprint;
    if (next == _lastObserved) return;
    _lastObserved = next;
    _notify();
    if (_applying) return;
    if (busy) {
      _needsSync = true;
      return;
    }
    _schedule();
  }

  void _schedule() {
    _debounce?.cancel();
    if (enabled && _active && ready) {
      _debounce = Timer(
        const Duration(milliseconds: 900),
        () => unawaited(synchronize(background: true)),
      );
    }
  }

  void _localChangedDuringSync() {
    _needsSync = _localRaceRetries++ == 0;
    message = _needsSync
        ? ui("Local notes changed; checking again")
        : ui("Local notes changed; retrying on the next check");
  }

  void editingFinished() {
    if (!_disposed &&
        ready &&
        !busy &&
        enabled &&
        (_waitingForEdit || !upToDate) &&
        !isEditing()) {
      _schedule();
    }
  }

  void setActive(bool active) {
    if (_active == active) return;
    _active = active;
    if (active) {
      _retryAt = null;
      unawaited(synchronize(background: true));
    } else {
      _debounce?.cancel();
    }
  }

  Future<void> _saveMeta(Map<String, dynamic> meta) async {
    store.syncMetadata[_metadataKey] = meta;
    store.changed();
    await store.flush();
  }

  Future<void> configure(String value) async {
    if (busy || signingIn || session != null) {
      throw StateError(ui("Sign out before changing the sync service."));
    }
    final origin = syncOrigin(value);
    busy = true;
    _notify();
    try {
      final config = await transport.request(accountConfigurationUri(origin));
      if (_disposed) return;
      final firebase = object(config['firebase']);
      if (config['schemaVersion'] != 1 ||
          ['apiKey', 'projectId', 'authDomain', 'appId'].any(
            (key) =>
                firebase[key] is! String || (firebase[key] as String).isEmpty,
          )) {
        throw StateError(
          ui(
            "The service needs its Firebase web configuration before sign-in is available.",
          ),
        );
      }
      store.syncMetadata['serviceOrigin'] = origin;
      store.changed();
      await store.flush();
      server = origin;
      error = null;
      message = ui("Service connected.");
    } finally {
      busy = false;
      _notify();
    }
  }

  String _randomCode() => base64UrlEncode(
    List<int>.generate(32, (_) => Random.secure().nextInt(256)),
  ).replaceAll('=', '');
  void cancelSignIn() {
    _epoch++;
    unawaited(_writePending('').catchError((_) {}));
    signingIn = false;
    message = ui("Sign-in cancelled.");
    _notify();
  }

  Future<void> signIn() => _signIn(null);

  Future<void> _signIn(Map<String, dynamic>? pending) async {
    if (server.isEmpty || busy || signingIn) return;
    final epoch = ++_epoch;
    final origin = server;
    signingIn = true;
    error = null;
    message = origin == dianeSharedOrigin
        ? ui("Finish signing in in your browser, then return here.")
        : ui("Choose your Google account in the browser, then return here.");
    _notify();
    try {
      final config = await transport.request(accountConfigurationUri(origin));
      if (_disposed || epoch != _epoch) return;
      final firebase = object(config['firebase']);
      if (config['schemaVersion'] != 1 ||
          firebase['apiKey'] is! String ||
          firebase['projectId'] is! String ||
          (origin == dianeSharedOrigin &&
              firebase['projectId'] != 'dear-diane-202610')) {
        throw StateError(
          ui("The service has an invalid Firebase configuration."),
        );
      }
      final shared =
          config['login'] is Map &&
          (config['login'] as Map)['exchangePath'] ==
              '/api/connected-apps/auth/exchange';
      final verifier = pending?['verifier'] as String? ?? _randomCode();
      final sessionId = pending?['sessionId'] as String? ?? _randomCode();
      final until = pending == null
          ? DateTime.now().add(const Duration(minutes: 5))
          : DateTime.fromMillisecondsSinceEpoch(pending['expires'] as int);
      if (pending == null) {
        await _writePending(
          jsonEncode({
            'origin': origin,
            'sessionId': sessionId,
            'verifier': verifier,
            'expires': until.millisecondsSinceEpoch,
          }),
        );
        if (_disposed || epoch != _epoch) return;
        final challenge = base64UrlEncode(
          sha256.convert(utf8.encode(verifier)).bytes,
        ).replaceAll('=', '');
        final fragment = Uri(
          queryParameters: {
            'sessionId': sessionId,
            'challenge': challenge,
            'language': currentLanguage,
            if (shared) 'appId': 'todo',
            if (!const bool.fromEnvironment('STICKY_PREVIEW'))
              'returnTo': 'app',
          },
        ).query;
        final approvalOrigin = origin == dianeSharedOrigin
            ? 'https://pipedreams.work'
            : origin;
        if (!await openBrowser(Uri.parse('$approvalOrigin/signin#$fragment'))) {
          throw StateError(ui("Could not open your browser. Try again."));
        }
      }
      while (epoch == _epoch && !_disposed && DateTime.now().isBefore(until)) {
        await Future<void>.delayed(pollInterval);
        if (epoch != _epoch || _disposed) return;
        // Do not consume the one-time handoff while Android has backgrounded us.
        // The browser's return link resumes this activity and polling continues.
        if (!_active) continue;
        final exchange = await transport.request(
          Uri.parse(
            '$origin${shared ? '/api/connected-apps/auth/exchange' : '/v1/auth/exchange'}',
          ),
          method: 'POST',
          body: {
            'sessionId': sessionId,
            'verifier': verifier,
            'language': currentLanguage,
            if (shared) 'appId': 'todo',
          },
        );
        if (epoch != _epoch || _disposed) return;
        if (exchange['customToken'] is! String) continue;
        final apiKey = firebase['apiKey'] as String;
        final auth = await transport.request(
          Uri.https(
            'identitytoolkit.googleapis.com',
            '/v1/accounts:signInWithCustomToken',
            {'key': apiKey},
          ),
          method: 'POST',
          body: {'token': exchange['customToken'], 'returnSecureToken': true},
        );
        if (epoch != _epoch || _disposed) return;
        final lookup = await transport.request(
          Uri.https('identitytoolkit.googleapis.com', '/v1/accounts:lookup', {
            'key': apiKey,
          }),
          method: 'POST',
          body: {'idToken': auth['idToken']},
        );
        if (epoch != _epoch || _disposed) return;
        final users = lookup['users'] as List;
        final user = object(users.single);
        if (user['localId'] is! String ||
            (user['localId'] as String).isEmpty ||
            user['email'] is! String ||
            user['emailVerified'] != true) {
          throw StateError(
            shared
                ? ui("Verify your email address to sync.")
                : ui("Use a verified Google account to sync."),
          );
        }
        // Custom-token sign-in returns tokens only. The authenticated lookup
        // response supplies the UID and verified email for this ID token.
        final next = AccountSession(
          origin: origin,
          projectId: firebase['projectId'] as String,
          apiKey: apiKey,
          uid: user['localId'] as String,
          email: user['email'] as String,
          idToken: auth['idToken'] as String,
          refreshToken: auth['refreshToken'] as String,
          expiresAt:
              DateTime.now().millisecondsSinceEpoch +
              int.parse(auth['expiresIn'].toString()) * 1000,
        );
        final owner = store.syncMetadata['owner'];
        if (owner != null && owner != next.owner) {
          if (!shared || origin != dianeSharedOrigin) {
            throw StateError(
              ui(
                "This notebook belongs to another account. Sign in with that account to protect its notes.",
              ),
            );
          }
          final identity = await transport.request(
            Uri.parse('$origin/api/connected-apps/identity'),
            token: next.idToken,
          );
          if (_disposed || epoch != _epoch) return;
          if (!await _migrateSharedOwner(next, identity, epoch)) return;
        }
        if (!await _persistSession(next, epoch)) return;
        if (next.origin == dianeSharedOrigin &&
            !store.preferences.providerChosen) {
          final directKey = await store.credentials.read(
            store.preferences.provider,
          );
          if (_disposed || epoch != _epoch) return;
          if (directKey == null || directKey.trim().isEmpty) {
            store.preferences.provider = 'diane';
            store.preferences.providerChosen = true;
            store.changed();
            await store.flush();
          }
        }
        message = enabled ? ui("Sync ready.") : ui("Sync is off.");
        _schedule();
        return;
      }
      if (epoch == _epoch) {
        throw StateError(ui("Sign-in expired. Try again from the app."));
      }
    } catch (cause) {
      if (epoch == _epoch) {
        error = cause.toString().replaceFirst('Bad state: ', '');
      }
    } finally {
      if (epoch == _epoch && !_disposed) {
        try {
          await _writePending('');
        } finally {
          if (epoch == _epoch) signingIn = false;
        }
        _notify();
      }
    }
  }

  Future<({String date, String taskId})> resolveSharedTask(
    String id, {
    void Function(Map)? onSource,
  }) async {
    if (!RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$').hasMatch(id)) {
      throw StateError(ui("Invalid shared task link."));
    }
    final current = session, epoch = _epoch;
    if (current == null || current.origin != dianeSharedOrigin) {
      throw StateError(
        ui("Sign in to the pipedreams account to open this task."),
      );
    }
    final local = datedNotebookTask(id);
    if (local != null) {
      if (store.syncMetadata['owner'] != null &&
          store.syncMetadata['owner'] != current.owner) {
        throw StateError(
          ui("Open this task in the notebook of the account that assigned it."),
        );
      }
      return local;
    }
    if (!enabled) {
      throw StateError(ui("Enable sync in Account to open this shared task."));
    }
    final token = await _token();
    final record = await transport.request(
      Uri.parse(
        '${current.origin}/api/plugins/todo/records/task/${Uri.encodeComponent(id)}',
      ),
      token: token,
    );
    if (_disposed || epoch != _epoch || session?.owner != current.owner) {
      throw StateError(ui("Account changed before the task opened."));
    }
    if (record['record_id'] != id ||
        record['record_type'] != 'task' ||
        record['plugin_id'] != 'todo' ||
        record['deleted'] == true) {
      throw StateError(ui("The linked task is unavailable."));
    }
    final extensions = object(record['extensions'] ?? {}),
        source = object(extensions['source'] ?? {});
    final created = record['created_at']?.toString() ?? '';
    final date =
        extensions['date']?.toString() ??
        (created.length >= 10 ? created.substring(0, 10) : '');
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(date) ||
        dateKey(parseDate(date)) != date) {
      throw StateError(ui("The task has no usable date."));
    }
    var taskId =
        (source['app'] == 'todo-sticky' ? source['id'] : record['record_id'])
            ?.toString() ??
        '';
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(taskId)) {
      taskId =
          'diane_${sha256.convert(utf8.encode('task:$id')).toString().substring(0, 40)}';
    }
    await synchronize();
    if (_disposed || epoch != _epoch || session?.owner != current.owner) {
      throw StateError(ui("Account changed before the task opened."));
    }
    if (extensions['meeting_context'] case final Map source) {
      if (id != taskId) {
        store.syncMetadata['dockit-citation-id:${current.owner}:$taskId'] = id;
        store.changed();
        await store.flush();
      }
      onSource?.call(source);
    }
    return (date: date, taskId: taskId);
  }

  Future<Map<String, dynamic>> meetingRequest(
    String owner,
    String path, [
    Map<String, dynamic>? body,
  ]) async {
    final epoch = _epoch;
    void check() {
      final bound = store.syncMetadata['owner'];
      if (_disposed ||
          epoch != _epoch ||
          session?.owner != owner ||
          session?.origin != dianeSharedOrigin ||
          (bound != null && bound != owner)) {
        throw StateError(ui("Account changed. Reopen meeting follow-ups."));
      }
    }

    check();
    final token = await _token();
    check();
    final result = await transport.request(
      Uri.parse('$dianeSharedOrigin/api/plugins/todo/meeting-monitor/$path'),
      method: body == null ? 'GET' : 'POST',
      body: body,
      token: token,
      timeout: const Duration(seconds: 120),
    );
    check();
    return result;
  }

  String get selectedWorkspace {
    final value = store.syncMetadata['dockit-workspace:${session?.owner}'];
    if (value == null) return '';
    if (value is! String || !workspaceSlug.hasMatch(value)) {
      throw StateError(ui("Choose a valid pipedreams workspace in Account."));
    }
    return value;
  }

  Future<void> chooseWorkspace(String id) async {
    if (session?.origin != dianeSharedOrigin) {
      throw StateError(ui("Sign in to pipedreams."));
    }
    final key = 'dockit-workspace:${session!.owner}';
    if (id.isEmpty) {
      store.syncMetadata.remove(key);
    } else {
      if (!workspaceSlug.hasMatch(id)) {
        throw StateError(ui("Invalid workspace."));
      }
      store.syncMetadata[key] = id;
    }
    store.changed();
    await store.flush();
    _notify();
  }

  Future<Map<String, dynamic>> _workspaceRequest(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final current = session, epoch = _epoch;
    void check() {
      if (_disposed ||
          epoch != _epoch ||
          current == null ||
          session?.owner != current.owner ||
          current.origin != dianeSharedOrigin ||
          current.projectId != 'dear-diane-202610' ||
          (store.syncMetadata['owner'] != null &&
              store.syncMetadata['owner'] != current.owner)) {
        throw StateError(ui("Sign in to pipedreams."));
      }
    }

    check();
    final token = await _token();
    check();
    final result = await transport.request(
      Uri.parse('$dianeSharedOrigin$path'),
      method: body == null ? 'GET' : 'POST',
      token: token,
      body: body,
    );
    check();
    return result;
  }

  Future<Map?> notebookCitation(String taskId) async {
    final owner = session?.owner;
    final recordId =
        store.syncMetadata['dockit-citation-id:$owner:$taskId'] ?? taskId;
    if (recordId is! String ||
        !RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$').hasMatch(recordId)) {
      return null;
    }
    try {
      final row = await _workspaceRequest(
        '/api/plugins/todo/records/task/${Uri.encodeComponent(recordId)}',
      );
      if (row['record_id'] != recordId ||
          row['record_type'] != 'task' ||
          row['plugin_id'] != 'todo' ||
          row['deleted'] == true) {
        return null;
      }
      final ext = row['extensions'];
      return ext is Map && ext['meeting_context'] is Map
          ? ext['meeting_context'] as Map
          : null;
    } on CloudFailure catch (error) {
      if (error.status == 404) return null;
      rethrow;
    }
  }

  Future<Map<String, String>> editorWorkspaces() async {
    final rows = <String, String>{}, seen = <String>{};
    var cursor = '';
    do {
      final page = await _workspaceRequest(
        '/api/connected-apps/workspaces${cursor.isEmpty ? '' : '?cursor=$cursor'}',
      );
      for (final row in page['workspaces'] as List) {
        if (row['role'] == 'editor' &&
            workspaceSlug.hasMatch(row['id'] as String)) {
          rows[row['id']] = row['name'] as String;
        }
      }
      cursor = page['nextCursor'] as String? ?? '';
      if (cursor.isNotEmpty &&
          (!workspaceSlug.hasMatch(cursor) || !seen.add(cursor))) {
        throw StateError(ui("Could not finish loading workspaces."));
      }
    } while (cursor.isNotEmpty);
    return rows;
  }

  Future<({String label, int revision, Uri url})> assignTask(
    DatedTask row,
    String assignee, {
    bool statusOnly = false,
  }) async {
    final recipient = assignee.trim(), workspace = selectedWorkspace;
    final owner = session!.owner;
    // The assignment id includes the date the task had when it was assigned. A
    // moved task keeps using that date, so it stays linked to its assignment.
    final saved = _savedAssignment(owner, row.task.id);
    final date =
        saved != null &&
            saved['workspace'] == workspace &&
            saved['assigneeUid'] == recipient
        ? saved['date'] as String
        : row.date;
    final assignment = WorkspaceAssignment.fromTask(
      session!.uid,
      workspace,
      DatedTask(date, row.task),
      recipient,
    );
    final receipt = await _workspaceRequest(
      statusOnly
          ? '${assignment.path}/${assignment.id}/receipt'
          : assignment.path,
      body: statusOnly ? null : assignment.body,
    );
    final confirmed = assignment.receipt(receipt);
    store.syncMetadata['dockit-assignment:$owner:${row.task.id}'] = {
      'workspace': workspace,
      'assigneeUid': recipient,
      'date': date,
      'state': receipt['state'],
      'revision': confirmed.revision,
    };
    store.changed();
    return confirmed;
  }

  Map<String, dynamic>? _savedAssignment(String owner, String taskId) {
    final value = store.syncMetadata['dockit-assignment:$owner:$taskId'];
    if (value is! Map ||
        value['date'] is! String ||
        value['workspace'] is! String ||
        value['assigneeUid'] is! String) {
      return null;
    }
    try {
      parseDate(value['date'] as String);
    } on FormatException {
      return null;
    }
    return Map<String, dynamic>.from(value);
  }

  /// The last confirmed Shiprite assignment of a task, for its row and for
  /// reopening it with the same recipient.
  ({String label, String workspace, String assignee})? assignmentOf(
    String taskId,
  ) {
    final owner = session?.owner;
    if (owner == null) return null;
    final saved = _savedAssignment(owner, taskId);
    final label = WorkspaceAssignment.states[saved?['state']];
    return saved == null || label == null
        ? null
        : (
            label: label,
            workspace: saved['workspace'] as String,
            assignee: saved['assigneeUid'] as String,
          );
  }

  // Limit passive receipt reads to the active account and workspace. A
  // corrupt local selection should never prevent opening the notebook.
  ({String owner, String workspace})? get assignmentScope {
    final current = session;
    if (current == null ||
        current.origin != dianeSharedOrigin ||
        current.projectId != 'dear-diane-202610' ||
        (store.syncMetadata['owner'] ?? current.owner) != current.owner) {
      return null;
    }
    final workspace = store.syncMetadata['dockit-workspace:${current.owner}'];
    if (workspace is! String || !workspaceSlug.hasMatch(workspace)) return null;
    return (owner: current.owner, workspace: workspace);
  }

  Iterable<String> get pendingAssignmentIds sync* {
    final scope = assignmentScope;
    if (scope == null) return;
    final prefix = 'dockit-assignment:${scope.owner}:';
    for (final key in store.syncMetadata.keys) {
      if (!key.startsWith(prefix)) continue;
      final id = key.substring(prefix.length);
      if (pendingAssignment(id) != null) yield id;
    }
  }

  WorkspaceAssignment? pendingAssignment(String taskId) =>
      linkedAssignment(taskId, pendingOnly: true);

  /// Approved work stays reachable for follow-up, without polling it again.
  WorkspaceAssignment? linkedAssignment(
    String taskId, {
    bool pendingOnly = false,
  }) {
    final scope = assignmentScope;
    if (scope == null) return null;
    final saved = _savedAssignment(scope.owner, taskId);
    if (saved == null ||
        saved['workspace'] != scope.workspace ||
        saved['revision'] is! int ||
        (saved['revision'] as int) < 1 ||
        !WorkspaceAssignment.states.containsKey(saved['state']) ||
        (pendingOnly && saved['state'] == 'approved')) {
      return null;
    }
    final id = WorkspaceAssignment.identity(
      session!.uid,
      scope.workspace,
      saved['date'] as String,
      taskId,
      saved['assigneeUid'] as String,
    );
    return WorkspaceAssignment(id, scope.workspace, const {});
  }

  Future<void> refreshAssignment(String taskId) async {
    final scope = assignmentScope, assignment = pendingAssignment(taskId);
    if (!_active || scope == null || assignment == null) return;
    final response = await _workspaceRequest(
      '${assignment.path}/${assignment.id}/receipt',
    );
    final result = assignment.receipt(response);
    // Another device or a foreground action may have changed the assignment
    // while this request was outstanding. Never revert a newer receipt.
    if (assignmentScope != scope ||
        pendingAssignment(taskId)?.id != assignment.id) {
      return;
    }
    final saved = _savedAssignment(scope.owner, taskId)!;
    if (result.revision <= (saved['revision'] as int)) return;
    store.syncMetadata['dockit-assignment:${scope.owner}:$taskId'] = {
      ...saved,
      'state': response['state'],
      'revision': result.revision,
    };
    store.changed();
  }

  /// Discover assignments sent by this account from another device. Wait for
  /// the complete, bounded list before accepting an unambiguous task link.
  Future<Set<String>> discoverAssignments() async {
    final scope = assignmentScope;
    if (!_active || scope == null) return {};
    final uid = session!.uid, epoch = _epoch;
    final endpoint =
        '/api/connected-apps/workspaces/${scope.workspace}/shiprite/assignments/receipts';
    final seen = <String>{};
    final byTask = <String, Map<String, dynamic>?>{};
    String? cursor;
    for (var page = 0; page < 5; page++) {
      final query = Uri(queryParameters: {'limit': '100', 'cursor': ?cursor})
          .query;
      final result = await _workspaceRequest('$endpoint?$query');
      if (!_active || epoch != _epoch || assignmentScope != scope) return {};
      final items = result['items'];
      if (items is! List ||
          items.length > 100 ||
          result['truncated'] == true ||
          !result.containsKey('next_cursor')) {
        return {};
      }
      for (final item in items) {
        if (item is! Map<String, dynamic>) return {};
        final id = item['taskId'], date = item['date'];
        final recipient = item['assigneeUid'] ?? '';
        if (id is! String ||
            !RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(id) ||
            item['workspaceId'] != scope.workspace) {
          return {};
        }
        final duplicate = byTask.containsKey(id);
        byTask[id] = null;
        if (duplicate ||
            date is! String ||
            !item.containsKey('assigneeUid') ||
            recipient is! String ||
            recipient.runes.length > 128 ||
            !WorkspaceAssignment.states.containsKey(item['state']) ||
            item['revision'] is! int ||
            (item['revision'] as int) < 1) {
          continue;
        }
        try {
          parseDate(date);
        } on FormatException {
          continue;
        }
        final expected = WorkspaceAssignment.identity(
          uid,
          scope.workspace,
          date,
          id,
          recipient,
        );
        if (expected != item['id']) continue;
        byTask[id] = item;
      }
      final next = result['next_cursor'];
      if (next == null) {
        cursor = null;
        break;
      }
      if (next is! String ||
          next.isEmpty ||
          next.length > 256 ||
          !seen.add(next)) {
        return {};
      }
      cursor = next;
    }
    if (cursor != null || byTask.isEmpty) return {};
    // A task may have moved since dispatch. Its original date is part of
    // the receipt identity, while its current location is device-specific.
    final confirmed = <String>{};
    var changed = false;
    for (final root in store.days.values.expand((day) => day)) {
      for (final task in root.flattened) {
        final item = byTask.remove(task.id);
        if (item == null) continue;
        final key = 'dockit-assignment:${scope.owner}:${task.id}';
        final saved = _savedAssignment(scope.owner, task.id);
        if (store.syncMetadata.containsKey(key)) {
          if (saved == null || linkedAssignment(task.id)?.id != item['id']) {
            continue;
          }
          final revision = saved['revision'] as int;
          if (revision > item['revision']) continue;
          if (revision == item['revision']) {
            if (saved['state'] == item['state']) confirmed.add(task.id);
            continue;
          }
        }
        store.syncMetadata[key] = {
          'workspace': scope.workspace,
          'assigneeUid': item['assigneeUid'] ?? '',
          'date': item['date'],
          'state': item['state'],
          'revision': item['revision'],
        };
        changed = true;
        confirmed.add(task.id);
      }
      if (byTask.isEmpty) break;
    }
    if (changed) store.changed();
    return confirmed;
  }

  Future<Map<String, dynamic>> requestAgent(
    String action,
    Map<String, dynamic> input,
  ) async {
    final current = session, epoch = _epoch;
    if (current == null || current.origin != dianeSharedOrigin) {
      throw StateError(
        ui("Sign in to the pipedreams account in Settings → Account."),
      );
    }
    final bound = store.syncMetadata['owner'];
    if (bound != null && bound != current.owner) {
      throw StateError(
        ui(
          "These notes belong to another account. Verify the shared account link first.",
        ),
      );
    }
    final token = await _token();
    if (_disposed || epoch != _epoch || session?.owner != current.owner) {
      throw StateError(ui("Account changed before the request."));
    }
    final requestId = 'todo-${_randomCode()}';
    final value = await transport.request(
      Uri.parse('${current.origin}/api/plugins/todo/compat/ai'),
      method: 'POST',
      token: token,
      headers: {
        'Idempotency-Key': requestId,
        if (selectedWorkspace.isNotEmpty)
          'X-Pipe-Dreams-Workspace': selectedWorkspace,
      },
      timeout: const Duration(seconds: 390),
      body: {
        'request_id': requestId,
        'payload': {'action': action, 'input': input, 'intent_id': requestId},
      },
    );
    if (_disposed || epoch != _epoch || session?.owner != current.owner) {
      throw StateError(
        ui(
          "Account changed while Shiprite was working; the result belongs to the earlier account.",
        ),
      );
    }
    return value;
  }

  Future<bool> _migrateSharedOwner(
    AccountSession next,
    Map<String, dynamic> identity,
    int epoch,
  ) {
    final result = _credentialWrites.then((_) async {
      if (_disposed || epoch != _epoch) return false;
      final updates = verifiedSharedOwnerMigration(
        store.syncMetadata,
        origin: next.origin,
        projectId: next.projectId,
        uid: next.uid,
        identity: identity,
      );
      if (updates.isEmpty) return true;
      final previous = <String, dynamic>{};
      final existed = <String>{};
      for (final key in updates.keys) {
        if (store.syncMetadata.containsKey(key)) {
          existed.add(key);
          previous[key] = store.syncMetadata[key];
        }
      }
      void restore() {
        for (final key in updates.keys) {
          if (canonicalJson(store.syncMetadata[key]) !=
              canonicalJson(updates[key])) {
            continue;
          }
          if (existed.contains(key)) {
            store.syncMetadata[key] = previous[key];
          } else {
            store.syncMetadata.remove(key);
          }
        }
        store.changed();
      }

      store.syncMetadata.addAll(updates);
      store.changed();
      try {
        await store.flush();
      } catch (_) {
        restore();
        rethrow;
      }
      if (_disposed || epoch != _epoch) {
        restore();
        await store.flush();
        return false;
      }
      return true;
    });
    _credentialWrites = result.then<void>(
      (_) {},
      onError: (Object _, StackTrace _) {},
    );
    return result;
  }

  Future<String> _token() async {
    final current = session!, epoch = _epoch;
    if (current.expiresAt > DateTime.now().millisecondsSinceEpoch + 60_000) {
      return current.idToken;
    }
    final Map<String, dynamic> refreshed;
    try {
      refreshed = await transport.request(
        Uri.https('securetoken.googleapis.com', '/v1/token', {
          'key': current.apiKey,
        }),
        method: 'POST',
        form: {
          'grant_type': 'refresh_token',
          'refresh_token': current.refreshToken,
        },
      );
    } on CloudFailure catch (failure) {
      // Offline, slow or failing renewals keep the saved session. Only Google
      // rejecting this exact credential ends it; the notebook stays.
      if (_rejectedCredential(failure) &&
          !_disposed &&
          epoch == _epoch &&
          session?.owner == current.owner &&
          await _persistSession(null, epoch)) {
        conflicts = [];
        _notify();
        throw StateError(ui("Your account session expired. Sign in again."));
      }
      rethrow;
    }
    if (_disposed || epoch != _epoch || session?.owner != current.owner) {
      throw StateError(ui("Account changed; session renewal stopped."));
    }
    // Secure Token's project_id is a project NUMBER, whereas Firebase config
    // uses the project ID slug. Google verifies API-key/project compatibility.
    if (refreshed['user_id'] != current.uid) {
      throw StateError(
        ui(
          "The refreshed session belongs to a different account. Sign in again.",
        ),
      );
    }
    final next = AccountSession(
      origin: current.origin,
      projectId: current.projectId,
      apiKey: current.apiKey,
      uid: current.uid,
      email: current.email,
      idToken: refreshed['id_token'] as String,
      refreshToken:
          refreshed['refresh_token'] as String? ?? current.refreshToken,
      expiresAt:
          DateTime.now().millisecondsSinceEpoch +
          int.parse(refreshed['expires_in'].toString()) * 1000,
    );
    if (!await _persistSession(next, epoch)) {
      throw StateError(ui("Account changed; session renewal stopped."));
    }
    return next.idToken;
  }

  static bool _rejectedCredential(CloudFailure failure) =>
      (failure.status == 400 ||
          failure.status == 401 ||
          failure.status == 403) &&
      const {
        'INVALID_REFRESH_TOKEN',
        'TOKEN_EXPIRED',
        'USER_DISABLED',
        'USER_NOT_FOUND',
      }.contains(failure.reason?.split(' ').first.split(':').first);

  Future<void> signOut() async {
    if (busy) return;
    final epoch = ++_epoch;
    signingIn = false;
    busy = true;
    _notify();
    try {
      if (session != null) {
        final meta = _meta;
        meta['enabled'] = false;
        await _saveMeta(meta);
      }
      if (!await _persistSession(null, epoch)) return;
      conflicts = [];
      error = null;
      message = ui("Signed out. Local notes kept.");
    } finally {
      busy = false;
      _notify();
    }
  }

  Future<void> setEnabled(bool value) async {
    if (session == null || busy) return;
    final owner = store.syncMetadata['owner'];
    if (value && owner != null && owner != session!.owner) {
      throw StateError(ui("These notes belong to another account."));
    }
    if (value) store.syncMetadata['owner'] = session!.owner;
    final meta = _meta;
    meta['enabled'] = value;
    await _saveMeta(meta);
    _observe();
    error = null;
    message = value
        ? ui("Sync enabled.")
        : ui("Sync paused. Local notes remain available.");
    _notify();
    if (value) _schedule();
  }

  Map<String, Map<String, dynamic>> _snapshot() =>
      object(jsonDecode(jsonEncode(store.syncRecords(focusDetails: true))))
          .map((key, value) => MapEntry(key, object(value)));
  Future<void> synchronize({
    String? resolveKey,
    bool useCloud = false,
    String? reviewedFingerprint,
    Map<String, String>? choices,
    bool background = false,
  }) async {
    if (_disposed ||
        !ready ||
        !store.ready ||
        !enabled ||
        busy ||
        signingIn ||
        !_active) {
      return;
    }
    if (store.saveError != null || store.loadError != null) {
      message = ui("Save your local changes before syncing.");
      _notify();
      return;
    }
    if (isEditing()) {
      _waitingForEdit = true;
      message = ui("Waiting for editing to finish");
      _notify();
      return;
    }
    _waitingForEdit = false;
    _debounce?.cancel();
    var expectedReview = reviewedFingerprint;
    if (resolveKey != null && expectedReview == null) {
      for (final conflict in conflicts) {
        if (conflict.key == resolveKey) {
          expectedReview = syncConflictFingerprint(conflict);
        }
      }
    }
    // Background checks wait out a retry backoff; Sync now always tries.
    if (background && _retryAt != null && DateTime.now().isBefore(_retryAt!)) {
      return;
    }
    busy = true;
    this.background = background;
    if (!background) _localRaceRetries = 0;
    if (!background) _acknowledgedContent = null;
    _needsSync = false;
    error = null;
    progress = null;
    _notify();
    _report('Saving local edits');
    final epoch = _epoch, owner = session!.owner, origin = session!.origin;
    void ensureCurrent() {
      if (_disposed || epoch != _epoch || session?.owner != owner) {
        throw StateError(ui("Account changed; sync stopped safely."));
      }
    }

    try {
      if (store.syncMetadata['owner'] != owner) {
        throw StateError(
          ui("Enable sync to link these notes to this account."),
        );
      }
      await store.flush();
      _report('Checking account');
      final token = await _token();
      ensureCurrent();
      _report('Reading local history');
      final local = _snapshot(), meta = _meta;
      final baseline = object(meta['baseline']),
          pending = object(meta['pending']);
      meta['baseline'] = baseline;
      meta['pending'] = pending;
      final config = await transport.request(accountConfigurationUri(origin));
      ensureCurrent();
      final versions = config['payloadSchemaVersions'];
      final supportsGoals =
          config['schemaVersion'] == 1 &&
          config['goalPlanning'] == true &&
          versions is List &&
          versions.contains(2);
      bool hasGoalLinks(Map<String, dynamic> rows) => rows.entries.any(
        (entry) =>
            !entry.key.startsWith('focus:') &&
            containsGoalMetadata(entry.value),
      );
      if (!supportsGoals && (hasGoalLinks(local) || hasGoalLinks(baseline))) {
        throw StateError(
          ui(
            "The sync service needs the goal-planning update. Your notebook is saved on this device; no cloud notes were replaced.",
          ),
        );
      }
      final records = <SyncRecord>[], keys = <String>{}, cursors = <String>{};
      String? cursor;
      var pageNumber = 0;
      final cacheKey = jsonEncode([owner, origin, supportsGoals ? 2 : 1]);
      final cached = _remoteCacheKey == cacheKey ? _remoteRecords : null;
      final cachedGeneration = cached != null ? _remoteGeneration : null;
      String? observedGeneration;
      var generationAvailable = true;
      var focusDetails = false;
      do {
        _report('Reading cloud', page: ++pageNumber);
        final uri = Uri.parse('$origin/v1/sync').replace(
          queryParameters: {
            'pageSize': '20',
            'after': ?cursor,
            if (cursor == null && cachedGeneration != null)
              'ifGeneration': cachedGeneration,
            if (supportsGoals) 'schemaVersion': '2',
            if (supportsGoals) 'focusDetails': 'true',
          },
        );
        var page = await transport.request(uri, token: token);
        ensureCurrent();
        if (pageNumber == 1 &&
            page['notModified'] == true &&
            cachedGeneration != null &&
            (supportsGoals && page['focusDetails'] == true) !=
                _cachedFocusDetails) {
          // A host upgrade can change the projection without changing data.
          final query = {...uri.queryParameters}..remove('ifGeneration');
          page = await transport.request(
            uri.replace(queryParameters: query),
            token: token,
          );
          ensureCurrent();
          if (page['notModified'] == true) {
            throw FormatException(
              ui("Incompatible conditional sync response."),
            );
          }
        }
        final pageDetails = supportsGoals && page['focusDetails'] == true;
        if (pageNumber > 1 && focusDetails != pageDetails) {
          throw FormatException(ui("Incompatible sync response."));
        }
        focusDetails = pageDetails;
        if (page['schemaVersion'] != 1 || page['records'] is! List) {
          throw FormatException(ui("Incompatible sync response."));
        }
        if (pageNumber == 1) _observeBriefs(page['briefs'] == true);
        if (supportsGoals && page['payloadSchemaVersion'] != 2) {
          throw FormatException(
            ui(
              "The sync service did not return goal-aware notes. No local data was changed.",
            ),
          );
        }
        if (page['notModified'] == true) {
          if (cached == null ||
              cursor != null ||
              page['generation'] != cachedGeneration ||
              page['nextCursor'] != null) {
            throw FormatException(
              ui("Incompatible conditional sync response."),
            );
          }
          records.addAll(
            cached.map(
              (value) =>
                  SyncRecord.fromJson(object(jsonDecode(jsonEncode(value)))),
            ),
          );
          observedGeneration = cachedGeneration;
          break;
        }
        final generation = page['generation'];
        if (generation is String &&
            RegExp(r'^[a-f0-9]{64}$').hasMatch(generation)) {
          if (observedGeneration != null && observedGeneration != generation) {
            throw StateError(
              ui(
                "Cloud records changed during paging. Sync again; local notes are unchanged.",
              ),
            );
          }
          observedGeneration = generation;
        } else {
          generationAvailable = false;
        }
        for (final value in page['records'] as List) {
          final record = SyncRecord.fromJson(object(value));
          if (!focusDetails &&
              record.key.startsWith('focus:') &&
              _focusFields.any(
                (name) => record.payload?.containsKey(name) == true,
              )) {
            throw FormatException(ui("Incompatible sync response."));
          }
          if (!keys.add(record.key)) {
            throw FormatException(
              ui("The service returned a duplicate record."),
            );
          }
          records.add(record);
        }
        cursor = page['nextCursor'] as String?;
        if (cursor != null && !cursors.add(cursor)) {
          throw FormatException(ui("The service returned a repeated page."));
        }
      } while (cursor != null);
      _cachedFocusDetails = focusDetails;
      if (!focusDetails) {
        for (final key in local.keys.where((key) => key.startsWith('focus:'))) {
          local[key] = _legacyMission(local[key]!);
        }
        for (final key in baseline.keys.where(
          (key) => key.startsWith('focus:'),
        )) {
          final base = object(baseline[key]);
          if (base['payload'] is Map) {
            baseline[key] = {
              ...base,
              'payload': _legacyMission(object(base['payload'])),
            };
          }
        }
      }
      _remoteCacheKey = generationAvailable && observedGeneration != null
          ? cacheKey
          : null;
      _remoteGeneration = generationAvailable ? observedGeneration : null;
      _remoteRecords = _remoteCacheKey == null
          ? null
          : records
                .map(
                  (record) => object(jsonDecode(jsonEncode(record.toJson()))),
                )
                .toList();
      if (supportsGoals) {
        final beforeUpgrade = canonicalJson(meta);
        for (final record in records) {
          final original = local[record.key];
          final upgraded = migrateGoalMetadata(
            original,
            record,
            baseline[record.key] is Map ? object(baseline[record.key]) : null,
          );
          if (upgraded == null) continue;
          if (canonicalJson(upgraded.local) != canonicalJson(original)) {
            if (isEditing()) {
              _waitingForEdit = true;
              message = ui("Waiting for editing to finish");
              return;
            }
            if (canonicalJson(
                  store.syncRecord(record.key, focusDetails: focusDetails),
                ) !=
                canonicalJson(original)) {
              _localChangedDuringSync();
              return;
            }
            _applying = true;
            try {
              await store.applySyncRecord(
                record.key,
                upgraded.local,
                deleted: upgraded.local == null,
              );
            } finally {
              _applying = false;
            }
            ensureCurrent();
            if (upgraded.local == null) {
              local.remove(record.key);
            } else {
              local[record.key] = upgraded.local!;
            }
          }
          baseline[record.key] = upgraded.baseline;
        }
        if (canonicalJson(meta) != beforeUpgrade) await _saveMeta(meta);
        ensureCurrent();
      }
      _report('Comparing changes');
      final actions = reconcileRecords(local, records, baseline);
      for (final action in actions) {
        final prepared = pending[action.key] == null
            ? null
            : object(pending[action.key]);
        if (action.kind == SyncKind.conflict &&
            prepared != null &&
            prepared['fingerprint'] == canonicalJson(action.local) &&
            prepared['expectedRevision'] == action.remote?.revision) {
          action.kind = SyncKind.push;
        }
      }
      // Upload unsynced missions before incoming history can prune the local
      // display. An interrupted cycle must not lose an unuploaded session.
      bool pulls(SyncAction action) =>
          action.kind == SyncKind.pull ||
          (action.kind == SyncKind.conflict &&
              action.key == resolveKey &&
              useCloud);
      actions.sort((a, b) {
        final order = (pulls(a) ? 1 : 0).compareTo(pulls(b) ? 1 : 0);
        return order != 0 ? order : a.key.compareTo(b.key);
      });
      final pendingConflicts = actions
          .where((action) => action.kind == SyncKind.conflict)
          .toList();
      var preserved = false;
      for (final action in actions.where(
        (action) =>
            action.kind == SyncKind.conflict || action.kind == SyncKind.merge,
      )) {
        preserved =
            preserveSyncConflict(meta['conflicts'] as List, action) ||
            preserved;
      }
      if (preserved) {
        await _saveMeta(meta);
        ensureCurrent();
      }
      conflicts = pendingConflicts;
      if (resolveKey != null &&
          !pendingConflicts.any(
            (action) =>
                action.key == resolveKey &&
                syncConflictFingerprint(action) == expectedReview,
          )) {
        conflicts = pendingConflicts;
        throw StateError(ui("Conflict changed. Review again."));
      }
      final beforeAcknowledgements = canonicalJson(meta);
      for (final action in actions.where(
        (action) => action.kind == SyncKind.ack,
      )) {
        if (action.remote != null) {
          baseline[action.key] = {
            ...action.remote!.baseline,
            'payloadSchemaVersion': supportsGoals ? 2 : 1,
          };
        }
        pending.remove(action.key);
      }
      if (canonicalJson(meta) != beforeAcknowledgements) {
        await _saveMeta(meta);
        ensureCurrent();
      }
      final changes = actions
          .where((action) => action.kind != SyncKind.ack)
          .toList();
      _report('Comparing changes', total: changes.length, completed: 0);
      final unresolved = <SyncAction>[];
      for (final action in changes) {
        ensureCurrent();
        final detail = action.key.startsWith('day:')
            ? action.key.substring(4)
            : action.key == 'goals'
            ? 'Goals and routines'
            : 'Focus session';
        _report('Checking changes', detail: detail);
        if (action.kind == SyncKind.conflict && resolveKey == action.key) {
          if (action.merge != null) {
            final selected =
                choices ??
                {
                  for (final issue in action.merge!.issues)
                    issue.path: useCloud ? 'cloud' : 'local',
                };
            if (action.merge!.issues.any(
                  (issue) => !['local', 'cloud'].contains(selected[issue.path]),
                ) ||
                selected.keys.any(
                  (path) =>
                      !action.merge!.issues.any((issue) => issue.path == path),
                )) {
              throw StateError(
                ui("Choose a version for each conflicting item."),
              );
            }
            action.merge = mergeSyncPayload(
              action.key,
              action.ancestor,
              action.local,
              action.remote?.deleted == true ? null : action.remote?.payload,
              action.hasAncestor,
              choices: selected,
              atomicTasks: action.atomicTasks,
            );
            action.kind = SyncKind.merge;
          } else {
            action.kind = useCloud ? SyncKind.pull : SyncKind.push;
          }
        }
        if (action.kind == SyncKind.conflict) {
          unresolved.add(action);
          _advance();
          continue;
        }
        var upload = action.local;
        if (action.kind == SyncKind.merge) {
          if (isEditing()) {
            _waitingForEdit = true;
            _needsSync = true;
            message = ui("Waiting for editing to finish");
            return;
          }
          upload = action.merge!.payload;
          if (upload != null) validateSyncPayload(action.key, upload);
          if (canonicalJson(
                store.syncRecord(action.key, focusDetails: focusDetails),
              ) !=
              canonicalJson(action.local)) {
            _localChangedDuringSync();
            return;
          }
          if (canonicalJson(upload) != canonicalJson(action.local)) {
            _report('Combining changes', detail: detail);
            _applying = true;
            try {
              await store.applySyncRecord(
                action.key,
                upload,
                deleted: upload == null,
              );
            } finally {
              _applying = false;
            }
            ensureCurrent();
          }
          if (action.remote != null &&
              canonicalJson(upload) == canonicalJson(action.remote!.payload)) {
            baseline[action.key] = {
              ...action.remote!.baseline,
              'payloadSchemaVersion': supportsGoals ? 2 : 1,
            };
            pending.remove(action.key);
            await _saveMeta(meta);
            ensureCurrent();
            _advance();
            continue;
          }
        }
        if (action.kind == SyncKind.push || action.kind == SyncKind.merge) {
          _report('Uploading', detail: detail);
          final fingerprint = canonicalJson(upload),
              revision = action.remote?.revision ?? 0;
          var mutation = pending[action.key] == null
              ? null
              : object(pending[action.key]);
          if (mutation == null ||
              mutation['fingerprint'] != fingerprint ||
              mutation['expectedRevision'] != revision) {
            mutation = {
              'mutationId': newId(),
              'fingerprint': fingerprint,
              'expectedRevision': revision,
            };
            pending[action.key] = mutation;
            await _saveMeta(meta);
            ensureCurrent();
          }
          _remoteCacheKey = null;
          _remoteGeneration = null;
          _remoteRecords = null;
          final result = await transport.request(
            Uri.parse('$origin/v1/sync/${Uri.encodeComponent(action.key)}'),
            method: 'PUT',
            token: token,
            body: {
              if (supportsGoals) 'schemaVersion': 2,
              if (focusDetails && action.key.startsWith('focus:'))
                'focusDetails': true,
              'expectedRevision': revision,
              'mutationId': mutation['mutationId'],
              'deleted': upload == null,
              'payload': upload,
            },
          );
          ensureCurrent();
          _observeBriefs(result['briefs'] == true);
          final record = SyncRecord.fromJson(result);
          if (record.key != action.key ||
              canonicalJson(record.payload) != fingerprint ||
              record.deleted != (upload == null)) {
            throw FormatException(
              ui("The sync acknowledgement did not match your note."),
            );
          }
          baseline[action.key] = {
            ...record.baseline,
            'payloadSchemaVersion': supportsGoals ? 2 : 1,
          };
          pending.remove(action.key);
          await _saveMeta(meta);
          _advance();
          continue;
        }
        // No await between the live-state comparison and synchronous model apply.
        if (isEditing()) {
          _waitingForEdit = true;
          _needsSync = true;
          message = ui("Waiting for editing to finish");
          return;
        }
        if (canonicalJson(
              store.syncRecord(action.key, focusDetails: focusDetails),
            ) !=
            canonicalJson(action.local)) {
          _localChangedDuringSync();
          return;
        }
        _report('Applying downloads', detail: detail);
        _applying = true;
        try {
          await store.applySyncRecord(
            action.key,
            action.remote?.payload,
            deleted: action.remote == null || action.remote!.deleted,
          );
        } finally {
          _applying = false;
        }
        ensureCurrent();
        if (action.remote != null) {
          baseline[action.key] = {
            ...action.remote!.baseline,
            'payloadSchemaVersion': supportsGoals ? 2 : 1,
          };
        } else {
          baseline.remove(action.key);
        }
        await _saveMeta(meta);
        _advance();
      }
      conflicts = unresolved;
      _localRaceRetries = 0;
      if (unresolved.isNotEmpty) _acknowledgedContent = null;
      if (unresolved.isEmpty && !_needsSync) {
        _acknowledgedContent = store.syncFingerprint;
        _acknowledgedOwner = owner;
      }
      lastSynced = DateTime.now().toLocal().toIso8601String();
      _failures = 0;
      _retryAt = null;
      offline = false;
      _retryTimer?.cancel();
      message = unresolved.isEmpty
          ? ui("Up to date across your devices.")
          : ui("{0} notes need your choice. Both versions are preserved.", [
              unresolved.length,
            ]);
    } catch (cause) {
      _remoteCacheKey = null;
      _remoteGeneration = null;
      _remoteRecords = null;
      // A host without brief support refuses a day that carries one: hide
      // the brief and show the refusal as the sync error, without retrying.
      if (cause is CloudFailure && cause.status == 422) _observeBriefs(false);
      if (!_disposed && background && _transient(cause)) {
        // Offline or a briefly unavailable service: one calm status, no
        // error, and automatic retries that back off up to five minutes.
        _failures++;
        _retryAt = DateTime.now().add(
          Duration(seconds: min(300, 5 * pow(3, _failures - 1).toInt())),
        );
        offline = (cause as CloudFailure).status == 0;
        message = offline
            ? ui("Offline. Changes are saved here and sync when you reconnect.")
            : ui("The sync service is not responding. Retrying automatically.");
        _retryTimer?.cancel();
        _retryTimer = Timer(_retryAt!.difference(DateTime.now()), () {
          _retryAt = null;
          if (_active) unawaited(synchronize(background: true));
        });
      } else if (!_disposed) {
        final step = progress;
        error =
            '${step?.stage ?? 'Sync'}${step?.detail == null ? '' : ' (${step!.detail})'}: ${cause.toString().replaceFirst('Bad state: ', '')}';
        message = ui("Sync stopped. Local notes are safe; retry when ready.");
      }
    } finally {
      busy = false;
      this.background = false;
      progress = null;
      _notify();
      if (_needsSync && !_disposed) _schedule();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _epoch++;
    _debounce?.cancel();
    _poll?.cancel();
    _retryTimer?.cancel();
    store.removeListener(_changed);
    transport.close();
    super.dispose();
  }
}
