import 'package:flutter/material.dart';

import '../app.dart';
import '../date_labels.dart';
import '../interface_locale.dart';
import '../models/models.dart';
import '../models/project_match.dart';
import '../state/sticky_store.dart';
import '../widgets/notebook_capture_field.dart';
import '../widgets/notebook_motion.dart';
import '../widgets/store_undo.dart';

class IdeasScreen extends StatefulWidget {
  const IdeasScreen({
    super.key,
    required this.store,
    required this.capture,
    this.goalId,
  });

  final StickyStore store;
  final TextEditingController capture;
  final String? goalId;

  @override
  State<IdeasScreen> createState() => _IdeasScreenState();
}

class _IdeasScreenState extends State<IdeasScreen> {
  final focus = FocusNode();
  // Empty means explicitly unassigned. Null leaves matching automatic.
  String? overrideId;

  @override
  void dispose() {
    focus.dispose();
    super.dispose();
  }

  void save() {
    try {
      final store = widget.store;
      final text = widget.capture.text;
      final goalId =
          widget.goalId ??
          overrideId ??
          captureProject(text, store.goals.targets);
      store.saveIdea(text, goalId);
      NotebookHaptics.commit();
      widget.capture.clear();
      focus.unfocus();
      setState(() => overrideId = null);
    } catch (error) {
      showError(context, error);
    }
  }

  Widget project(
    List<GoalItem> goals,
    String? selected,
    ValueChanged<String> choose,
  ) {
    final value = goals.any((g) => g.id == selected) ? selected : '';
    return DropdownButton<String>(
      isExpanded: true,
      value: value,
      underline: const SizedBox.shrink(),
      onChanged: (id) {
        if (id != null) choose(id);
      },
      items: [
        DropdownMenuItem(
          value: '',
          child: Text(
            tr(context, 'No project'),
            overflow: TextOverflow.ellipsis,
          ),
        ),
        for (final goal in goals)
          DropdownMenuItem(
            value: goal.id,
            child: Text(
              goal.text.split('\n').first,
              overflow: TextOverflow.ellipsis,
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    return Scaffold(
      appBar: AppBar(title: Text(tr(context, 'Ideas'))),
      body: SafeArea(
        child: StoreUndoOverlay(
          store: store,
          child: ListenableBuilder(
            listenable: store,
            builder: (context, _) {
              if (!store.ideasReadable) {
                return Center(
                  child: Text(
                    tr(
                      context,
                      'Ideas need recovery. Existing data has been kept.',
                    ),
                  ),
                );
              }
              final scoped = widget.goalId;
              final ideas = store.ideas
                  .where((idea) => scoped == null || idea.goalId == scoped)
                  .toList();
              final goals = {
                for (final g in store.goals.targets.where(
                  (g) =>
                      !g.done &&
                      RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(g.id),
                ))
                  g.id: g,
              }.values.toList();
              final current = goals.where((g) => g.id == scoped).firstOrNull;
              if (scoped != null && current == null) {
                return Center(
                  child: Text(
                    store.findGoal(scoped) == null
                        ? tr(context, 'This goal was removed.')
                        : tr(
                            context,
                            'Project completed. Reopen it in Projects to edit.',
                          ),
                  ),
                );
              }
              final date = store.selectedDate;
              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 96),
                keyboardDismissBehavior:
                    ScrollViewKeyboardDismissBehavior.onDrag,
                itemCount: ideas.length + 1,
                itemBuilder: (context, index) {
                  if (index == 0) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(tr(context, 'On this device')),
                        if (current != null)
                          Text(current.text.split('\n').first),
                        if (store.saveError != null)
                          ListTile(
                            title: Text(store.saveError!),
                            onTap: store.retrySave,
                            trailing: Text(tr(context, 'Retry')),
                          ),
                        const SizedBox(height: 12),
                        NotebookCaptureField(
                          controller: widget.capture,
                          focusNode: focus,
                          hint: tr(context, 'New idea'),
                          actionLabel: tr(context, 'Save idea'),
                          icon: Icons.add_rounded,
                          autofocus: ideas.isEmpty,
                          onAdd: save,
                        ),
                        if (goals.isNotEmpty && scoped == null)
                          ValueListenableBuilder<TextEditingValue>(
                            valueListenable: widget.capture,
                            builder: (context, value, _) => project(
                              goals,
                              overrideId ??
                                  captureProject(
                                    value.text,
                                    store.goals.targets,
                                  ),
                              (id) => setState(() => overrideId = id),
                            ),
                          ),
                      ],
                    );
                  }
                  final idea = ideas[index - 1];
                  return Column(
                    key: ValueKey(idea.id),
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Divider(),
                      Text(idea.text),
                      if (goals.isNotEmpty)
                        project(
                          goals,
                          idea.goalId,
                          (id) => store.assignIdea(idea, id),
                        ),
                      Row(
                        children: [
                          Expanded(
                            child: Align(
                              alignment: AlignmentDirectional.centerStart,
                              child: TextButton(
                                onPressed: () {
                                  if (!store.promoteIdea(idea, date)) {
                                    showError(
                                      context,
                                      tr(context, 'Added to Dockit'),
                                    );
                                  }
                                },
                                child: Text(
                                  tr(context, 'Add to {0}', [dayLabel(date)]),
                                ),
                              ),
                            ),
                          ),
                          IconButton(
                            tooltip: tr(context, 'Discard idea'),
                            onPressed: () => store.discardIdea(idea),
                            icon: const Icon(Icons.delete_outline),
                          ),
                        ],
                      ),
                    ],
                  );
                },
              );
            },
          ),
        ),
      ),
    );
  }
}
