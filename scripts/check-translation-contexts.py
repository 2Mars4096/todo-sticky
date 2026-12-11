"""Verify explicit source-context reviews without certifying pending translations."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TAGS = ['zh-Hans', 'zh-Hant', 'yue', 'ja', 'ko', 'fr', 'de', 'es', 'pt']

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def validate(document, occurrences, catalogs, hashes):
    errors = []
    for key, note in document['contexts'].items():
        if not isinstance(note, dict) or not note.get('meaning'):
            errors.append(f'{key}: missing explicit meaning/review evidence')
            continue
        current = {name: hashes[name] for name in occurrences.get(key, [])}
        if key not in occurrences or not current or note.get('consumers') != current:
            errors.append(f'{key}: source consumers changed; review context again')
        actual = {tag: digest(catalogs[tag].get(key, '')) for tag in TAGS}
        if note.get('translations') != actual:
            errors.append(f'{key}: translation changed; review wording again')
    return errors

SOURCE_GLOBS = ['web/src/**/*.css', 'plugin/src/**/*.css', 'web/src/**/*.ts', 'web/src/**/*.tsx', 'plugin/src/**/*.ts', 'plugin/src/**/*.tsx',
                'phone/lib/**/*.dart', 'src-tauri/src/**/*.rs', 'src-tauri/src/**/*.m',
                'phone/android/app/src/main/**/*.kt', 'phone/android/app/src/main/**/*.xml',
                'phone/ios/Runner/**/*.swift', 'phone/ios/Runner/**/*.strings',
                'backend/signin.html', 'backend/signin.js']

def source_inventory():
    paths = sorted({p for pattern in SOURCE_GLOBS for p in ROOT.glob(pattern)
                    if '__tests__' not in p.parts and p.name not in ('interfaceLabels.ts', 'interface_labels.dart')})
    return {str(p.relative_to(ROOT)):digest(p.read_text()) for p in paths}

def validate_sources(expected, current):
    if expected is None:
        return ['Missing production source inventory; inspect raw text before recording a baseline']
    return [f'{name}: production source changed; inspect new or changed raw/translatable text'
            for name in sorted(set(expected)|set(current)) if expected.get(name)!=current.get(name)]

def unique_object(pairs):
    result={}
    for key,value in pairs:
        if key in result: raise ValueError('Duplicate translation/review key: '+key)
        result[key]=value
    return result

def read_json(path):
    return json.loads(path.read_text(), object_pairs_hook=unique_object)

def main():
    path = ROOT / 'docs/reviews/translation-contexts.json'
    document = read_json(path)
    occurrences = json.loads(subprocess.check_output(['node', str(ROOT/'scripts/audit-interface.cjs'), '--occurrences']))
    catalogs = {tag: read_json(ROOT/f'phone/assets/interface/{tag}.json') for tag in TAGS}
    hashes = {name: digest((ROOT/name).read_text()) for names in occurrences.values() for name in names}
    # Recording is explicit and key-scoped. Never bless every untouched row on refresh.
    if len(sys.argv) == 3 and sys.argv[1] == '--record-reviewed':
        key = sys.argv[2]
        note = document['contexts'][key]
        if isinstance(note, str): note = {'meaning': note}
        if not note.get('meaning') or not occurrences.get(key):
            raise ValueError('A meaning and source consumer are required before recording review')
        note['consumers'] = {name: hashes[name] for name in occurrences[key]}
        note['translations'] = {tag: digest(catalogs[tag][key]) for tag in TAGS}
        document['contexts'][key] = note
        path.write_text(json.dumps(document, ensure_ascii=False, indent=2)+'\n')
        return
    errors = validate(document, occurrences, catalogs, hashes) + validate_sources(document.get('sourceInventory'), source_inventory())
    print(json.dumps({'sourceKeys':len(occurrences), 'explicitContextReviews':len(document['contexts']),
                      'pendingContextReviews':len(set(occurrences)-set(document['contexts'])),
                      'staleReviews':errors, 'evidence':document['reviewKind']}, ensure_ascii=False, indent=2))
    if errors: sys.exit(1)
    if '--require-complete' in sys.argv and set(occurrences)-set(document['contexts']): sys.exit(1)

if __name__ == '__main__': main()
