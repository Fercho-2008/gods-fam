; GOD'S FAM — añadidos al instalador NSIS de electron-builder.
; Los datos viven en %APPDATA%\GodsFam (separados del programa). Al desinstalar se PREGUNTA si borrarlos
; (por defecto «No»). Durante una actualización (--updated) o una desinstalación silenciosa nunca se pregunta ni se borra.

!macro customUnInstall
  ${ifNot} ${isUpdated}
    IfSilent gf_keep_data
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Quieres borrar también tus datos de GOD'S FAM?$\r$\n$\r$\nSon tus canciones, servicios, Biblias, fondos, ajustes y copias de seguridad (carpeta $APPDATA\GodsFam).$\r$\n$\r$\nSi eliges «No», se conservan y volverán a aparecer si instalas GOD'S FAM otra vez." IDYES gf_delete_data
    Goto gf_keep_data
    gf_delete_data:
      RMDir /r "$APPDATA\GodsFam"
    gf_keep_data:
  ${endIf}
!macroend