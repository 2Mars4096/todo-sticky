import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/services/workspace_assignment.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  late CloudSyncController account;
  late StickyStore store;
  late String task;
  late Map<String, dynamic> Function(Uri) respond;
  int reads = 0;

  Map<String, dynamic> receipt({
    int revision = 2,
    String state = 'working',
    String recipient = '',
  }) => {
    'id': WorkspaceAssignment.identity(
      'creator',
      'studio',
      '2026-01-01',
      task,
      recipient,
    ),
    'workspaceId': 'studio',
    'taskId': task,
    'date': '2026-01-01',
    'assigneeUid': recipient.isEmpty ? null : recipient,
    'revision': revision,
    'state': state,
  };
  Map<String, dynamic> page(List items, [String? next]) => {
    'items': items,
    'next_cursor': next,
  };

  setUp(() async {
    reads = 0;
    store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    task = store.addTask('Synthetic work').id;
    account =
        CloudSyncController(
            store: store,
            openBrowser: (_) async => false,
            transport: CloudTransport(
              client: MockClient((request) async {
                reads++;
                expect(request.method, 'GET');
                expect(request.headers['Authorization'], 'Bearer fixture');
                expect(
                  request.url.path,
                  '/api/connected-apps/workspaces/studio/shiprite/assignments/receipts',
                );
                expect(request.url.queryParameters['limit'], '100');
                return http.Response(jsonEncode(respond(request.url)), 200);
              }),
            ),
          )
          ..ready = true
          ..server = dianeSharedOrigin
          ..session = AccountSession(
            origin: dianeSharedOrigin,
            projectId: 'dear-diane-202610',
            apiKey: 'fixture',
            uid: 'creator',
            email: 'creator@example.test',
            idToken: 'fixture',
            refreshToken: 'fixture',
            expiresAt: DateTime.now().millisecondsSinceEpoch + 3600000,
          );
    await account.chooseWorkspace('studio');
  });
  tearDown(() async {
    await store.flush();
    account.dispose();
    store.dispose();
  });

  test('second device discovers moved work and cannot replace newer or different receipts', () async {
    expect(account.assignmentOf(task), isNull);
    respond = (uri) => uri.queryParameters['cursor'] == 'a&b'
        ? page([receipt()])
        : page([], 'a&b');
    expect(await account.discoverAssignments(), {task});
    expect(reads, 2);
    expect(account.linkedAssignment(task)?.id, receipt()['id']);
    expect(account.assignmentOf(task)?.label, 'In progress');
    for (final row in [
      receipt(revision: 1, state: 'ready'),
      receipt(revision: 2, state: 'approved'),
      receipt(revision: 5, state: 'approved', recipient: 'other'),
    ]) {
      respond = (_) => page([row]);
      expect(await account.discoverAssignments(), isEmpty);
      expect(account.assignmentOf(task)?.label, 'In progress');
    }
    respond = (_) => page([receipt(revision: 3, state: 'approved')]);
    await account.discoverAssignments();
    expect(account.assignmentOf(task)?.label, 'Approved');
    expect(account.pendingAssignmentIds, isEmpty);
  });
  test(
    'skip ambiguous identities, forged links and a workspace switch',
    () async {
      for (final items in [
        [receipt(), receipt(recipient: 'other')],
        [
          {...receipt(), 'id': 'forged'},
        ],
        [
          {...receipt(), 'workspaceId': 'other'},
        ],
      ]) {
        respond = (_) => page(items);
        expect(await account.discoverAssignments(), isEmpty);
      }
      respond = (_) {
        store.syncMetadata['dockit-workspace:${account.session!.owner}'] =
            'elsewhere';
        return page([receipt()]);
      };
      expect(await account.discoverAssignments(), isEmpty);
      expect(account.assignmentOf(task), isNull);
    },
  );
  test('incomplete list cannot prove uniqueness', () async {
    respond = (_) => page(reads == 1 ? [receipt()] : [], 'next-$reads');
    expect(await account.discoverAssignments(), isEmpty);
    expect(reads, 5);
    expect(account.assignmentOf(task), isNull);
  });
}
