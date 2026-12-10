Option Explicit

If WScript.Arguments.Count <> 3 Then WScript.Quit 2

Dim shell, command
Set shell = CreateObject("WScript.Shell")
command = Quote(WScript.Arguments(0)) & " -NoProfile -NonInteractive -WindowStyle Hidden -File " & _
    Quote(WScript.Arguments(1)) & " -NodePath " & Quote(WScript.Arguments(2))
WScript.Quit shell.Run(command, 0, True)

Function Quote(value)
    Quote = Chr(34) & value & Chr(34)
End Function
