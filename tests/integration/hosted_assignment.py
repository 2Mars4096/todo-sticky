"""Exercise the Dockit producer and Shiprite HTTP app with temporary synthetic accounts.

Run from the Shiprite checkout as described in docs/plans/33-2-hosted.md.
Only the connector result is simulated. No provider or deployed workspace is used.
"""
import json
from pathlib import Path
import subprocess

from tests.test_assignment_execution import (
    ASSIGNMENTS, authorize, claim, credentials, execute, reports, start, suite,
)
from tests.test_assignment_results import current, observe, return_result, review


DOCKIT = Path(__file__).resolve().parents[2]
CLIENT = """
const load = require('./tests/helpers/load-typescript.cjs')
const client = load('web/src/suiteWorkspace.ts', {'./interfaceLocale': {ui: value => value}},
                    {crypto: require('node:crypto').webcrypto, TextEncoder})
const task = {
  id:'check', text:'Check the count', status:'todo',
  subtasks:[{id:'step', text:'Count the three entries', status:'todo', subtasks:[]}],
  finish:{doneWhen:'The count is reported', brief:{deliverable:'One number'}}
}
client.taskAssignment('reviewer', 'alpha', '2026-12-29', task, 'alice').then(draft => {
  const receipts = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
  const verified = receipts.map(row => client.assignmentReceipt(row, draft.id, 'alpha'))
  console.log(JSON.stringify({draft, verified}))
})
"""


def dockit(receipts):
    result = subprocess.run(
        ['node', '-e', CLIENT], cwd=DOCKIT, input=json.dumps(receipts),
        text=True, capture_output=True, check=True, timeout=30,
    )
    return json.loads(result.stdout)


def test_dockit_to_hosted_assignment_and_back(suite):
    draft = dockit([])['draft']
    assert draft['path'] == ASSIGNMENTS
    path = draft['path'] + '/' + draft['id']
    producer = credentials('reviewer', 'dockit')
    receipts = []

    def read(state):
        response = suite.client.get(path + '/receipt', headers=producer)
        assert response.status_code == 200, response.text
        receipt = response.json()
        assert receipt['state'] == state
        assert set(receipt) == {'id', 'workspaceId', 'state', 'revision'}
        receipts.append(receipt)

    assert suite.client.post(ASSIGNMENTS, json=draft['body']).status_code == 401
    for _ in range(2):
        created = suite.client.post(ASSIGNMENTS, headers=producer, json=draft['body'])
        assert created.status_code == 200, created.text
    read('ready')
    assert suite.client.get(path + '/receipt', headers=credentials('alice', 'dockit')).status_code == 404
    assert suite.client.get(path, headers=producer).status_code == 403
    source = current(suite, draft)
    accepted = start(suite, source)
    suite.restart()
    assert execute(suite, source).json() == accepted
    assert len(reports(suite)) == 1
    job, = claim(suite)['work']
    assert authorize(suite, job).status_code == 200
    assert 'Count the three entries' in job['request']
    assert 'The count is reported' in job['request']
    assert 'One number' in job['request']
    observe(suite, job, status='running', outcome='Counting entries')
    read('working')
    observe(suite, job, outcome='3')
    assert current(suite, source)['result'] == ''
    returned = return_result(suite, source)
    assert returned.status_code == 200 and returned.json()['result'] == '3'
    read('review')
    assert review(suite, source, 'approve', actor='alice').status_code == 403
    assert review(suite, source, 'approve').status_code == 200
    read('approved')
    assert not claim(suite)['work']
    checked = dockit(receipts)
    assert checked['draft'] == draft
    assert [row['label'] for row in checked['verified']] == [
        'Ready to start', 'In progress', 'Awaiting review', 'Approved',
    ]
    assert {row['url'] for row in checked['verified']} == {
        'https://shiprite.pipedreams.work/?workspace=alpha&assignment=' + draft['id'],
    }
