import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/screens/plan_screen.dart';
import 'package:sticky_todo/services/ai_service.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

/// A provider that streams the reply in small pieces as server-sent events.
MockClient streamingClient(List<String> events, {List<String>? sentBodies}) =>
    MockClient.streaming((request, body) async {
      sentBodies?.add(await body.bytesToString());
      final controller = StreamController<List<int>>();
      () async {
        for (final event in events) {
          await Future<void>.delayed(Duration.zero);
          controller.add(utf8.encode('$event\n\n'));
        }
        await controller.close();
      }();
      return http.StreamedResponse(
        controller.stream,
        200,
        headers: {'content-type': 'text/event-stream; charset=utf-8'},
      );
    });

/// Splits a JSON reply into OpenAI-style deltas of a few characters each.
List<String> openAiEvents(String reply, {int size = 7}) => [
  for (var i = 0; i < reply.length; i += size)
    'data: ${jsonEncode({
      'choices': [
        {
          'delta': {'content': reply.substring(i, (i + size).clamp(0, reply.length))},
        },
      ],
    })}',
  'data: [DONE]',
];

const reply =
    '{"finishSuggestion":"Booked","subtasks":[{"text":"Find the number"},'
    '{"text":"Call before noon"},{"text":"Note the \\"slot\\""}]}';

void main() {
  test('partial replies yield only finished step texts', () {
    expect(partialSteps('{"subtasks":[{"text":"One"},{"text":"Tw'), ['One']);
    expect(partialSteps('{"finishSuggestion":"x","subtasks":['), isEmpty);
    expect(partialSteps('{"subtasks":[{"text":"Say \\"hi\\""}]}'), [
      'Say "hi"',
    ]);
    expect(partialSteps('no json yet'), isEmpty);
  });

  test('OpenAI-compatible replies stream steps as they finish', () async {
    final sent = <String>[];
    final service = AiService(
      MemoryCredentials()..values['openai'] = 'key',
      client: streamingClient(openAiEvents(reply), sentBodies: sent),
    );
    final seen = <List<String>>[];
    final result = await service.breakdown(
      Preferences(provider: 'openai'),
      Task(id: 't', text: 'Book the dentist'),
      onSteps: seen.add,
    );
    expect(jsonDecode(sent.single)['stream'], isTrue);
    expect(seen.map((s) => s.length), [1, 2, 3]);
    expect(result.steps, [
      'Find the number',
      'Call before noon',
      'Note the "slot"',
    ]);
    expect(result.outcome, 'Booked');
  });

  test('Anthropic replies stream from content deltas', () async {
    final events = [
      'event: message_start\ndata: {"type":"message_start"}',
      for (var i = 0; i < reply.length; i += 9)
        'event: content_block_delta\ndata: ${jsonEncode({
          'type': 'content_block_delta',
          'delta': {'type': 'text_delta', 'text': reply.substring(i, (i + 9).clamp(0, reply.length))},
        })}',
      'event: message_stop\ndata: {"type":"message_stop"}',
    ];
    final service = AiService(
      MemoryCredentials()..values['anthropic'] = 'key',
      client: streamingClient(events),
    );
    final seen = <int>[];
    final result = await service.breakdown(
      Preferences(provider: 'anthropic'),
      Task(id: 't', text: 'Book the dentist'),
      onSteps: (steps) => seen.add(steps.length),
    );
    expect(seen, [1, 2, 3]);
    expect(result.steps, hasLength(3));
  });

  test(
    'a provider that ignores streaming still answers in one piece',
    () async {
      final service = AiService(
        MemoryCredentials()..values['openai'] = 'key',
        client: MockClient(
          (_) async => http.Response(
            jsonEncode({
              'choices': [
                {
                  'message': {'content': reply},
                },
              ],
            }),
            200,
            headers: {'content-type': 'application/json'},
          ),
        ),
      );
      final result = await service.breakdown(
        Preferences(provider: 'openai'),
        Task(id: 't', text: 'Book the dentist'),
        onSteps: (_) {},
      );
      expect(result.steps, hasLength(3));
    },
  );

  test('an error event mid-stream is reported without the key', () async {
    final service = AiService(
      MemoryCredentials()..values['openai'] = 'secret-key',
      client: streamingClient([
        openAiEvents(reply).first,
        'data: {"error":{"message":"overloaded secret-key"}}',
      ]),
    );
    await expectLater(
      service.breakdown(
        Preferences(provider: 'openai'),
        Task(id: 't', text: 'Book the dentist'),
        onSteps: (_) {},
      ),
      throwsA(
        isA<AiException>().having(
          (e) => e.message,
          'message',
          allOf(
            contains('stopped while replying'),
            isNot(contains('secret-key')),
          ),
        ),
      ),
    );
  });

  test('the store shows drafts while steps stream, then adds them', () async {
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final task = store.addTask('Book the dentist');
    final date = store.selectedDate;
    final key = '$date/${task.id}';
    final release = Completer<void>();
    final running = store.suggestSteps(date, task.id, (_, onSteps) async {
      onSteps(['Find the number']);
      await release.future;
      return ['Find the number', 'Call before noon'];
    });
    await Future<void>.delayed(Duration.zero);
    expect(store.breakdownDrafts[key], ['Find the number']);
    expect(task.subtasks, isEmpty, reason: 'drafts are not steps yet');
    release.complete();
    await running;
    expect(store.breakdownDrafts, isEmpty);
    expect(task.subtasks.map((s) => s.text), [
      'Find the number',
      'Call before noon',
    ]);
    store.dispose();
  });

  testWidgets('streamed steps show on their row before they are added', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final task = store.addTask('Book the dentist');
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();
    final release = Completer<List<String>>();
    late final Future<void> running;
    await tester.runAsync(() async {
      running = store.suggestSteps(store.selectedDate, task.id, (_, onSteps) {
        onSteps(['Find the number']);
        return release.future;
      });
      await Future<void>.delayed(Duration.zero);
    });
    await tester.pump();
    expect(find.text('Find the number'), findsOneWidget);
    expect(task.subtasks, isEmpty);
    await tester.runAsync(() async {
      release.complete(['Find the number', 'Call before noon']);
      await running;
    });
    await tester.pumpAndSettle();
    expect(store.breakdownDrafts, isEmpty);
    expect(task.subtasks, hasLength(2));
    expect(find.text('Suggested steps added'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  test('partial plans yield only finished blocks', () {
    const text =
        '{"plan":"x","schedule":[{"taskId":"a","time":"09:00","action":"Say {hi}"},{"taskId":"b","ti';
    final blocks = partialObjects(text, 'schedule');
    expect(blocks, hasLength(1));
    expect(blocks.first['action'], 'Say {hi}');
    expect(partialObjects('{"plan":"no schedule yet', 'schedule'), isEmpty);
  });

  test('a streamed day plan reports blocks as they are written', () async {
    final date = '2026-12-13';
    const planReply =
        '{"plan":"Two blocks","schedule":[{"taskId":"2026-12-13/a","time":"09:00","endTime":"09:30","action":"Draft","assignedTo":"human"},'
        '{"taskId":"2026-12-13/a","time":"10:00","endTime":"10:30","action":"Review","assignedTo":"human"}]}';
    final service = AiService(
      MemoryCredentials()..values['openai'] = 'key',
      client: streamingClient(openAiEvents(planReply, size: 11)),
    );
    final seen = <int>[];
    final plan = await service.plan(
      Preferences(provider: 'openai'),
      [DatedTask(date, Task(id: 'a', text: 'Write the memo'))],
      date,
      '09:00',
      '12:00',
      const [],
      onBlocks: (blocks) => seen.add(blocks.length),
    );
    expect(seen, [1, 2]);
    expect(plan.blocks, hasLength(2));
  });

  testWidgets('the plan screen lists blocks while the plan is drafted', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(400, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final task = store.addTask('Draft the research note');
    store.preferences.provider = 'openai';
    (store.credentials as MemoryCredentials).values['openai'] = 'fixture';
    final reply = jsonEncode({
      'plan': 'Two blocks.',
      'schedule': [
        for (final (start, end, action) in [
          ('09:00', '09:30', 'Draft one paragraph'),
          ('10:00', '10:30', 'Check the figures'),
        ])
          {
            'taskId': '${store.today}/${task.id}',
            'time': start,
            'endTime': end,
            'action': action,
            'assignedTo': 'human',
          },
      ],
    });
    final split = reply.indexOf('},{') + 2;
    String event(String piece) =>
        'data: ${jsonEncode({
          'choices': [
            {
              'delta': {'content': piece},
            },
          ],
        })}\n\n';
    final body = StreamController<List<int>>();
    final ai = AiService(
      store.credentials,
      client: MockClient.streaming((request, requestBody) async {
        await requestBody.drain<void>();
        return http.StreamedResponse(
          body.stream,
          200,
          headers: {'content-type': 'text/event-stream'},
        );
      }),
    );
    var opened = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: PlanScreen(store: store, ai: ai, openFocus: () => opened++),
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Generate plan'), 160);
    await tester.tap(find.text('Generate plan'));
    await tester.pump();
    // The HTTP stream only moves in real time, not on the test's fake clock.
    Future<void> deliver(Future<void> Function() step) =>
        tester.runAsync(() async {
          await step();
          await Future<void>.delayed(const Duration(milliseconds: 50));
        });
    await deliver(
      () async => body.add(utf8.encode(event(reply.substring(0, split)))),
    );
    await tester.pump();
    expect(find.text('09:00–09:30 · Draft one paragraph'), findsOneWidget);
    expect(find.text('Apply plan'), findsNothing);
    expect(find.text('Apply & focus'), findsNothing);
    await deliver(() async {
      body.add(utf8.encode(event(reply.substring(split))));
      await body.close();
    });
    await tester.pumpAndSettle();
    expect(find.text('09:00–09:30 · Draft one paragraph'), findsNothing);
    expect(find.text('Check the figures'), findsOneWidget);
    expect(find.text('Apply & focus'), findsOneWidget);
    await tester.ensureVisible(find.text('Apply & focus'));
    await tester.tap(find.text('Apply & focus'));
    await tester.pumpAndSettle();
    expect(opened, 1);
    expect(store.focus.activeSession?.taskId, task.id);
    expect(task.subtasks, hasLength(2));
    expect(tester.takeException(), isNull);
    store.dispose();
  });
}
