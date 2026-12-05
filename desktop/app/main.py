"""OrbSlingers Workshop Launcher — PySide6 GUI (dark theme, id/en)."""
import json
import os
import sys
import tempfile

from PySide6.QtCore import Qt, QThread, Signal
from PySide6.QtGui import QFont, QIcon
from PySide6.QtWidgets import (
    QApplication, QComboBox, QFileDialog, QFormLayout, QGroupBox, QHBoxLayout,
    QLabel, QLineEdit, QListWidget, QListWidgetItem, QMainWindow, QMessageBox,
    QPushButton, QSplitter, QStatusBar, QTableWidget, QTableWidgetItem,
    QTabWidget, QTextEdit, QVBoxLayout, QWidget,
)

import api
import core_bridge
import installer
import i18n

# ---------- theme (matches website: dark + gold/green/blue accents) ----------

QSS = """
QMainWindow, QWidget { background: #0b0e1a; color: #e8eaf6; font-family: 'Segoe UI', sans-serif; }
QTabWidget::pane { border: 1px solid #2a3054; border-radius: 10px; }
QTabBar::tab { background: #151a30; color: #9aa0c3; padding: 8px 18px; border: 1px solid #2a3054; border-bottom: none; border-radius: 8px 8px 0 0; }
QTabBar::tab:selected { background: #1e2440; color: #e8eaf6; border-bottom: 2px solid #35d07f; }
QListWidget, QTableWidget, QTextEdit, QLineEdit { background: #11152a; border: 1px solid #2a3054; border-radius: 8px; padding: 6px; }
QListWidget::item:selected, QTableWidget::item:selected { background: #1e3a5f; }
QPushButton { background: #1e2440; color: #e8eaf6; border: 1px solid #2a3054; border-radius: 8px; padding: 7px 14px; font-weight: 600; }
QPushButton:hover { background: #2a3054; }
QPushButton:disabled { color: #5a6085; }
QPushButton#primary { background: qlineargradient(x1:0,y1:0,x2:1,y2:1, stop:0 #4aa8ff, stop:1 #35d07f); color: #06131f; border: none; }
QPushButton#gold { background: qlineargradient(x1:0,y1:0,x2:1,y2:1, stop:0 #f5c542, stop:1 #e09b1f); color: #241a02; border: none; }
QPushButton#danger { background: rgba(255,93,108,.12); color: #ff5d6c; border: 1px solid rgba(255,93,108,.4); }
QStatusBar { background: #11152a; color: #9aa0c3; }
QLabel.dim { color: #9aa0c3; }
QLabel.accent { color: #f5c542; font-weight: 700; }
QGroupBox { border: 1px solid #2a3054; border-radius: 10px; margin-top: 10px; padding-top: 14px; font-weight: 700; }
QGroupBox::title { subcontrol-origin: margin; left: 10px; padding: 0 6px; }
QComboBox { background: #11152a; border: 1px solid #2a3054; border-radius: 8px; padding: 6px; }
"""

WORK_ROOT = os.path.join(tempfile.gettempdir(), "OrbSlingersLauncher")


# ---------- worker thread for downloads/installs ----------

class InstallWorker(QThread):
    progress = Signal(str)
    finished = Signal(bool, str)

    def __init__(self, mod, game_dir):
        super().__init__()
        self.mod = mod
        self.game_dir = game_dir

    def run(self):
        try:
            ok, msg = installer.install_mod(
                self.mod, self.game_dir, WORK_ROOT,
                progress_cb=lambda s: self.progress.emit(s),
            )
            self.finished.emit(ok, msg)
        except Exception as e:  # noqa: BLE001
            self.finished.emit(False, f"exception:{e}")


# ---------- tabs ----------

class WorkshopTab(QWidget):
    def __init__(self, win):
        super().__init__()
        self.win = win
        lay = QVBoxLayout(self)

        top = QHBoxLayout()
        self.refresh_btn = QPushButton(i18n.tr("btn.refresh"))
        self.refresh_btn.clicked.connect(win.load_mods)
        self.count_lbl = QLabel("—")
        self.count_lbl.setProperty("class", "dim")
        top.addWidget(self.refresh_btn)
        top.addWidget(self.count_lbl)
        top.addStretch(1)
        lay.addLayout(top)

        split = QSplitter(Qt.Horizontal)
        self.list = QListWidget()
        self.list.currentRowChanged.connect(self._show_detail)
        split.addWidget(self.list)

        right = QWidget()
        rl = QVBoxLayout(right)
        self.detail = QTextEdit()
        self.detail.setReadOnly(True)
        self.detail.setPlaceholderText("—")
        rl.addWidget(self.detail, 1)
        self.install_btn = QPushButton(i18n.tr("btn.install"))
        self.install_btn.setObjectName("primary")
        self.install_btn.clicked.connect(win.install_selected)
        rl.addWidget(self.install_btn)
        split.addWidget(right)
        split.setSizes([420, 520])
        lay.addWidget(split, 1)

        self.mods: list = []

    def set_mods(self, mods):
        self.mods = mods
        self.list.clear()
        for m in mods:
            item = QListWidgetItem(f"{m.title}  —  {m.game} v{m.version}")
            item.setData(Qt.UserRole, m.id)
            self.list.addItem(item)
        self.count_lbl.setText(f"{len(mods)} mods")

    def selected_mod(self):
        row = self.list.currentRow()
        return self.mods[row] if 0 <= row < len(self.mods) else None

    def _show_detail(self, row):
        m = self.mods[row] if 0 <= row < len(self.mods) else None
        if not m:
            self.detail.clear(); return
        tags = ", ".join(m.tags)
        text = (
            f"<h3>{m.title}</h3>"
            f"<p><b>Game:</b> {m.game} &nbsp; "
            f"<b>v{m.version}</b> &nbsp; <b>{i18n.tr('lbl.author')}:</b> {m.author_name}<br>"
            f"⬇ {m.downloads} &nbsp; ★ {m.rating_avg:.1f} &nbsp; {tags}</p>"
            f"<p>{(m.description or '').replace(chr(10), '<br>')}</p>"
            f"<p class='dim'>SHA-256: {m.sha256 or '—'}</p>"
            f"<p class='dim'>{i18n.tr('disclaimer')}</p>"
        )
        self.detail.setHtml(text)


class InstalledTab(QWidget):
    def __init__(self, win):
        super().__init__()
        self.win = win
        lay = QVBoxLayout(self)
        top = QHBoxLayout()
        self.refresh_btn = QPushButton(i18n.tr("btn.refresh"))
        self.refresh_btn.clicked.connect(win.load_installed)
        self.uninstall_btn = QPushButton(i18n.tr("btn.uninstall"))
        self.uninstall_btn.setObjectName("danger")
        self.uninstall_btn.clicked.connect(win.uninstall_selected)
        self.restore_btn = QPushButton(i18n.tr("btn.restore"))
        self.restore_btn.clicked.connect(win.restore_selected)
        top.addWidget(self.refresh_btn); top.addWidget(self.uninstall_btn)
        top.addWidget(self.restore_btn); top.addStretch(1)
        lay.addLayout(top)
        self.table = QTableWidget(0, 3)
        self.table.setHorizontalHeaderLabels([i18n.tr("lbl.mod"), i18n.tr("lbl.files"), i18n.tr("lbl.installed")])
        self.table.horizontalHeader().setStretchLastSection(True)
        self.table.setSelectionBehavior(QTableWidget.SelectRows)
        lay.addWidget(self.table, 1)
        self.rows = []

    def set_rows(self, rows):
        self.rows = rows
        self.table.setRowCount(len(rows))
        for i, r in enumerate(rows):
            self.table.setItem(i, 0, QTableWidgetItem(r.get("id", "?")))
            self.table.setItem(i, 1, QTableWidgetItem(str(r.get("files", 0))))
            self.table.setItem(i, 2, QTableWidgetItem(str(r.get("installedAt", ""))[:19]))

    def selected_id(self):
        row = self.table.currentRow()
        return self.rows[row].get("id") if 0 <= row < len(self.rows) else None


class SettingsTab(QWidget):
    def __init__(self, win):
        super().__init__()
        self.win = win
        lay = QVBoxLayout(self)
        form = QFormLayout()

        self.game_edit = QLineEdit()
        browse = QPushButton(i18n.tr("btn.browse"))
        browse.clicked.connect(self._browse)
        detect = QPushButton("🔍")
        detect.setToolTip(i18n.tr("lbl.detected"))
        detect.clicked.connect(self._detect)
        h = QHBoxLayout(); h.addWidget(self.game_edit, 1); h.addWidget(detect); h.addWidget(browse)
        w = QWidget(); w.setLayout(h)
        form.addRow(i18n.tr("lbl.gameDir"), w)

        self.detect_lbl = QLabel("—")
        self.detect_lbl.setProperty("class", "dim")
        form.addRow(i18n.tr("lbl.detected"), self.detect_lbl)

        self.apikey_edit = QLineEdit()
        self.apikey_edit.setEchoMode(QLineEdit.Password)
        form.addRow(i18n.tr("settings.apiKey"), self.apikey_edit)

        self.lang_combo = QComboBox()
        self.lang_combo.addItems(["Bahasa Indonesia", "English"])
        self.lang_combo.currentIndexChanged.connect(self._lang_changed)
        form.addRow(i18n.tr("settings.lang"), self.lang_combo)

        grp = QGroupBox("OrbSlingers Workshop Launcher")
        grp.setLayout(form)
        lay.addWidget(grp)

        save = QPushButton("Simpan" if i18n.get_language() == "id" else "Save")
        save.setObjectName("primary")
        save.clicked.connect(self._save)
        lay.addWidget(save)
        lay.addStretch(1)

        self.saved_lbl = QLabel("")
        self.saved_lbl.setProperty("class", "accent")
        lay.addWidget(self.saved_lbl)

        self._load()

    def _load(self):
        cfg = api.load_config()
        self.game_edit.setText(cfg.get("gameDir", ""))
        self.apikey_edit.setText(cfg.get("apiKey", ""))
        self.lang_combo.setCurrentIndex(0 if cfg.get("language", "id") == "id" else 1)
        self._refresh_detect()

    def _save(self):
        cfg = api.load_config()
        cfg["gameDir"] = self.game_edit.text().strip()
        cfg["apiKey"] = self.apikey_edit.text().strip()
        cfg["language"] = "id" if self.lang_combo.currentIndex() == 0 else "en"
        api.save_config(cfg)
        self.saved_lbl.setText("✓ " + i18n.tr("settings.saved"))

    def _lang_changed(self, idx):
        i18n.set_language("id" if idx == 0 else "en")
        self.win.retranslate()

    def _browse(self):
        d = QFileDialog.getExistingDirectory(self, i18n.tr("btn.browse"))
        if d:
            self.game_edit.setText(d)

    def _detect(self):
        dirs = installer.detect_game_dirs()
        if dirs:
            self.game_edit.setText(dirs[0])
        self._refresh_detect()

    def _refresh_detect(self):
        dirs = installer.detect_game_dirs()
        self.detect_lbl.setText("\n".join(dirs) if dirs else "—")


# ---------- main window ----------

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle(i18n.tr("app.title"))
        self.resize(980, 640)

        self.tabs = QTabWidget()
        self.workshop = WorkshopTab(self)
        self.installed = InstalledTab(self)
        self.settings = SettingsTab(self)
        self.tabs.addTab(self.workshop, i18n.tr("tab.workshop"))
        self.tabs.addTab(self.installed, i18n.tr("tab.installed"))
        self.tabs.addTab(self.settings, i18n.tr("tab.settings"))
        self.setCentralWidget(self.tabs)
        self.setStatusBar(QStatusBar())
        self.status(i18n.tr("status.idle"))
        self.worker = None
        self.load_mods()
        self.load_installed()

    # ----- helpers -----
    def status(self, msg):
        self.statusBar().showMessage(msg)

    def game_dir(self):
        return api.load_config().get("gameDir", "").strip()

    def retranslate(self):
        self.setWindowTitle(i18n.tr("app.title"))
        self.tabs.setTabText(0, i18n.tr("tab.workshop"))
        self.tabs.setTabText(1, i18n.tr("tab.installed"))
        self.tabs.setTabText(2, i18n.tr("tab.settings"))

    # ----- data -----
    def load_mods(self):
        cfg = api.load_config()
        try:
            mods = api.list_mods(cfg.get("apiKey", ""), cfg.get("projectId", "PASTE_PROJECT_ID"))
        except Exception as e:
            self.status(f"{i18n.tr('status.error')}: {e}")
            self.workshop.set_mods([])
            return
        self.workshop.set_mods(mods)
        self.status(f"{i18n.tr('status.idle')} — {len(mods)} mods")

    def load_installed(self):
        gd = self.game_dir()
        if not gd or not os.path.isdir(gd):
            self.installed.set_rows([])
            return
        self.installed.set_rows(installer.list_installed(gd))

    # ----- actions -----
    def install_selected(self):
        mod = self.workshop.selected_mod()
        gd = self.game_dir()
        if not mod:
            return
        if not gd or not os.path.isdir(gd):
            QMessageBox.warning(self, i18n.tr("app.title"), i18n.tr("err.noGameDir"))
            return
        if not core_bridge.available() and installer.core_kind() == "python":
            pass  # python fallback is fine
        if QMessageBox.question(self, i18n.tr("app.title"),
                                f"{i18n.tr('confirm.install')}\n\n{mod.title}") != QMessageBox.Yes:
            return
        self.worker = InstallWorker(mod, gd)
        self.worker.progress.connect(self._on_progress)
        self.worker.finished.connect(self._on_install_done)
        self.workshop.install_btn.setEnabled(False)
        self.worker.start()

    def _on_progress(self, s):
        if s.startswith("downloading:"):
            self.status(f"{i18n.tr('status.downloading')} {s.split(':',1)[1]}%")
        elif s == "downloading":
            self.status(i18n.tr("status.downloading"))
        elif s == "verifying":
            self.status(i18n.tr("status.verifying"))
        elif s == "installing":
            self.status(i18n.tr("status.installing"))

    def _on_install_done(self, ok, msg):
        self.workshop.install_btn.setEnabled(True)
        if ok:
            self.status(i18n.tr("status.done"))
            self.load_installed()
            QMessageBox.information(self, i18n.tr("app.title"), i18n.tr("status.done"))
        else:
            key = {
                "hash_mismatch": "err.hashMismatch",
                "bad_zip": "err.download",
            }.get(msg, "err.install")
            self.status(f"{i18n.tr('status.error')}: {msg}")
            QMessageBox.critical(self, i18n.tr("app.title"), i18n.tr(key))

    def uninstall_selected(self):
        mid = self.installed.selected_id()
        gd = self.game_dir()
        if not mid or not gd:
            return
        if QMessageBox.question(self, i18n.tr("app.title"),
                                i18n.tr("confirm.uninstall")) != QMessageBox.Yes:
            return
        rc = installer.uninstall(gd, mid)
        self.status(i18n.tr("status.done") if rc == 0 else i18n.tr("err.uninstall"))
        self.load_installed()

    def restore_selected(self):
        mid = self.installed.selected_id()
        gd = self.game_dir()
        if not mid or not gd:
            return
        rc = installer.restore(gd, mid)
        self.status(i18n.tr("status.done") if rc == 0 else i18n.tr("err.restore"))


def main():
    app = QApplication(sys.argv)
    app.setStyle("Fusion")
    app.setStyleSheet(QSS)
    app.setApplicationName("OrbSlingers Workshop Launcher")

    cfg = api.load_config()
    i18n.set_language(cfg.get("language", "id"))

    # Ensure work dir exists.
    os.makedirs(WORK_ROOT, exist_ok=True)

    win = MainWindow()
    win.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
