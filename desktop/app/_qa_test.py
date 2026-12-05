import hashlib, io, json, os, sys, tempfile, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import installer

class FakeMod:
    def __init__(self, **kw):
        self.id = kw.get('id', 'm1'); self.title = kw.get('title', 'T')
        self.file_url = kw.get('file_url', 'file://' + kw.get('_zip', ''))
        self.file_name = kw.get('file_name', 'm.zip')
        self.sha256 = kw.get('sha256', '')
        self.status = kw.get('status', 'approved')
        self.contains_executables = kw.get('contains_executables', False)
        self.game = 'Zuma'; self.version = '1'

tmp = tempfile.mkdtemp()
game = os.path.join(tmp, 'game'); os.makedirs(game)
work = os.path.join(tmp, 'work')

_zip_n = [0]
def make_zip(entries):
    _zip_n[0] += 1
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, data in entries.items():
            z.writestr(name, data)
    p = os.path.join(tmp, f'mod{_zip_n[0]}.zip')
    open(p, 'wb').write(buf.getvalue())
    return p, hashlib.sha256(buf.getvalue()).hexdigest()

results = []
def check(name, cond):
    results.append((name, cond))
    print(('PASS' if cond else 'FAIL'), name)

# monkeypatch download to copy local file
import api
def fake_download(mod, dest, progress_cb=None):
    import shutil
    shutil.copyfile(mod.file_url[7:], dest)
installer.api = api
orig = api.download_mod
api.download_mod = fake_download

# 1. hash mismatch -> abort
z, h = make_zip({'a.txt': 'hello'})
bad = FakeMod(_zip=z, sha256='0'*64)
ok, msg = installer.install_mod(bad, game, work)
check('hash mismatch aborts', ok is False)

# 2. clean zip installs
good = FakeMod(_zip=z, sha256=h)
ok, msg = installer.install_mod(good, game, work)
check('clean zip installs', ok is True)
check('file extracted', os.path.exists(os.path.join(game, 'a.txt')))

# 3. zip slip -> dangerous
z2, h2 = make_zip({'../evil.txt': 'x'})
slip = FakeMod(id='m2', _zip=z2, sha256=h2)
ok, msg = installer.install_mod(slip, game, work)
check('zip-slip rejected', ok is False)
check('evil not written', not os.path.exists(os.path.join(tmp, 'evil.txt')) and not os.path.exists(os.path.join(game, '..', 'evil.txt')))

# 4. .bat inside zip -> dangerous_file
z3, h3 = make_zip({'run.bat': 'echo hi'})
bat = FakeMod(id='m3', _zip=z3, sha256=h3)
ok, msg = installer.install_mod(bat, game, work)
check('bat in zip rejected', ok is False)

# 5. .exe without flag -> rejected
z4, h4 = make_zip({'tool.exe': 'MZ'})
exe = FakeMod(id='m4', _zip=z4, sha256=h4)
ok, msg = installer.install_mod(exe, game, work)
check('exe without flag rejected', ok is False)

# 6. .exe WITH containsExecutables -> allowed
exe2 = FakeMod(id='m5', _zip=z4, sha256=h4, contains_executables=True)
ok, msg = installer.install_mod(exe2, game, work)
check('exe with flag installs', ok is True)

# 7. uninstall + restore roundtrip (returns int rc; 0 = ok)
rc = installer.uninstall(game, 'm1')
check('uninstall m1', rc == 0)
check('a.txt removed after uninstall', not os.path.exists(os.path.join(game, 'a.txt')))

# 8. restore backup after reinstall
ok, msg = installer.install_mod(good, game, work)
check('reinstall m1', ok is True)
rc = installer.restore(game, 'm1')
check('restore m1', rc == 0)
check('a.txt restored', os.path.exists(os.path.join(game, 'a.txt')))

api.download_mod = orig
fails = [n for n, c in results if not c]
print('\n%d/%d passed' % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
