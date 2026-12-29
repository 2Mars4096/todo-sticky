import 'package:flutter/material.dart';

import '../interface_locale.dart';
import '../services/cloud_sync.dart';

class AssignmentEntry extends InheritedWidget {
  final void Function(String date, String id) open;
  final CloudSyncController account;
  const AssignmentEntry({
    super.key,
    required this.open,
    required this.account,
    required super.child,
  });
  static AssignmentEntry? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AssignmentEntry>();

  String? labelFor(String id) {
    final scope = account.assignmentScope;
    if (scope == null) return null;
    final saved = account.assignmentOf(id);
    return saved?.workspace == scope.workspace ? saved?.label : null;
  }

  /// Resolve on tap. Neither a task move nor an edited title can retarget a link.
  Future<void> followUp(BuildContext context, String id) async {
    final assignment = account.linkedAssignment(id);
    if (assignment == null) return;
    try {
      if (await account.openBrowser(assignment.url)) return;
    } catch (_) {
      // Do not propagate a browser launch failure to the notebook.
    }
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(tr(context, 'Could not open Shiprite.'))),
      );
    }
  }

  @override
  bool updateShouldNotify(AssignmentEntry previous) =>
      previous.account != account || previous.open != open;
}
