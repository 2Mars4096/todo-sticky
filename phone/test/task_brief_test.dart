import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/services/ai_service.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/services/files.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/services/workspace_assignment.dart';
import 'package:sticky_todo/state/sticky_store.dart';

Future<StickyStore> notebook() async {
  final store = StickyStore(
    persistence: MemoryPersistence(),
    credentials: MemoryCredentials(),
  );
  await store.initialize();
  return store;
}

/// A finish written by a newer client: a brief plus fields nobody here knows.
Map<String, dynamic> newerFinish() => {
  'doneWhen': 'Slides approved',
  'by': '2026-12-24',
  'brief': {
    'outcome': 'The board can decide',
    'deliverable': 'Ten-slide deck',
    'inputs': [
      {'id': 'i1', 'text': 'Q4 numbers', 'done': true, 'source': 'mynit'},
      {'id': 'i2', 'text': 'Logo files', 'done': false},
    ],
    'dependsOn': ['other-task'],
    'priority': 'high',
  },
  'acceptance': ['Reviewed by Mei'],
  'futureFlag': {'nested': true},
};

AiService provider(Object reply, {void Function()? onCall}) => AiService(
  MemoryCredentials()..values['openai'] = 'key',
  client: MockClient((request) async {
    onCall?.call();
    return http.Response(
      jsonEncode({
        'choices': [
          {
            'message': {'content': reply is String ? reply : jsonEncode(reply)},
          },
        ],
      }),
      200,
    );
  }),
);

void main() {
  group('unknown finish keys survive', () {
    test('parse and serialize keep every finish and brief key', () {
      final finish = FinishPromise.fromJson(newerFinish());
      expect(canonicalJson(finish.toJson()), canonicalJson(newerFinish()));
      expect(finish.brief!.deliverable, 'Ten-slide deck');
      expect(finish.brief!.inputs.first.extra, {'source': 'mynit'});
    });

    test('an unreadable brief is kept as it was', () {
      final raw = {
        'doneWhen': 'x',
        'brief': {'inputs': 'not a list', 'outcome': 3},
      };
      final finish = FinishPromise.fromJson(raw);
      expect(finish.brief, isNull);
      expect(finish.toJson(), raw);
    });

    test('an empty brief is not stored', () {
      final finish = FinishPromise.fromJson({
        'doneWhen': 'x',
        'brief': {
          'outcome': ' ',
          'inputs': <Object>[],
          'dependsOn': <Object>[],
        },
      });
      expect(finish.toJson(), {'doneWhen': 'x'});
    });

    test('edit, carry, Markdown, backup and sync keep them', () async {
      final store = await notebook();
      final date = store.selectedDate;
      final task = store.addTask('Board deck');
      store.findTask(date, task.id)!.finish = FinishPromise.fromJson(
        newerFinish(),
      );
      // A phone edit that only changes the title.
      store.editTaskDetails(
        date,
        task.id,
        text: 'Board deck v2',
        outcome: null,
        due: '2026-12-24',
      );
      // Completing and carrying record reviewReady: false, as they always
      // have; everything else must come back unchanged.
      Map<String, dynamic> finishOf(Task t) =>
          t.finish!.toJson()..remove('reviewReady');
      expect(
        canonicalJson(finishOf(store.findTask(date, task.id)!)),
        canonicalJson(newerFinish()),
      );
      // Ticking, reopening and Undo.
      store.updateTask(date, task.id, status: TaskStatus.done);
      store.undo();
      expect(
        canonicalJson(finishOf(store.findTask(date, task.id)!)),
        canonicalJson(newerFinish()),
      );
      // Copies and Markdown.
      expect(
        canonicalJson(finishOf(store.findTask(date, task.id)!.clone())),
        canonicalJson(newerFinish()),
      );
      final markdown = markdownDay(date, store.tasksFor(date));
      final parsed = parseMarkdownTasks(markdown, keepIds: true).single;
      expect(canonicalJson(finishOf(parsed)), canonicalJson(newerFinish()));
      // Carrying to another day.
      final tomorrow = dateKey(parseDate(date).add(const Duration(days: 1)));
      store.moveTask(date, task.id, tomorrow);
      expect(
        canonicalJson(finishOf(store.findTask(tomorrow, task.id)!)),
        canonicalJson(newerFinish()),
      );
      // A step carried alone copies its parent's finish too.
      final parent = store.addTask('Parent');
      store.findTask(date, parent.id)!.finish = FinishPromise.fromJson(
        newerFinish(),
      );
      final step = store.addTask('Step', parentId: parent.id);
      store.moveTask(date, step.id, tomorrow);
      expect(
        canonicalJson(finishOf(store.findTask(tomorrow, parent.id)!)),
        canonicalJson(newerFinish()),
      );
      // Backup export and restore.
      final restored = await notebook();
      await restored.importJson(store.exportJson());
      expect(
        canonicalJson(finishOf(restored.findTask(tomorrow, task.id)!)),
        canonicalJson(newerFinish()),
      );
      restored.dispose();
      store.dispose();
    });

    test('a synced day with a brief and future keys is valid and merges', () {
      final day = {
        'date': '2026-12-20',
        'tasks': [
          {
            'id': 'a',
            'text': 'Board deck',
            'status': 'todo',
            'subtasks': <Object>[],
            'finish': newerFinish(),
          },
        ],
      };
      expect(() => validateSyncPayload('day:2026-12-20', day), returnsNormally);
      final local = jsonDecode(jsonEncode(day)) as Map<String, dynamic>;
      (local['tasks'] as List).first['text'] = 'Board deck v2';
      final merged = mergeSyncPayload('day:2026-12-20', day, local, day, true);
      expect(merged.issues, isEmpty);
      expect(
        canonicalJson((merged.payload!['tasks'] as List).first['finish']),
        canonicalJson(newerFinish()),
      );
      final badBrief = jsonDecode(jsonEncode(day)) as Map<String, dynamic>;
      (badBrief['tasks'] as List).first['finish']['brief']['inputs'] = 'x';
      expect(
        () => validateSyncPayload('day:2026-12-20', badBrief),
        throwsFormatException,
      );
    });

    test('brief shape matches the shared contract', () {
      Map<String, dynamic> input(String id, {Object? done = false}) => {
        'id': id,
        'text': 'x',
        'done': ?done,
      };
      final ids = [for (var i = 0; i < 200; i++) 'id-$i'];
      final valid = <Object>[
        <String, dynamic>{},
        {
          'future': {'nested': true},
        },
        {'outcome': '', 'deliverable': 'd' * 5000},
        {
          'inputs': [for (final id in ids) input(id)..['extra'] = 1],
          'dependsOn': ids,
        },
        {
          'inputs': [input('i' * 128)],
          'dependsOn': ['d' * 128],
        },
      ];
      final invalid = <Object?>[
        null,
        'brief',
        {'outcome': null},
        {'deliverable': 'd' * 5001},
        {
          'inputs': [
            for (final id in [...ids, 'one-more']) input(id),
          ],
        },
        {
          'dependsOn': [...ids, 'one-more'],
        },
        {
          'inputs': [input('')],
        },
        {
          'inputs': [input('i' * 129)],
        },
        {
          'inputs': [input('a', done: null)],
        },
        {
          'inputs': [
            {'id': 'a', 'text': 't' * 5001, 'done': false},
          ],
        },
        {
          'dependsOn': [''],
        },
        {
          'dependsOn': ['d' * 129],
        },
        {
          'dependsOn': [1],
        },
      ];
      Map<String, dynamic> dayWith(Object? brief) => {
        'date': '2026-12-20',
        'tasks': [
          {
            'id': 'a',
            'text': 'Board deck',
            'status': 'todo',
            'subtasks': <Object>[],
            'finish': {'brief': brief},
          },
        ],
      };
      for (final brief in valid) {
        expect(validBrief(brief), isTrue, reason: '$brief');
        expect(
          () => validateSyncPayload('day:2026-12-20', dayWith(brief)),
          returnsNormally,
        );
        final read = FinishPromise.fromJson({'brief': brief});
        expect(read.extra.containsKey('brief'), isFalse);
        expect(
          canonicalJson(read.toJson()['brief'] ?? <String, dynamic>{}),
          canonicalJson({
            for (final e in (brief as Map).entries)
              if (e.value != '') e.key: e.value,
          }),
        );
      }
      for (final brief in invalid) {
        expect(validBrief(brief), isFalse, reason: '$brief');
        expect(
          () => validateSyncPayload('day:2026-12-20', dayWith(brief)),
          throwsFormatException,
        );
      }
      // An unreadable brief is kept untouched.
      final kept = FinishPromise.fromJson({'brief': invalid[3]});
      expect(kept.brief, isNull);
      expect(kept.toJson()['brief'], invalid[3]);
    });
  });

  group('brief edits', () {
    test('round trip, trimming and removal of an empty brief', () async {
      final store = await notebook();
      final date = store.selectedDate;
      final task = store.addTask('Board deck');
      final other = store.addTask('Collect numbers');
      store.editTaskDetails(
        date,
        task.id,
        text: 'Board deck',
        outcome: 'Approved by the board',
        due: null,
        brief: BriefEdit(
          outcome: '  The board can decide ',
          deliverable: 'Ten-slide deck',
          inputs: [
            BriefInput(id: 'i1', text: 'Q4 numbers'),
            BriefInput(id: 'blank', text: '   '),
          ],
          dependsOn: [other.id, other.id, task.id],
        ),
      );
      final stored = store.findTask(date, task.id)!;
      expect(stored.finish!.toJson(), {
        'doneWhen': 'Approved by the board',
        'brief': {
          'outcome': 'The board can decide',
          'deliverable': 'Ten-slide deck',
          'inputs': [
            {'id': 'i1', 'text': 'Q4 numbers', 'done': false},
          ],
          'dependsOn': [other.id],
        },
      });
      expect(store.undoLabel, 'Task edited');
      store.undo();
      expect(store.findTask(date, task.id)!.finish?.brief, isNull);
      store.editTaskDetails(
        date,
        task.id,
        text: 'Board deck',
        outcome: null,
        due: null,
        brief: BriefEdit(deliverable: 'Deck', dependsOn: [other.id]),
      );
      expect(store.findTask(date, task.id)!.finish!.brief!.deliverable, 'Deck');
      store.editTaskDetails(
        date,
        task.id,
        text: 'Board deck',
        outcome: null,
        due: null,
        brief: const BriefEdit(
          outcome: '',
          deliverable: '',
          inputs: [],
          dependsOn: [],
        ),
      );
      expect(
        store.findTask(date, task.id)!.finish!.toJson(),
        isNot(contains('brief')),
      );
      store.dispose();
    });
  });

  group('ready check', () {
    Task ready() => Task(
      text: 'Board deck',
      finish: FinishPromise(
        doneWhen: 'Approved',
        brief: TaskBrief(
          deliverable: 'Deck',
          inputs: [BriefInput(text: 'Numbers', done: true)],
          dependsOn: ['done-task', 'missing-task'],
        ),
      ),
    );
    final others = {
      'done-task': Task(
        id: 'done-task',
        text: 'Collect',
        status: TaskStatus.done,
      ),
      'open-task': Task(id: 'open-task', text: 'Logo files\nfrom Ana'),
    };
    BriefGap? gap(Task task, {bool destination = true}) => briefGap(
      task,
      destination: destination,
      lookup: (id) => others[id],
    )?.gap;

    test('first missing item in the shared order', () {
      final task = ready();
      expect(gap(task), isNull);
      // An id that no longer resolves counts as finished.
      expect(gap(task, destination: false), BriefGap.destination);
      task.finish!.brief!.dependsOn.add('open-task');
      final waiting = briefGap(
        task,
        destination: true,
        lookup: (id) => others[id],
      )!;
      expect(waiting.gap, BriefGap.dependency);
      expect(waiting.detail, 'Logo files');
      task.finish!.brief!.inputs.addAll([
        BriefInput(text: 'Font'),
        BriefInput(text: 'Venue'),
      ]);
      final inputs = briefGap(
        task,
        destination: true,
        lookup: (id) => others[id],
      )!;
      expect(inputs.gap, BriefGap.inputs);
      expect(inputs.detail, 2);
      task.finish!.doneWhen = ' ';
      expect(gap(task), BriefGap.doneWhen);
      task.finish!.brief!.deliverable = null;
      expect(gap(task), BriefGap.deliverable);
      expect(gap(task, destination: false), BriefGap.destination);
      expect(gap(Task(text: 'Plain')), BriefGap.deliverable);
    });

    test('the assignment body adds the brief and keeps its id', () {
      final plain = Task(id: 'task-1', text: 'Board deck');
      final briefed = Task(id: 'task-1', text: 'Board deck')
        ..finish = ready().finish;
      final a = WorkspaceAssignment.fromTask(
        'uid',
        'studio',
        DatedTask('2026-12-20', plain),
        '',
      );
      final b = WorkspaceAssignment.fromTask(
        'uid',
        'studio',
        DatedTask('2026-12-20', briefed),
        '',
      );
      expect(b.id, a.id);
      expect(a.body.containsKey('brief'), isFalse);
      expect(Map.of(b.body)..remove('brief'), a.body);
      expect(b.body['brief'], {
        'deliverable': 'Deck',
        'inputs': [
          {
            'id': briefed.finish!.brief!.inputs.single.id,
            'text': 'Numbers',
            'done': true,
          },
        ],
        'dependsOn': ['done-task', 'missing-task'],
        'doneWhen': 'Approved',
      });
    });
  });

  group('draft brief', () {
    test('fills only empty fields, with Undo of what it wrote', () async {
      final store = await notebook();
      final date = store.selectedDate;
      final task = store.addTask('Board deck');
      store.editTaskDetails(
        date,
        task.id,
        text: 'Board deck',
        outcome: null,
        due: null,
        brief: const BriefEdit(deliverable: 'My own deck'),
      );
      Map<String, dynamic>? sent;
      final ai = AiService(
        MemoryCredentials()..values['openai'] = 'key',
        client: MockClient((request) async {
          sent = jsonDecode(
            (jsonDecode(request.body)['messages'] as List).last['content'],
          );
          return http.Response(
            jsonEncode({
              'choices': [
                {
                  'message': {
                    'content': jsonEncode({
                      'outcome': 'The board can decide',
                      'deliverable': 'A deck',
                      'doneWhen': 'Board approves',
                      'inputs': ['Q4 numbers', ''],
                    }),
                  },
                },
              ],
            }),
            200,
          );
        }),
      );
      await store.draftBrief(
        date,
        task.id,
        (original) => ai.draftBrief(
          Preferences(provider: 'openai'),
          original,
          evidence: {
            'excerpts': ['Mei: the board needs the deck by Friday'],
          },
        ),
      );
      expect(sent!['task'], 'Board deck');
      expect(sent!['meetingEvidence'], isNotNull);
      final finish = store.findTask(date, task.id)!.finish!;
      expect(finish.doneWhen, 'Board approves');
      expect(finish.brief!.outcome, 'The board can decide');
      // The person's own deliverable wins.
      expect(finish.brief!.deliverable, 'My own deck');
      expect(finish.brief!.inputs.map((i) => i.text), ['Q4 numbers']);
      expect(store.undoLabel, 'Brief drafted');
      store.undo();
      final after = store.findTask(date, task.id)!.finish!;
      expect(after.doneWhen, isNull);
      expect(after.brief!.toJson(), {'deliverable': 'My own deck'});
      store.dispose();
    });

    test('a deleted task gets nothing and no error', () async {
      final store = await notebook();
      final date = store.selectedDate;
      final task = store.addTask('Board deck');
      final reply = Completer<BriefDraft>();
      final pending = store.draftBrief(date, task.id, (_) => reply.future);
      expect(store.draftingBrief(date, task.id), isTrue);
      store.deleteTask(date, task.id);
      reply.complete(const BriefDraft(deliverable: 'Deck'));
      await pending;
      expect(store.briefErrors, isEmpty);
      expect(store.undoLabel, 'Task deleted');
      expect(store.draftingBrief(date, task.id), isFalse);
      store.dispose();
    });

    test('a failure stays on the brief and core work goes on', () async {
      final store = await notebook();
      final date = store.selectedDate;
      final task = store.addTask('Board deck');
      final reply = Completer<BriefDraft>();
      final pending = store.draftBrief(date, task.id, (_) => reply.future);
      // Editing and completing never wait for the draft.
      store.addTask('Another');
      store.updateTask(date, task.id, status: TaskStatus.done);
      reply.completeError(const AiException('HTTP 500'));
      await pending;
      expect(store.briefErrors['$date/${task.id}'].toString(), 'HTTP 500');
      expect(store.findTask(date, task.id)!.status, TaskStatus.done);
      store.dispose();
    });

    test('a reply with nothing usable is an error', () async {
      final ai = provider({'outcome': ' ', 'inputs': <Object>[]});
      await expectLater(
        ai.draftBrief(Preferences(provider: 'openai'), Task(text: 'x')),
        throwsA(isA<AiException>()),
      );
    });
  });
}
