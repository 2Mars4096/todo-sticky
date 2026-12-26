import importlib.util
from pathlib import Path
import unittest
import tempfile
spec = importlib.util.spec_from_file_location('contexts', Path(__file__).resolve().parents[2]/'scripts/translations/check-translation-contexts.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class ContextChecks(unittest.TestCase):
    def setUp(self):
        self.catalogs = {tag: {'Left':'remaining'} for tag in m.TAGS}
        self.note = {'contexts': {'Left': {'meaning':'Timer remaining', 'consumers':{'timer.tsx':'original'}, 'translations':{tag:m.digest('remaining') for tag in m.TAGS}}}}
        self.occ = {'Left':{'timer.tsx':'original'}}
    def test_duplicate_catalog_key(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'catalog.json'
            path.write_text('{"Save":"first","Save":"second"}')
            with self.assertRaisesRegex(ValueError,'Duplicate translation'):
                m.read_json(path)
    def test_current(self): self.assertEqual(m.validate(self.note,self.occ,self.catalogs),[])
    def test_translation_change(self):
        self.catalogs['fr']['Left']='gauche'
        self.assertIn('translation changed',m.validate(self.note,self.occ,self.catalogs)[0])
    def test_new_consumer(self):
        self.occ['Left']['map.tsx']='new'
        self.assertIn('code around this message changed',m.validate(self.note,self.occ,self.catalogs)[0])
    def test_changed_context(self):
        self.occ['Left']['timer.tsx']='changed'
        self.assertIn('code around this message changed',m.validate(self.note,self.occ,self.catalogs)[0])
    def test_fingerprint_follows_the_message_not_the_file(self):
        before='a\nb\n  ui("Left")\nc\nd\nfar away'
        self.assertEqual(m.fingerprint(before,[3]),m.fingerprint('new line\na\nb\nui("Left")\nc\nd\nedited far away',[4]))
        self.assertNotEqual(m.fingerprint(before,[3]),m.fingerprint(before.replace('\nc\n','\ndelete()\n'),[3]))
    def test_removed_key(self):
        self.assertIn('code around this message changed',m.validate(self.note,{},self.catalogs)[0])
    def test_new_unwrapped_source_file(self):
        self.assertTrue(m.validate_sources({'old.tsx':'same'}, {'old.tsx':'same','raw.tsx':'new text'}))
    def test_changed_unwrapped_source_text(self):
        self.assertTrue(m.validate_sources({'raw.tsx':'old text'}, {'raw.tsx':'new text'}))
    def test_missing_source_baseline(self):
        self.assertTrue(m.validate_sources(None, {'raw.tsx':'text'}))
    def test_unreviewed_note(self):
        self.note['contexts']['Left']='timer remaining'
        self.assertIn('missing explicit',m.validate(self.note,self.occ,self.catalogs)[0])

if __name__ == '__main__': unittest.main()
