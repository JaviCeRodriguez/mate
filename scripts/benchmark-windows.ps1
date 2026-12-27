param([int]$Runs=5)
$ErrorActionPreference='Stop'
if($Runs -lt 1 -or $Runs -gt 20){throw 'Runs must be 1..20'}
$repo=Split-Path -Parent $PSScriptRoot
$exe=Get-Item -LiteralPath (Join-Path $repo 'src-tauri/target/release/mate.exe')
function Descendants([int]$Root){
  $all=[System.Collections.Generic.List[int]]::new();$all.Add($Root)
  for($i=0;$i -lt $all.Count -and $all.Count -lt 200;$i++){
    $parent=$all[$i]
    foreach($p in (Get-CimInstance Win32_Process -Filter "ParentProcessId=$parent" -Property ProcessId)){
      if(!$all.Contains([int]$p.ProcessId)){$all.Add([int]$p.ProcessId)}
    }
  }
  return $all.ToArray()
}
$samples=@()
for($i=0;$i -lt $Runs;$i++){
 $timer=[Diagnostics.Stopwatch]::StartNew()
 $process=Start-Process -FilePath $exe.FullName -WorkingDirectory $repo -WindowStyle Hidden -PassThru
 try{
  do{Start-Sleep -Milliseconds 50;$process.Refresh();if($process.HasExited){throw 'Mate unexpectedly exited'}}while(-not $process.MainWindowTitle -and $timer.Elapsed.TotalSeconds -lt 15)
  if(!$process.MainWindowTitle){throw 'Main-window title did not appear'}
  $ms=$timer.Elapsed.TotalMilliseconds
  Start-Sleep -Seconds 2
  $ids=Descendants $process.Id
  $rss=($ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue } | Measure-Object WorkingSet64 -Sum).Sum
  $samples += [PSCustomObject]@{windowTitleMs=[math]::Round($ms,2); treeWorkingSetMiB=[math]::Round($rss/1MB,2); observedProcesses=$ids.Count}
 }finally{
  $process.Refresh()
  if(!$process.HasExited){$null=$process.CloseMainWindow();Start-Sleep -Milliseconds 250;$process.Refresh();if(!$process.HasExited){Stop-Process -Id $process.Id}}
 }
}
[PSCustomObject]@{samples=$samples;binaryMiB=[math]::Round($exe.Length/1MB,2);note='Fresh process launch after OS caches; title appearance is not first paint. Tree working set may count shared webview pages.'}|ConvertTo-Json -Depth 4
