// Optional review captures:
// STICKY_SCREENSHOTS=/path/to/output flutter test test/task_brief_ui_test.dart
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/interface_locale.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/screens/account_screen.dart';
import 'package:sticky_todo/services/ai_service.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';
import 'package:sticky_todo/widgets/assignment_entry.dart';
import 'package:sticky_todo/widgets/task_brief.dart';
import 'package:sticky_todo/widgets/task_tile.dart';
import 'package:sticky_todo/widgets/workspace_assignments.dart';

Future<StickyStore> notebook() async {
  final store = StickyStore(
    persistence: MemoryPersistence(),
    credentials: MemoryCredentials(),
  );
  await store.initialize();
  return store;
}

Finder inEditor(Finder finder) =>
    find.descendant(of: find.byType(TaskEditor), matching: finder);

String english(String key) => key;

Future<void> openEditor(
  WidgetTester tester, [
  String Function(String) t = english,
]) async {
  if (find.byTooltip(t('Edit task')).evaluate().isEmpty) {
    await tester.tap(find.byTooltip(t('Show task actions and steps')).first);
    await tester.pumpAndSettle();
  }
  await tester.tap(find.byTooltip(t('Edit task')).first);
  await tester.pumpAndSettle();
  expect(find.byType(TaskEditor), findsOneWidget);
}

Future<void> openBrief(
  WidgetTester tester, [
  String Function(String) t = english,
]) async {
  await tester.ensureVisible(inEditor(find.text(t('Brief'))));
  await tester.tap(inEditor(find.text(t('Brief'))));
  await tester.pumpAndSettle();
}

Future<void> tapIn(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

/// The editor's grid, checked on whatever is on screen: icons on the control
/// column, titles and input text on the content column, checkboxes and
/// Remove centred on their input's first line.
void expectGrid(WidgetTester tester, [String Function(String) t = english]) {
  final due = inEditor(find.byIcon(Icons.event_outlined));
  final left = tester.getTopLeft(due).dx;
  final content = left + editorContentInset;
  double x(Finder f) => tester.getTopLeft(f).dx;
  for (final label in ['Add input', 'Draft brief', 'Suggest outcome']) {
    final text = inEditor(find.text(t(label)));
    if (text.evaluate().isEmpty) continue;
    expect(x(text), closeTo(content, .01), reason: label);
  }
  for (final icon in [Icons.add, Icons.auto_awesome_outlined, Icons.link]) {
    for (final element in inEditor(find.byIcon(icon)).evaluate()) {
      final box = element.renderObject! as RenderBox;
      final centre = box.localToGlobal(box.size.center(Offset.zero)).dx;
      expect(centre, closeTo(left + editorControlColumn / 2, .01));
    }
  }
  final boxes = inEditor(
    find.byWidgetPredicate(
      (w) =>
          w is Icon &&
          (w.icon == Icons.check_box_outline_blank_rounded ||
              w.icon == Icons.check_box_rounded),
    ),
  );
  final removes = inEditor(find.byTooltip(t('Remove')));
  final fields = find.descendant(
    of: find.byWidgetPredicate((w) => w.runtimeType.toString() == '_InputRow'),
    matching: find.byType(EditableText),
  );
  for (var i = 0; i < boxes.evaluate().length; i++) {
    expect(x(boxes.at(i)), closeTo(left, .01));
    final field = fields.at(i);
    expect(x(field), closeTo(content, .01));
    final style = tester.widget<EditableText>(field).style;
    final line =
        MediaQuery.textScalerOf(tester.element(field)).scale(style.fontSize!) *
        style.height!;
    final firstLine = tester.getTopLeft(field).dy + line / 2;
    expect(tester.getCenter(boxes.at(i)).dy, closeTo(firstLine, .5));
    expect(tester.getCenter(removes.at(i)).dy, closeTo(firstLine, .5));
    expect(tester.getSize(removes.at(i)).height, greaterThanOrEqualTo(48));
  }
  // One right column: every Remove (inputs and dependencies) is centred half
  // that column in from the fields' right edge.
  final fieldRight = tester
      .getTopRight(inEditor(find.widgetWithText(TextField, t('Deliverable'))))
      .dx;
  for (final element in removes.evaluate()) {
    final box = element.renderObject! as RenderBox;
    final centre = box.localToGlobal(box.size.center(Offset.zero)).dx;
    expect(centre, closeTo(fieldRight - editorTrailingColumn / 2, .01));
    expect(box.size.width, greaterThanOrEqualTo(48));
  }
  // Dependency chips start on the content column, their status icons line up.
  for (final icon in [
    Icons.radio_button_unchecked_rounded,
    Icons.check_circle_rounded,
  ]) {
    for (final element in inEditor(find.byIcon(icon)).evaluate()) {
      final box = element.renderObject! as RenderBox;
      expect(box.localToGlobal(Offset.zero).dx, closeTo(content + 12, .01));
    }
  }
}

class FakeAccount extends CloudSyncController {
  FakeAccount(StickyStore store)
    : super(
        store: store,
        openBrowser: (_) async => false,
        transport: CloudTransport(
          client: MockClient(
            (request) async => http.Response(
              jsonEncode({
                'workspaces': [
                  {'id': 'studio', 'role': 'editor', 'name': 'Studio'},
                ],
              }),
              200,
            ),
          ),
        ),
      ) {
    ready = true;
    server = dianeSharedOrigin;
    session = AccountSession(
      origin: dianeSharedOrigin,
      projectId: 'dear-diane-202610',
      apiKey: 'fixture',
      uid: 'alice',
      email: 'alice@example.test',
      idToken: 'fixture',
      refreshToken: 'fixture',
      expiresAt: DateTime.now().millisecondsSinceEpoch + 3600000,
    );
  }
}

class GatedAccount extends FakeAccount {
  GatedAccount(super.store);
  bool allowed = false;
  @override
  bool get briefsAllowed => allowed;
  void notify() => notifyListeners();
}

void main() {
  for (final size in [const Size(360, 640), const Size(430, 932)]) {
    testWidgets(
      'brief: inputs, dependency and save with Undo at ${size.width.toInt()}',
      (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final store = await notebook();
        final task = store.addTask('Prepare the board deck');
        final other = store.addTask('Collect the Q4 numbers');
        await tester.pumpWidget(StickyApp(store: store));
        await tester.pumpAndSettle();
        await openEditor(tester);
        // Nothing on the row; the brief is closed and quiet until opened.
        expect(inEditor(find.text('Outcome')), findsNothing);
        expect(inEditor(find.text('Choose a destination')), findsNothing);
        await openBrief(tester);
        // No brief yet: no line.
        expect(inEditor(find.text('Choose a destination')), findsNothing);
        await tester.enterText(
          inEditor(find.widgetWithText(TextField, 'Outcome')),
          'The board can decide',
        );
        await tester.pump();
        // Signed out, a brief still names its first missing item.
        expect(inEditor(find.text('Choose a destination')), findsOneWidget);
        await tester.enterText(
          inEditor(find.widgetWithText(TextField, 'Deliverable')),
          'Ten-slide deck',
        );
        await tapIn(tester, inEditor(find.text('Add input')));
        tester.testTextInput.enterText('Q4 numbers');
        await tester.pump();
        // Done on the keyboard adds the next input.
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        tester.testTextInput.enterText('Logo files');
        await tester.pumpAndSettle();
        expectGrid(tester);
        await tapIn(
          tester,
          inEditor(find.byIcon(Icons.check_box_outline_blank_rounded)).first,
        );
        expect(inEditor(find.byIcon(Icons.check_box_rounded)), findsOneWidget);
        await tapIn(tester, inEditor(find.byTooltip('Remove')).last);
        expect(inEditor(find.text('Logo files')), findsNothing);
        await tapIn(tester, inEditor(find.text('Depends on')));
        await tester.tap(find.text('Collect the Q4 numbers').last);
        await tester.pumpAndSettle();
        expect(
          inEditor(find.byIcon(Icons.radio_button_unchecked_rounded)),
          findsOneWidget,
        );
        expectGrid(tester);
        await tapIn(tester, inEditor(find.text('Save')));
        final brief = store.findTask(store.selectedDate, task.id)!.finish!;
        expect(brief.brief!.outcome, 'The board can decide');
        expect(brief.brief!.deliverable, 'Ten-slide deck');
        expect(brief.brief!.inputs.map((i) => (i.text, i.done)), [
          ('Q4 numbers', true),
        ]);
        expect(brief.brief!.dependsOn, [other.id]);
        expect(find.text('Task edited'), findsOneWidget);
        await tester.tap(find.text('Undo'));
        await tester.pumpAndSettle();
        expect(
          store.findTask(store.selectedDate, task.id)!.finish?.brief,
          isNull,
        );
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
        store.dispose();
      },
    );
  }

  testWidgets('reduced motion opens the brief and adds inputs at once', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    final store = await notebook();
    store.addTask('Prepare the board deck');
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();
    await openEditor(tester);
    await tester.ensureVisible(inEditor(find.text('Brief')));
    await tester.pumpAndSettle();
    await tester.tap(inEditor(find.text('Brief')));
    await tester.pump();
    await tester.pump();
    // Fully open on the first frames (only the touch ripple still runs).
    final draft = inEditor(find.text('Draft brief'));
    final opened = tester.getRect(draft);
    await tester.pumpAndSettle();
    expect(tester.getRect(draft), opened);
    await tester.ensureVisible(inEditor(find.text('Add input')));
    await tester.pumpAndSettle();
    final before = tester.getTopLeft(draft).dy;
    await tester.tap(inEditor(find.text('Add input')));
    await tester.pump();
    await tester.pump();
    final added = tester.getTopLeft(draft).dy;
    expect(added, greaterThanOrEqualTo(before + 48));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(draft).dy, added);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  testWidgets('a draft fills untouched fields while the editor is open', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final store = await notebook();
    store.preferences.provider = 'openai';
    final task = store.addTask('Prepare the board deck');
    final reply = Completer<String>();
    var calls = 0;
    final ai = AiService(
      MemoryCredentials()..values['openai'] = 'key',
      client: MockClient((request) async {
        calls++;
        return http.Response(
          jsonEncode({
            'choices': [
              {
                'message': {'content': await reply.future},
              },
            ],
          }),
          200,
        );
      }),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () => editTask(
                context,
                store,
                ai,
                store.selectedDate,
                store.findTask(store.selectedDate, task.id)!,
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await openBrief(tester);
    await tester.enterText(
      inEditor(find.widgetWithText(TextField, 'Outcome')),
      'My own outcome',
    );
    await tester.ensureVisible(inEditor(find.text('Draft brief')));
    await tester.tap(inEditor(find.text('Draft brief')));
    // The spinner runs while the draft is out; pump frames, do not settle.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(calls, 1);
    expect(store.draftingBrief(store.selectedDate, task.id), isTrue);
    // Typing goes on while the draft is out.
    await tester.enterText(
      inEditor(find.widgetWithText(TextField, 'Task')),
      'Prepare the board deck for Friday',
    );
    await tester.pump();
    reply.complete(
      jsonEncode({
        'outcome': 'Drafted outcome',
        'deliverable': 'Drafted deck',
        'doneWhen': 'Board approves',
        'inputs': ['Q4 numbers'],
      }),
    );
    await tester.pumpAndSettle();
    final field = tester.widget<TextField>(
      inEditor(find.widgetWithText(TextField, 'Deliverable')),
    );
    expect(field.controller!.text, 'Drafted deck');
    expect(
      tester
          .widget<TextField>(
            inEditor(find.widgetWithText(TextField, 'Outcome')),
          )
          .controller!
          .text,
      'My own outcome',
    );
    expect(inEditor(find.text('Board approves')), findsOneWidget);
    expect(inEditor(find.text('Q4 numbers')), findsOneWidget);
    expect(inEditor(find.text('Brief drafted')), findsOneWidget);
    // Undo takes back the draft, here and in the notebook.
    await tapIn(tester, inEditor(find.text('Undo')));
    expect(
      tester
          .widget<TextField>(
            inEditor(find.widgetWithText(TextField, 'Deliverable')),
          )
          .controller!
          .text,
      '',
    );
    await tapIn(tester, inEditor(find.text('Save')));
    final saved = store.findTask(store.selectedDate, task.id)!;
    expect(saved.text, 'Prepare the board deck for Friday');
    expect(saved.finish!.brief!.outcome, 'My own outcome');
    expect(saved.finish!.brief!.deliverable, isNull);
    expect(saved.finish!.doneWhen, isNull);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  testWidgets('a failed draft stays on the brief', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final store = await notebook();
    store.preferences.provider = 'openai';
    final task = store.addTask('Prepare the board deck');
    final ai = AiService(
      MemoryCredentials()..values['openai'] = 'key',
      client: MockClient(
        (_) async => http.Response('{"error":{"message":"busy"}}', 503),
      ),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () => editTask(
                context,
                store,
                ai,
                store.selectedDate,
                store.findTask(store.selectedDate, task.id)!,
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await openBrief(tester);
    await tapIn(tester, inEditor(find.text('Draft brief')));
    await tester.pumpAndSettle();
    expect(inEditor(find.textContaining('HTTP 503')), findsOneWidget);
    expect(find.byType(SnackBar), findsNothing);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  testWidgets('the ready line is advisory; Assign enables as before', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final store = await notebook();
    final task = store.addTask('Prepare the board deck');
    final prerequisite = store.addTask('Collect the Q4 numbers');
    final account = FakeAccount(store);
    Future<void> show() async {
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ListView(
              children: [
                WorkspaceAssignments(
                  account: account,
                  initialTask: '${store.selectedDate}:${task.id}',
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    FilledButton assign() =>
        tester.widget(find.widgetWithText(FilledButton, 'Assign in Shiprite'));
    void edit(BriefEdit brief, {String? doneWhen}) => store.editTaskDetails(
      store.selectedDate,
      task.id,
      text: task.text,
      outcome: doneWhen,
      due: null,
      brief: brief,
    );

    // Without a brief nothing new shows, before or after choosing.
    await show();
    expect(find.text('Choose a destination'), findsNothing);
    await account.chooseWorkspace('studio');
    await show();
    expect(find.text('Add a deliverable'), findsNothing);
    expect(assign().onPressed, isNotNull);
    await account.chooseWorkspace('');
    edit(const BriefEdit(outcome: 'The board can decide'));
    await show();
    expect(find.text('Choose a destination'), findsOneWidget);
    await account.chooseWorkspace('studio');
    await show();
    expect(find.text('Choose a destination'), findsNothing);
    expect(find.text('Add a deliverable'), findsOneWidget);
    // Advisory only: Assign enables exactly as before.
    expect(assign().onPressed, isNotNull);
    edit(const BriefEdit(deliverable: 'Deck'));
    await show();
    expect(find.text("Add when it's done"), findsOneWidget);
    edit(
      BriefEdit(
        inputs: [
          BriefInput(text: 'Numbers'),
          BriefInput(text: 'Logo'),
        ],
      ),
      doneWhen: 'Approved',
    );
    await show();
    expect(find.text('2 inputs still open'), findsOneWidget);
    final inputs = store.findTask(store.selectedDate, task.id)!.finish!.brief!;
    edit(
      BriefEdit(
        inputs: [for (final i in inputs.inputs) i..done = true],
        dependsOn: [prerequisite.id, 'gone'],
      ),
    );
    await show();
    expect(find.text('Waiting on Collect the Q4 numbers'), findsOneWidget);
    expect(assign().onPressed, isNotNull);
    store.updateTask(
      store.selectedDate,
      prerequisite.id,
      status: TaskStatus.done,
    );
    await show();
    expect(find.textContaining('Waiting on'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    account.dispose();
    store.dispose();
  });

  testWidgets('a synced notebook shows the brief only if its host stores it', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final store = await notebook();
    final task = store.addTask('Prepare the board deck');
    // A brief another client wrote stays intact while hidden.
    store.findTask(store.selectedDate, task.id)!.finish = FinishPromise(
      brief: TaskBrief(deliverable: 'Deck', extra: {'future': 1}),
    );
    final account = GatedAccount(store);
    await tester.pumpWidget(
      AssignmentEntry(
        account: account,
        open: (_, _) {},
        child: StickyApp(store: store),
      ),
    );
    await tester.pumpAndSettle();
    await openEditor(tester);
    expect(inEditor(find.text('Brief')), findsNothing);
    expect(inEditor(find.text('Draft brief')), findsNothing);
    // The host starts storing briefs: the section appears in place.
    account.allowed = true;
    account.notify();
    await tester.pumpAndSettle();
    expect(inEditor(find.text('Brief')), findsOneWidget);
    account.allowed = false;
    account.notify();
    await tester.pumpAndSettle();
    await tester.enterText(
      inEditor(find.widgetWithText(TextField, 'Task')),
      'Prepare the board deck for Friday',
    );
    await tapIn(tester, inEditor(find.text('Save')));
    final saved = store.findTask(store.selectedDate, task.id)!;
    expect(saved.text, 'Prepare the board deck for Friday');
    expect(saved.finish!.toJson()['brief'], {
      'future': 1,
      'deliverable': 'Deck',
    });
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    account.dispose();
    store.dispose();
  });

  final output = Platform.environment['STICKY_SCREENSHOTS'];
  testWidgets('brief review captures', skip: output == null, (tester) async {
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.runAsync(() async {
      final bytes = ByteData.sublistView(
        File('/System/Library/Fonts/Supplemental/Arial Unicode.ttf')
            .readAsBytesSync(),
      );
      await (FontLoader('Roboto')..addFont(Future.value(bytes))).load();
      await (FontLoader(
        'MaterialIcons',
      )..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'))).load();
    });
    for (final language in ['en', 'zh-Hans']) {
      for (final size in [const Size(360, 640), const Size(430, 932)]) {
        tester.view.physicalSize = size;
        tester.view.resetViewInsets();
        final store = await notebook();
        store.preferences.interfaceLanguage = language;
        final zh = language == 'zh-Hans';
        String t(String key) => translateLabel(language, key, const []);
        // Signed in with a workspace chosen, so the line names what the
        // brief itself still needs.
        final account = FakeAccount(store);
        await account.chooseWorkspace('studio');
        final task = store.addTask(
          zh ? '为周五的董事会准备汇报材料' : 'Prepare the board deck for Friday',
        );
        final waiting = store.addTask(
          zh ? '收集第四季度的数字，并和财务确认每一项都与审计后的报表一致' : 'Collect the Q4 numbers and confirm every line with finance against the audited statements',
        );
        final done = store.addTask(zh ? '预订会议室' : 'Book the room');
        store.updateTask(store.selectedDate, done.id, status: TaskStatus.done);
        final key = GlobalKey();
        final navigator = GlobalKey<NavigatorState>();
        await tester.pumpWidget(
          RepaintBoundary(
            key: key,
            child: AssignmentEntry(
              account: account,
              open: (_, _) {},
              child: StickyApp(store: store, navigatorKey: navigator),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final name = '$language-${size.width.toInt()}x${size.height.toInt()}';
        Future<void> capture(String state) async {
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          final boundary =
              key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          await tester.runAsync(() async {
            final image = await boundary.toImage(pixelRatio: 2);
            final data = await image.toByteData(format: ui.ImageByteFormat.png);
            await Directory(output!).create(recursive: true);
            await File('$output/$name-$state.png')
                .writeAsBytes(data!.buffer.asUint8List());
            image.dispose();
          });
        }

        Future<void> scrollToBrief() async {
          await tester.ensureVisible(inEditor(find.byType(BriefSection)));
          await tester.pumpAndSettle();
        }

        await openEditor(tester, t);
        await scrollToBrief();
        await capture('1-empty');
        await openBrief(tester, t);
        await scrollToBrief();
        await capture('2-empty-open');
        await tester.tap(inEditor(find.text(t('Cancel'))));
        await tester.pumpAndSettle();

        store.editTaskDetails(
          store.selectedDate,
          task.id,
          text: task.text,
          outcome: zh ? '董事会批准方案' : 'The board approves the plan',
          due: '2026-12-24',
          brief: BriefEdit(
            outcome: zh
                ? '董事会能在周五做出决定'
                : 'The board can decide on Friday without a follow-up meeting',
            deliverable: zh ? '十页的汇报幻灯片' : 'A ten-slide deck',
            inputs: [
              BriefInput(text: zh ? '第四季度数字' : 'Q4 numbers', done: true),
              BriefInput(
                text: zh ? '品牌标志文件，以及市场部最新确认过的配色和字体规范' : 'Logo files plus the colour and type rules marketing confirmed last week',
              ),
            ],
            dependsOn: [waiting.id, done.id],
          ),
        );
        await tester.pumpAndSettle();
        await openEditor(tester, t);
        await scrollToBrief();
        await capture('3-inputs');
        await tester.tap(
          inEditor(find.byIcon(Icons.check_box_outline_blank_rounded)),
        );
        await scrollToBrief();
        await capture('4-waiting');
        await tester.ensureVisible(
          inEditor(find.byIcon(Icons.radio_button_unchecked_rounded)).first,
        );
        await capture('4-waiting-chips');
        expectGrid(tester, t);
        await tester.tap(inEditor(find.text(t('Save'))));
        await tester.pumpAndSettle();
        // The assignment flow names the same first missing item.
        unawaited(
          navigator.currentState!.push(
            MaterialPageRoute<void>(
              builder: (_) => AccountScreen(
                account: account,
                assignmentKey: '${store.selectedDate}:${task.id}',
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        await tester.ensureVisible(
          find.widgetWithText(FilledButton, t('Assign in Shiprite')),
        );
        await capture('7-assign-waiting');
        navigator.currentState!.pop();
        await tester.pumpAndSettle();
        store.updateTask(
          store.selectedDate,
          waiting.id,
          status: TaskStatus.done,
        );
        await tester.pumpAndSettle();
        await openEditor(tester, t);
        await scrollToBrief();
        await capture('5-ready');
        // Keyboard open on a new input.
        tester.view.viewInsets = FakeViewPadding(bottom: size.height * .42);
        await tapIn(tester, inEditor(find.text(t('Add input'))));
        tester.testTextInput.enterText(
          zh ? '会议室的投影转接头' : 'A projector adapter for the room',
        );
        await capture('6-keyboard');
        final focused = FocusManager.instance.primaryFocus!.context!;
        final box = focused.findRenderObject()! as RenderBox;
        final bottom = box.localToGlobal(Offset(0, box.size.height)).dy;
        expect(bottom, lessThanOrEqualTo(size.height * .58));
        tester.view.resetViewInsets();
        await tester.pumpWidget(const SizedBox());
        account.dispose();
        store.dispose();
      }
    }
  });
}
