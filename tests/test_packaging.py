"""Tests for the packaging constraints that keep the MCP server importable."""

import pathlib
import re
import tomllib

PYPROJECT = pathlib.Path(__file__).resolve().parent.parent / "pyproject.toml"


def _requirement(name: str) -> str:
    """Return the dependency spec for name from project.dependencies."""
    data = tomllib.loads(PYPROJECT.read_text())
    for dep in data["project"]["dependencies"]:
        dep_name = re.split(r"[<>=!~\[;\s]", dep, maxsplit=1)[0].strip().lower()
        if dep_name == name:
            return dep
    raise AssertionError(f"{name!r} missing from project.dependencies")


def test_mcp_requirement_has_upper_bound():
    """mcp 2.0 dropped mcp.server.fastmcp, so an unbounded pin resolves to a
    release that cannot import, and the server dies during the handshake."""
    spec = _requirement("mcp")
    assert "<" in spec, f"mcp pin {spec!r} is unbounded; mcp>=2 has no FastMCP"


def test_fastmcp_import_resolves():
    """Guard the exact import etch.py performs at module load."""
    from mcp.server.fastmcp import FastMCP

    assert FastMCP is not None
