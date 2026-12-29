"""Exercise both client codecs and the FastAPI sync routes with temporary data."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend/tests'))
from test_api import MemoryStore, TestClient, create_app, verify


def web(script, data=None):
    result = subprocess.run(['node', '-e', """
        const load = require('./tests/helpers/load-typescript.cjs')
        const {syncMission} = load('web/src/focusHistory.ts')
        const {validateRecords} = load('web/src/cloudSync.ts')
        const {projectMinutes} = load('web/src/projectSummary.ts')
        const input = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
    """ + script], input=json.dumps(data), text=True, cwd=ROOT,
        capture_output=False, stdout=subprocess.PIPE, check=True)
    return json.loads(result.stdout)


def check():
    client = TestClient(create_app(MemoryStore(), verify, lambda uid: uid))
    client.headers['Authorization'] = 'Bearer synthetic'
    url = '/v1/sync?schemaVersion=2'
    current = url + '&focusDetails=true'
    assert client.get(current).json()['focusDetails'] is True

    def send(payload, revision=0, details=True):
        reply = client.put('/v1/sync/focus:' + payload['id'], json={
            'schemaVersion': 2, 'expectedRevision': revision, 'deleted': False,
            'mutationId': 'synthetic-mutation-' + payload['id'] + '-' + str(revision),
            'payload': payload, **({'focusDetails': True} if details else {}),
        })
        reply.raise_for_status()

    send(web("""
        console.log(JSON.stringify(syncMission({
          id:'desktop',taskId:'task1',taskText:'Read draft',goalId:'project1',
          focusedMs:90125,durationMinutes:25,completedAt:1798000000000,
          vehicleCode:'SF-01',orbitIndex:1,orbitLabel:'Moon'
        }, true)))
    """))
    # A client predating measurement must neither receive nor erase it.
    old = client.get(url).json()['records'][0]
    assert not {'goalId', 'focusedMs'}.intersection(old['payload'])
    send(old['payload'], old['revision'], False)
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)
        (path / 'desktop.json').write_text(json.dumps(client.get(current).json()['records'][0]))
        subprocess.run(['flutter', 'test', '--no-pub', '--reporter', 'expanded',
                        '--dart-define=ROUNDTRIP_DIR=' + folder, 'tool/focus_roundtrip.dart'],
                       cwd=ROOT / 'phone', check=True)
        send(json.loads((path / 'phone.json').read_text()))
    rows = client.get(current).json()['records']
    assert len(rows) == 2
    assert web("""
        const history = validateRecords(input).map(row => row.payload)
        console.log(JSON.stringify([projectMinutes(history,'project1'), projectMinutes(history,'other')]))
    """, rows) == [3, 0]
    print('PASS web, legacy echo, phone, web. Two sessions, 180250 ms on one project.')


if __name__ == '__main__':
    check()
