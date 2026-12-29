import '../interface_locale.dart';

import 'dart:convert';

import 'package:crypto/crypto.dart';

import '../models/models.dart';

final workspaceSlug = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$');

class WorkspaceAssignment {
  final String id, workspace;
  final Map<String, dynamic> body;
  WorkspaceAssignment(this.id, this.workspace, this.body);
  String get path =>
      '/api/connected-apps/workspaces/$workspace/shiprite/assignments';

  static const states = {
    'ready': 'Ready to start',
    'working': 'In progress',
    'review': 'Awaiting review',
    'approved': 'Approved',
  };

  ({String label, int revision, Uri url}) receipt(Map<String, dynamic> value) {
    final state = states[value['state']], revision = value['revision'];
    if (value['id'] != id ||
        value['workspaceId'] != workspace ||
        state == null ||
        revision is! int ||
        revision < 1) {
      throw StateError(
        ui(
          "Shiprite did not confirm this assignment. Check status or retry with the same task and recipient.",
        ),
      );
    }
    return (label: state, revision: revision, url: url);
  }

  Uri get url => Uri.https('shiprite.pipedreams.work', '/', {
    'workspace': workspace,
    'assignment': id,
  });

  // Reconstruct links from the immutable source identity. Edited task text
  // never needs to be serialized or sent when checking a receipt.
  static String identity(
    String uid,
    String workspace,
    String date,
    String taskId,
    String assignee,
  ) {
    final identity = jsonEncode([
      'dockit-v1',
      uid,
      workspace,
      date,
      taskId,
      assignee,
    ]);
    final bytes = sha256.convert(utf8.encode(identity)).bytes.take(16).toList();
    bytes[6] = (bytes[6] & 15) | 128;
    bytes[8] = (bytes[8] & 63) | 128;
    final hex = bytes.map((n) => n.toRadixString(16).padLeft(2, '0')).join();
    return [
      hex.substring(0, 8),
      hex.substring(8, 12),
      hex.substring(12, 16),
      hex.substring(16, 20),
      hex.substring(20),
    ].join('-');
  }

  factory WorkspaceAssignment.fromTask(
    String uid,
    String workspace,
    DatedTask row,
    String assignee,
  ) {
    if (!workspaceSlug.hasMatch(workspace)) {
      throw StateError(ui("Choose a workspace."));
    }
    final lines = [row.task.text.trim()];
    void append(List<Task> steps, String indent) {
      for (final step in steps) {
        lines.add('$indent- ${step.text}');
        append(step.subtasks, '$indent  ');
      }
    }

    append(row.task.subtasks, '');
    final instructions = lines.join('\n');
    if (lines.first.isEmpty ||
        instructions.runes.length > 12000 ||
        assignee.runes.length > 128) {
      throw StateError(
        ui(
          "Use a task of at most 12,000 characters including its steps, and a valid member UID if you specify a recipient.",
        ),
      );
    }
    final id = identity(uid, workspace, row.date, row.task.id, assignee);
    // The brief is an added field; the id and receipt do not depend on it.
    final finish = row.task.finish;
    final brief = {
      ...?finish?.brief?.toJson(),
      if (finish?.doneWhen?.trim().isNotEmpty == true)
        'doneWhen': finish!.doneWhen!.trim(),
    };
    return WorkspaceAssignment(id, workspace, {
      'id': id,
      'source': {
        'app': 'dockit',
        'workspaceId': workspace,
        'date': row.date,
        'taskId': row.task.id,
      },
      'title': String.fromCharCodes(lines.first.runes.take(200)),
      'instructions': instructions,
      'assigneeUid': assignee.isEmpty ? null : assignee,
      if (brief.isNotEmpty) 'brief': brief,
    });
  }
}
