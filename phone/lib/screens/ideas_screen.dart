import 'package:flutter/material.dart';

import '../app.dart';
import '../date_labels.dart';
import '../interface_locale.dart';
import '../models/models.dart';
import '../state/sticky_store.dart';
import '../widgets/store_undo.dart';

/// Recovery for unsynced rows from the former Ideas list. New entries use Tasks.
class LocalDraftsScreen extends StatelessWidget {
  const LocalDraftsScreen({super.key, required this.store});
  final StickyStore store;

  Widget project(
    BuildContext context,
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
              final ideas = store.ideas;
              final goals = {
                for (final g in store.goals.targets.where(
                  (g) =>
                      !g.done &&
                      RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(g.id),
                ))
                  g.id: g,
              }.values.toList();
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
                        if (store.saveError != null)
                          ListTile(
                            title: Text(store.saveError!),
                            onTap: store.retrySave,
                            trailing: Text(tr(context, 'Retry')),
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
                          context,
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
