"""Exercise the Windows installer and Git checks only in disposable repositories."""

import shutil
import subprocess
from pathlib import Path


def test_main_hooks(tmp_path):
    scripts = tmp_path / "scripts"
    source = Path(__file__).parent
    shutil.copytree(source / "git-hooks", scripts / "git-hooks")
    installer = shutil.copy(source / "install-main-hooks.ps1", scripts)

    def run(*args, rejection=None):
        result = subprocess.run(args, check=False, cwd=tmp_path, capture_output=True, text=True)
        if rejection:
            assert result.returncode != 0 and rejection in result.stderr, result
        else:
            assert result.returncode == 0, result

    install = ("powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", installer)
    run("git", "init", "-b", "main")
    run(*install)
    run(*install)
    run(
        "git",
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "commit",
        "--allow-empty",
        "-m",
        "Test",
    )
    run("git", "init", "--bare", "-b", "main", "remote.git")
    push = ("git", "push", "--dry-run", "remote.git")
    run(*push, "main")
    run(*push, "main:refs/heads/other", rejection="UniHub: only push")
    # Point HEAD at an unborn name without creating or writing another branch.
    run("git", "symbolic-ref", "HEAD", "refs/heads/other")
    run("git", "hook", "run", "pre-commit", rejection="UniHub: commit only")
    run(*push, "main", rejection="UniHub: only push")
    run("git", "symbolic-ref", "HEAD", "refs/heads/main")
    existing = tmp_path / ".git/hooks/pre-commit"
    existing.write_text("# custom hook\n")
    run(*install, rejection="Preserving existing hook")
    assert existing.read_text() == "# custom hook\n"
