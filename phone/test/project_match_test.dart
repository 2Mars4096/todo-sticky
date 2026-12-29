import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/models/project_match.dart';

void main() {
  final fixture = jsonDecode(
    File('test/project_match_cases.json').readAsStringSync(),
  );
  final goals = [
    for (final row in fixture['goals'])
      GoalItem(id: row['id'], text: row['text'], done: row['done'] ?? false),
  ];
  test('Meeting labels match the complete, unique title', () {
    for (final row in fixture['labels']) {
      expect(projectForLabel(row[0], goals), row[1], reason: row[0]);
    }
  });
  test('Quick capture matches the shared web corpus in either order', () {
    for (final row in fixture['captures']) {
      expect(captureProject(row[0], goals), row[1], reason: row[0]);
      expect(captureProject(row[0], goals.reversed), row[1], reason: row[0]);
    }
  });
}
