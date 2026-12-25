; What the Windows installer looks like. Tauri's own script still does all the installing: this swaps the pages
; it shows for one window (scene.cpp), and fills in the hooks it offers. Written for @tauri-apps/cli 2.13.1;
; after moving to a newer one, look at its pages in target/release/nsis/x64/installer.nsi again (see SwifAsk).
; /S never gets here, and /P skips the questions, so installed copies update as they always have.

!addplugindir "${TAURIDIR}\..\installer"
!define SWIF_EXE "$INSTDIR\${MAINBINARYNAME}.exe"
Var SwifWhy   ; what to say if it stops here
Var SwifNote
Var SwifShortcut ; whether there was one on the desktop before

!define MUI_CUSTOMFUNCTION_GUIINIT SwifOpen
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.SwifOpen
ShowInstDetails nevershow
ShowUninstDetails nevershow

; ---- Installing ----

!macroundef MUI_PAGE_WELCOME
!macro MUI_PAGE_WELCOME
  !insertmacro MUI_PAGE_INIT
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_PRE
  Page custom SwifAsk "" " "

  Function SwifOpen
    swifscene::Open 1
  FunctionEnd

  Function SwifAsk
    Call SkipIfPassive
    StrCpy $SwifNote ""
    swifscene::Running "${SWIF_EXE}"
    Pop $0
    ${If} $0 = 1
      StrCpy $SwifNote "${PRODUCTNAME} is open. It will close and open again."
    ${EndIf}
    swifscene::Ask "Software with friends" "Install" "" "Add it to my desktop" 1 $SwifNote
    Pop $0
    ${If} $0 = 1
      ; Three pages on is the progress page. The two between are Tauri's "Already Installed" and its Start menu folder.
      SendMessage $HWNDPARENT 0x408 3 0
    ${EndIf}
  FunctionEnd
!macroend

!macroundef MUI_PAGE_DIRECTORY
!macro MUI_PAGE_DIRECTORY
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_PRE
!macroend

!macroundef MUI_PAGE_INSTFILES
!macro MUI_PAGE_INSTFILES
  !insertmacro MUI_PAGE_INIT
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW SwifWork
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE SwifDone
  !insertmacro MUI_PAGEDECLARATION_INSTFILES

  Function SwifWork
    StrCpy $SwifWhy "A part it needs from Microsoft didn${U+2019}t download. Check your connection and try again."
    StrCpy $SwifNote "Installing"
    ${If} $UpdateMode = 1
      StrCpy $SwifNote "Updating"
    ${EndIf}
    swifscene::Work "Software with friends" $SwifNote "$SwifNote. This can take a minute."
  FunctionEnd

  Function SwifDone
    IfAbort 0 worked
      swifscene::GivenUp
      Pop $0
      ${If} $0 = 1
        Quit
      ${EndIf}
      swifscene::Say "${PRODUCTNAME} didn${U+2019}t install" $SwifWhy "Close"
      Return
    worked:
    ${If} $PassiveMode = 1
      Return
    ${EndIf}
    swifscene::Ticked
    Pop $0
    ${If} $0 = 1
      Call CreateOrUpdateDesktopShortcut
    ${EndIf}
    swifscene::Fill
    swifscene::LetForward
    Call RunMainBinary
    swifscene::Await "Opening ${PRODUCTNAME}" "${SWIF_EXE}"
    SetAutoClose true
  FunctionEnd
!macroend

!macroundef MUI_PAGE_FINISH
!macro MUI_PAGE_FINISH
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_PRE
!macroend

; ---- Uninstalling ----

!macroundef MUI_UNPAGE_CONFIRM
!macro MUI_UNPAGE_CONFIRM
  !insertmacro MUI_UNPAGE_INIT
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_PRE
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_SHOW
  !insertmacro MUI_UNSET MUI_PAGE_CUSTOMFUNCTION_LEAVE
  UninstPage custom un.SwifAsk "" " "

  Function un.SwifOpen
    swifscene::Open 0
  FunctionEnd

  Function un.SwifAsk
    Call un.SkipIfPassive
    StrCpy $SwifNote ""
    swifscene::Running "${SWIF_EXE}"
    Pop $0
    ${If} $0 = 1
      StrCpy $SwifNote "${PRODUCTNAME} is open. It will close first."
    ${EndIf}
    swifscene::Ask "Uninstall ${PRODUCTNAME}?" "Uninstall" "Cancel" "Forget my sign-in on this PC too" "$DeleteAppDataCheckboxState" $SwifNote
    Pop $0
    swifscene::Ticked
    Pop $DeleteAppDataCheckboxState
  FunctionEnd
!macroend

!macroundef MUI_UNPAGE_INSTFILES
!macro MUI_UNPAGE_INSTFILES
  !insertmacro MUI_UNPAGE_INIT
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW un.SwifWork
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.SwifDone
  !insertmacro MUI_PAGEDECLARATION_INSTFILES

  Function un.SwifWork
    swifscene::Work "Uninstalling ${PRODUCTNAME}" "" ""
  FunctionEnd

  Function un.SwifDone
    IfAbort 0 worked
      swifscene::Say "${PRODUCTNAME} didn${U+2019}t uninstall" $SwifWhy "Close"
      Return
    worked:
    ${If} $PassiveMode <> 1
    ${AndIf} $UpdateMode <> 1
      swifscene::Fill
      !searchreplace SWIF_AT "${HOMEPAGE}" "https://" ""
      swifscene::Say "${PRODUCTNAME} is uninstalled" "Your library is still at ${SWIF_AT}." "Close"
    ${EndIf}
  FunctionEnd
!macroend

; ---- Before it touches any files ----

; Pressing the button was the answer, so swif closes without another question. Tauri's own check comes right after
; this and finds nothing to ask about. Then the one thing that would stop the copying is found here, where it can
; be said in the window instead of a message box.
!macro SwifReady
  ${IfNot} ${Silent}
  ${AndIf} $PassiveMode <> 1
    swifscene::Quit "${SWIF_EXE}"
    swifscene::Running "${SWIF_EXE}"
    Pop $0
    ${If} $0 = 1
      StrCpy $SwifWhy "${PRODUCTNAME} is still open. Close it and try again."
      Abort
    ${EndIf}
    StrCpy $SwifWhy "Windows wouldn${U+2019}t let it change its files. Restart your PC and try again."
    ${If} ${FileExists} "${SWIF_EXE}"
      ClearErrors
      FileOpen $0 "${SWIF_EXE}" a
      ${If} ${Errors}
        Abort
      ${EndIf}
      FileClose $0
    ${EndIf}
  ${EndIf}
!macroend
!macro NSIS_HOOK_PREINSTALL
  StrCpy $SwifShortcut 0
  ${If} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
    StrCpy $SwifShortcut 1
  ${EndIf}
  !insertmacro SwifReady
!macroend
; Tauri puts one on the desktop when nobody was asked (/P and /S). Only the tick does here.
!macro NSIS_HOOK_POSTINSTALL
  ${If} $SwifShortcut = 0
    Delete "$DESKTOP\${PRODUCTNAME}.lnk"
  ${EndIf}
  ; It was called SWIF before, and Windows keeps a file's old capitals until it's renamed.
  Rename "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  Rename "$DESKTOP\${PRODUCTNAME}.lnk" "$DESKTOP\${PRODUCTNAME}.lnk"
  ClearErrors
!macroend
!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro SwifReady
!macroend
