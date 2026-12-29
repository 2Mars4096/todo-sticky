"""Task brief storage (plan 32): `finish.brief` survives the compat adapter and canonical sync."""
import copy
import json
import pytest
from fastapi import HTTPException
from diane.plugins.models import PluginError
from diane.plugins.service import PluginService, editable
from diane.plugins.store import SQLitePluginRepository
from diane.plugins.todo_compat import TodoCompatService
from diane.plugins.todo_sync import CanonicalTodoSync
from diane.plugins.todo_sync_protocol import Mutation

DAY = '2026-12-20'
BRIEF = {'outcome': 'Visitors compare plans alone', 'deliverable': 'Published pricing page',
         'inputs': [{'id': 'i1', 'text': 'Final prices', 'done': True}, {'id': 'i2', 'text': 'Refund copy', 'done': False, 'note': 'kept'}],
         'dependsOn': ['other-task'], 'futureField': {'kept': True}}


@pytest.fixture
def old_host(tmp_path):
    service = PluginService(SQLitePluginRepository(str(tmp_path / 'old.sqlite')))
    service.registry.schemas[('todo', 'task', 1)]['properties'].pop('brief', None)
    return service


@pytest.fixture
def host(tmp_path):
    """A Shiprite host whose task schema accepts `extensions.brief` (the paired host change plan 32 needs)."""
    service = PluginService(SQLitePluginRepository(str(tmp_path / 'brief.sqlite')))
    for key, schema in service.registry.schemas.items():
        if key[:2] == ('todo', 'task'):
            schema['properties']['brief'] = {'type': 'object'}
    return service


def task(identifier='task-one', **extra):
    return {'id': identifier, 'text': 'Ship the pricing page', 'status': 'todo', 'subtasks': [], **extra}


def save(adapter, rows, request='save-1'):
    revision = adapter.extract('alice', {'date': DAY})['dates'][0]['revision']
    return adapter.save_day('alice', {'dateStr': DAY, 'tasks': rows, 'expectedRevision': revision}, request)


def test_an_older_host_reports_no_brief_storage_and_refuses_a_brief_without_saving(old_host):
    adapter, sync = TodoCompatService(old_host), CanonicalTodoSync(old_host)
    assert adapter.get_tasks('alice', DAY)['briefs'] is False
    with pytest.raises(PluginError, match='Update Shiprite'):
        save(adapter, [task(finish={'brief': {'deliverable': 'Page'}})])
    with pytest.raises(HTTPException) as error:
        sync.mutate('alice', 'day:' + DAY, mutation({'date': DAY, 'tasks': [task(finish={'brief': {'deliverable': 'Page'}})]}))
    assert error.value.status_code == 422 and old_host.list_records('alice', 'todo')['items'] == []
    save(adapter, [task(finish={'doneWhen': 'Still saves without a brief'})], 'plain')


def test_compat_round_trips_the_brief_into_the_dispatched_record(host):
    adapter = TodoCompatService(host)
    row = task(finish={'doneWhen': 'Linked from the header', 'brief': copy.deepcopy(BRIEF)})
    assert adapter.get_tasks('alice', DAY)['briefs'] is True
    assert save(adapter, [row])['tasks'] == [row]
    record = host.get_record('alice', 'todo', 'task', 'task-one')
    # Shiprite copies the whole record into the dispatch snapshot, so the brief is an added field there.
    assert record['extensions']['brief'] == BRIEF and record['extensions']['outcome'] == 'Linked from the header'
    edited = copy.deepcopy(row); edited['text'] = 'Ship the new pricing page'; del edited['finish']['brief']
    assert save(adapter, [edited], 'save-2')['tasks'] == [edited]
    assert 'brief' not in host.get_record('alice', 'todo', 'task', 'task-one')['extensions']


def test_compat_rejects_a_malformed_brief_without_changing_the_day(host):
    adapter = TodoCompatService(host)
    before = save(adapter, [task()])
    for brief in ({'inputs': [{'id': 'x', 'text': 'Missing done'}]}, {'dependsOn': 'one'}, {'outcome': 7}, ['not', 'an', 'object']):
        with pytest.raises(PluginError):
            save(adapter, [task(finish={'brief': brief})], 'bad')
    assert adapter.extract('alice', {'date': DAY})['dates'][0]['tasks'] == [task()]


def mutation(payload, revision=0, mid='mutation-brief-0000001'):
    return Mutation(expectedRevision=revision, mutationId=mid, deleted=False, payload=payload, schemaVersion=2)


def test_sync_keeps_the_brief_across_devices_and_plugin_edits(host):
    sync = CanonicalTodoSync(host)
    row = task(finish={'doneWhen': 'Linked from the header', 'brief': copy.deepcopy(BRIEF)})
    sync.mutate('alice', 'day:' + DAY, mutation({'date': DAY, 'tasks': [row]}))
    live = next(r for r in sync.records('alice', schema_version=2)['records'] if r['key'] == 'day:' + DAY)
    assert live['payload']['tasks'][0]['finish']['brief'] == BRIEF
    record = host.list_records('alice', 'todo', record_type='task')['items'][0]
    content = editable(record); content['text'] = 'Edited in the plugin'
    host.put_record('alice', 'todo', 'task', record['record_id'], {'request_id': 'plugin-edit', 'expected_revision': record['revision'], 'record': content})
    live = next(r for r in sync.records('alice', schema_version=2)['records'] if r['key'] == 'day:' + DAY)
    assert live['payload']['tasks'][0]['finish'] == {'doneWhen': 'Linked from the header', 'brief': BRIEF}


def test_sync_rejects_a_malformed_brief(host):
    sync = CanonicalTodoSync(host)
    with pytest.raises(HTTPException) as error:
        sync.mutate('alice', 'day:' + DAY, mutation({'date': DAY, 'tasks': [task(finish={'brief': {'inputs': [{'id': '', 'text': 'x', 'done': False}]}})]}))
    assert error.value.status_code == 422


def test_brief_draft_reuses_the_step_action_with_an_optional_brief_reply(host):
    schemas = []
    def provider(action, payload, schema):
        schemas.append((action, schema, payload['task_request']))
        if not payload['task_request'].get('suggestBrief'):
            return {'subtasks': []}
        return {'finishSuggestion': 'Linked from the header', 'brief': {'outcome': 'Compare plans', 'deliverable': 'Page', 'inputs': ['Prices']}, 'subtasks': []}
    adapter = TodoCompatService(host, provider)
    result = adapter.run('alice', 'ai', {'action': 'breakdown', 'input': {'taskText': 'Ship it', 'existingSubtasks': [], 'suggestFinish': True, 'suggestBrief': True}}, 'draft-1')
    assert result['brief']['deliverable'] == 'Page'
    action, schema, request = schemas[0]
    assert action == 'todo_breakdown' and 'brief' in schema['properties'] and request['suggestBrief'] is True
    adapter.run('alice', 'ai', {'action': 'breakdown', 'input': {'taskText': 'Ship it', 'existingSubtasks': []}}, 'steps-1')
    assert 'brief' not in schemas[1][1]['properties']
    assert host.list_records('alice', 'todo')['items'] == []


class Auth:
    def user(self, authorization):
        if not authorization or not authorization.startswith('Bearer '):
            raise HTTPException(401, 'Sign in')
        return authorization[7:]


def sync_client(service):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from diane.plugins.todo_sync import build_sync_router
    app = FastAPI(); app.include_router(build_sync_router(service, Auth(), object()))
    return TestClient(app)


@pytest.mark.parametrize('stored', [False, True])
def test_sync_routes_report_brief_storage_on_pull_push_and_conflict(tmp_path, stored):
    service = PluginService(SQLitePluginRepository(str(tmp_path / 'route.sqlite')))
    if not stored:
        service.registry.schemas[('todo', 'task', 1)]['properties'].pop('brief', None)
    if stored:
        for key, schema in service.registry.schemas.items():
            if key[:2] == ('todo', 'task'):
                schema['properties']['brief'] = {'type': 'object'}
    alice = {'Authorization': 'Bearer alice'}
    row = task(finish={'doneWhen': 'Live', 'brief': {'deliverable': 'Page', 'inputs': [{'id': 'a', 'text': 'Prices', 'done': False}]}})
    with sync_client(service) as client:
        assert client.get('/v1/health').json()['briefs'] is stored
        assert client.get('/v1/sync?schemaVersion=2', headers=alice).json()['briefs'] is stored
        plain = client.put('/v1/sync/day:' + DAY, headers=alice, json=mutation({'date': DAY, 'tasks': [task()]}).model_dump())
        assert plain.status_code == 200 and plain.json()['briefs'] is stored and plain.json()['revision'] == 1
        conflict = client.put('/v1/sync/day:' + DAY, headers=alice, json=mutation({'date': DAY, 'tasks': [task()]}, mid='mutation-brief-0000002').model_dump())
        assert conflict.status_code == 409 and conflict.json()['briefs'] is stored and 'current' in conflict.json()
        saved = client.put('/v1/sync/day:' + DAY, headers=alice, json=mutation({'date': DAY, 'tasks': [row]}, revision=1, mid='mutation-brief-0000003').model_dump())
        if stored:
            assert saved.status_code == 200 and saved.json()['payload']['tasks'][0]['finish'] == row['finish']
            pulled = client.get('/v1/sync?schemaVersion=2', headers=alice).json()
            assert pulled['records'][0]['payload']['tasks'][0]['finish'] == row['finish']
        else:
            assert saved.status_code == 422 and saved.json()['detail'] == 'Update Shiprite to save task briefs'
            assert client.get('/v1/sync?schemaVersion=2', headers=alice).json()['records'][0]['payload']['tasks'] == [task()]
        # Other unknown finish keys stay refused on either host, as Shiprite's own tests expect.
        odd = client.put('/v1/sync/day:' + DAY, headers=alice, json=mutation({'date': DAY, 'tasks': [task(finish={'secret': 'x'})]}, revision=2 if stored else 1, mid='mutation-brief-0000004').model_dump())
        assert odd.status_code == 422
