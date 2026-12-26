' Runs the daily refresh with no window at all, and hands its exit code back to Task Scheduler.
' Argument 0: full path of node.exe. Argument 1: full path of daily-refresh.mjs.
Dim shell
Set shell = CreateObject("WScript.Shell")
WScript.Quit shell.Run("""" & WScript.Arguments(0) & """ """ & WScript.Arguments(1) & """", 0, True)
