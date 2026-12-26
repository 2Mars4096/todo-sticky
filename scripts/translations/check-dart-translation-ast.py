"""Verify the source-bound Dart analyzer inventory without requiring Flutter in web CI.

Regenerate JSON with extract-dart-translations.dart after a phone source change,
then inspect dynamic/raw candidates and update their explicit review separately.
"""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT = ROOT / 'scripts/translations/dart-translation-ast.json'

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def current_sources(root=ROOT):
    return {str(p.relative_to(root)):sha(p) for p in sorted((root/'phone/lib').rglob('*.dart'))
            if p.name != 'interface_labels.dart'}

def validate(document, sources, extractor_hash, keys):
    errors=[]
    if document.get('sources') != sources:
        errors.append('Phone sources changed: regenerate Dart AST inventory and inspect candidates.')
    if document.get('extractorSha256') != extractor_hash:
        errors.append('Dart extractor changed: regenerate and review inventory.')
    ast=document['ast']
    if ast.get('parser') != 'dart-analyzer' or ast.get('argumentIndexes') != {'tr':1} or ast.get('trimmedCallees') != [] or set(ast.get('callees',[])) != {'ui','tr','_report'}:
        errors.append('Unexpected Dart extraction configuration.')
    if set('phone/lib/'+p for p in ast['files']) != set(sources):
        errors.append('Dart inventory omitted or added source files.')
    for category in ['parseErrors','diagnostics','unfollowedLinks']:
        if ast.get(category): errors.append('Unresolved Dart '+category)
    missing=sorted({row['key'] for row in ast['messages']}-set(keys))
    if missing: errors.append('Dart keys missing from canonical catalog: '+repr(missing))
    for category in ['dynamic','raw']:
        rows=ast[category]
        reviews=document['candidateReviews'][category]
        if len(rows)!=len(reviews) or any(review.get('candidate')!=row or not review.get('meaning') for row,review in zip(rows,reviews)):
            errors.append('Review every Dart '+category+' candidate in its source context.')
    return errors

def main():
    document=json.loads(SNAPSHOT.read_text())
    errors=validate(document,current_sources(),sha(ROOT/'scripts/translations/extract-dart-translations.dart'),json.loads((ROOT/'phone/assets/interface/keys.json').read_text()))
    print(json.dumps({'dartFiles':len(document['ast']['files']),'literalKeys':len({r['key'] for r in document['ast']['messages']}),'errors':errors},indent=2))
    return bool(errors)

if __name__=='__main__':sys.exit(main())
