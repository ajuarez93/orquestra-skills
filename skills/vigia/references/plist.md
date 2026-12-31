# Plist del vigía

   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
   <plist version="1.0"><dict>
     <key>Label</key><string>me.orquestra.vigia</string>
     <key>ProgramArguments</key><array>
       <string><ruta></string>
       <string>vigia</string>
     </array>
     <key>EnvironmentVariables</key><dict>
       <key>PATH</key><string><carpeta de node>:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
     </dict>
     <key>RunAtLoad</key><true/>
     <key>KeepAlive</key><true/>
     <key>StandardOutPath</key><string><HOME>/.orquestra/vigia.log</string>
     <key>StandardErrorPath</key><string><HOME>/.orquestra/vigia.log</string>
   </dict></plist>
   ```
