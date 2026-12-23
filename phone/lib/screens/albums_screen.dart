import '../interface_locale.dart';

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app.dart';
import '../date_labels.dart';
import '../services/ai_service.dart';
import '../services/album_history.dart';
import '../state/sticky_store.dart';

class AlbumsScreen extends StatefulWidget {
  final StickyStore store;
  final AiService ai;
  const AlbumsScreen({super.key, required this.store, required this.ai});
  @override
  State<AlbumsScreen> createState() => _AlbumsScreenState();
}

class _AlbumsScreenState extends State<AlbumsScreen> {
  late final history = widget.store.albumHistory;
  late final pages = PageController(initialPage: _startPage());
  late int page = pages.initialPage;
  bool busy = false;
  String? error;

  /// The latest batch for the open day, or the newest of all.
  int _startPage() {
    final batches = history.batches;
    final today = batches.lastIndexWhere(
      (batch) => batch.date == widget.store.selectedDate,
    );
    return today >= 0 ? today : max(0, batches.length - 1);
  }

  @override
  void dispose() {
    pages.dispose();
    super.dispose();
  }

  void _show(int next) {
    if (next < 0 || next >= history.batches.length) return;
    if (MediaQuery.disableAnimationsOf(context)) {
      pages.jumpToPage(next);
    } else {
      pages.animateToPage(
        next,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
      );
    }
  }

  Future<void> generate() async {
    final tasks = widget.store.planningTasks;
    if (tasks.isEmpty) {
      setState(() => error = ui("Add a task before finding albums"));
      return;
    }
    final date = widget.store.selectedDate;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final result = await widget.ai.albums(
        widget.store.preferences,
        tasks,
        excludeAlbums: history.shown,
      );
      // Kept even if the screen closed meanwhile.
      history.add(
        AlbumBatch(
          at: DateTime.now().toUtc().toIso8601String(),
          date: date,
          tasks: [
            for (final entry in tasks)
              if (!entry.task.closed) entry.task.text,
          ],
          albums: result,
        ),
      );
      if (!mounted) return;
      setState(() {});
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _show(history.batches.length - 1);
      });
    } catch (e) {
      if (mounted) setState(() => error = ui(e.toString()));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final batches = history.batches;
    return Scaffold(
      appBar: AppBar(title: Text(tr(context, "Music for this work"))),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 0),
            child: FilledButton.icon(
              onPressed: busy ? null : generate,
              icon: busy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.headphones_outlined),
              label: Text(
                batches.isEmpty
                    ? tr(context, "Suggest albums")
                    : tr(context, "Suggest more"),
              ),
            ),
          ),
          if (error != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 0),
              child: Text(
                error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          if (batches.length > 1)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  IconButton(
                    tooltip: tr(context, "Previous albums"),
                    onPressed: page > 0 ? () => _show(page - 1) : null,
                    icon: const Icon(Icons.chevron_left_rounded),
                  ),
                  Text('${page + 1}/${batches.length}'),
                  IconButton(
                    tooltip: tr(context, "Next albums"),
                    onPressed: page < batches.length - 1
                        ? () => _show(page + 1)
                        : null,
                    icon: const Icon(Icons.chevron_right_rounded),
                  ),
                ],
              ),
            ),
          Expanded(
            child: PageView.builder(
              controller: pages,
              itemCount: batches.length,
              onPageChanged: (next) => setState(() => page = next),
              itemBuilder: (context, index) => _batch(batches[index]),
            ),
          ),
        ],
      ),
    );
  }

  Widget _batch(AlbumBatch batch) => ListView(
    padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
    children: [
      Text(
        [
          timestampLabel(batch.at),
          if (batch.tasks.isNotEmpty)
            batch.tasks.length > 1
                ? '${batch.tasks.first} +${batch.tasks.length - 1}'
                : batch.tasks.first,
        ].join(' · '),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 12, color: mutedInk),
      ),
      for (final album in batch.albums) _album(album),
    ],
  );

  Widget _album(Map<String, dynamic> album) => Padding(
    padding: const EdgeInsets.only(top: 24),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            color: const Color(0xffeadba5),
            borderRadius: BorderRadius.circular(10),
          ),
          child: const Icon(Icons.album_outlined, color: amber),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                album['title'] as String,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                '${album['artist']}${album['year'] == null ? '' : ' · ${album['year']}'}',
                style: const TextStyle(color: mutedInk),
              ),
              const SizedBox(height: 8),
              Text(album['fit'] as String),
              if (album['bestFor'] is String)
                Text(
                  album['bestFor'] as String,
                  style: const TextStyle(fontSize: 12, color: amber),
                ),
              TextButton.icon(
                onPressed: () => Clipboard.setData(
                  ClipboardData(text: '${album['artist']} — ${album['title']}'),
                ),
                icon: const Icon(Icons.copy, size: 16),
                label: Text(tr(context, "Copy to search")),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
