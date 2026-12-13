import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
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
}
