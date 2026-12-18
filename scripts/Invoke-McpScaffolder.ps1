<#
.SYNOPSIS
Scaffold a zero-dependency JSON-RPC 2.0 stdio MCP server and run live conformance tests.

.DESCRIPTION
Invokes scaffold_mcp_server.py from a JSON spec and runs mcp_conformance_tester.ts against the demo stdio MCP server.

.PARAMETER Spec
Path to the MCP specification JSON file.

.PARAMETER Target
Target runtime: python, node, ts, or all.

.PARAMETER OutDir
Output root directory for scaffolded server files.

.PARAMETER DryRun
Preview generated files and token footprint without writing files.
#>
[CmdletBinding()]
param(
    [string]$Spec = "templates/sample-mcp-spec.json",
    [ValidateSet("python", "node", "ts", "all")]
    [string]$Target = "python",
    [string]$OutDir = "out",
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$Scaffolder = Join-Path $PSScriptRoot "scaffold_mcp_server.py"
$Tester = Join-Path $PSScriptRoot "mcp_conformance_tester.ts"
$DemoServer = Join-Path $PSScriptRoot "demo_stdio_server.js"

$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PythonCmd) {
    $PythonCmd = Get-Command python3 -ErrorAction Stop
}

$PyArgs = @($Scaffolder, "--spec", $Spec, "--target", $Target, "--out", $OutDir)
if ($DryRun) {
    $PyArgs += "--dry-run"
}

Push-Location $RepoRoot
try {
    & $PythonCmd.Source @PyArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Scaffolder failed with exit code $LASTEXITCODE"
    }

    & node $Tester --cmd "node $DemoServer"
    if ($LASTEXITCODE -ne 0) {
        throw "Conformance tester failed with exit code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}
