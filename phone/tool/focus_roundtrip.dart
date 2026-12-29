// Run via scripts/check-focus-roundtrip.py with an isolated test directory.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/models/project_overview.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  test(
    'Read web session, preserve measurements and send phone session',
    () async {
      const folder = String.fromEnvironment('ROUNDTRIP_DIR');
      expect(folder, isNotEmpty);
      final store = StickyStore(
        persistence: MemoryPersistence(),
        credentials: MemoryCredentials(),
      );
      await store.initialize();
      final row = SyncRecord.fromJson(
        jsonDecode(File('$folder/desktop.json').readAsStringSync()),
      );
      await store.applySyncRecord(row.key, row.payload);
      final goal = GoalItem(id: 'project1', text: 'Synthetic');
      final overview = projectOverviews([goal], {}, store.focus.missionHistory);
      expect(overview[goal.id]!.focusedMs, 90125);
      final original = store.focus.missionHistory.single;
      store.focus.missionHistory.add(
        MissionRecord.fromJson({
          ...original.toJson(),
          'id': 'phone',
          'completedAt': original.completedAt + 100000,
          'orbitIndex': 2,
          'vehicleCode': 'ST-002',
        }),
      );
      final session = store.syncRecords(focusDetails: true)['focus:phone']!;
      expect(session['goalId'], goal.id);
      expect(session['focusedMs'], 90125);
      File('$folder/phone.json').writeAsStringSync(jsonEncode(session));
    },
  );
}
