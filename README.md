# RestClient Desktop

A full-featured REST API client desktop application built with Electron, featuring OAuth2.0 support for Keycloak and Microsoft EntraID (ADFS), SQLite storage, and a modern dark-themed UI similar to Postman.

![RestClient Desktop](screenshots/screenshot.png)

## Features

- **HTTP Methods**: GET, POST, PUT, DELETE, PATCH, HEAD, OPTIONS
- **Request Builder**:
  - Query parameters editor (key-value pairs)
  - Headers editor with enable/disable toggles
  - Body editor (JSON, Form Data, URL Encoded, Raw, Binary)
  - Pre-request scripts (JavaScript)
  - Tests (JavaScript)
- **Response Viewer**:
  - JSON syntax highlighting
  - Headers display
  - Cookies display
  - Timeline/timing information
  - Status code with description
- **Collections**: Create, organize, and save requests
- **History**: Auto-saved request history with search
- **OAuth2.0 Authentication**:
  - Keycloak support with PKCE
  - Microsoft EntraID/ADFS support
  - Built-in local OAuth callback server
- **SQLite Database**: Local storage for all data
- **System Tray**: Minimize to system tray

## Architecture

```
restclient-desktop/
├── src/
│   ├── main/           # Electron main process
│   │   ├── main.js     # Application entry point
│   │   ├── database.js # SQLite operations
│   │   ├── logger.js  # Logging (electron-log)
│   │   ├── oauth-server.js # Local OAuth callback server
│   │   └── preload.js # Context bridge for IPC
│   ├── renderer/       # Frontend UI
│   │   ├── index.html # Main window HTML
│   │   ├── styles.css # Dark theme styling
│   │   └── renderer.js # UI logic
│   └── preload/       # Preload scripts for secure IPC
├── dist/              # Build output
├── package.json      # Project configuration
└── SPEC.md           # Detailed specification
```

### Technology Stack

- **Framework**: Electron 28.x
- **Database**: sql.js (SQLite compiled to WebAssembly)
- **OAuth Server**: Express.js (built-in)
- **Logging**: electron-log
- **Build Tool**: electron-builder
- **UI**: Vanilla JavaScript with CSS

### Data Flow

1. **Renderer Process** (Frontend)
   - Handles UI interactions
   - Sends requests via IPC to main process

2. **Main Process** (Backend)
   - Manages database operations (SQLite)
   - Runs OAuth callback server
   - Handles system integration (tray, menus)
   - Communicates with external APIs

3. **IPC Communication**
   - Secure context-isolated communication
   - Preload script exposes limited API to renderer
   - All database and OAuth operations handled in main process

## Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher

For building Windows executables:
- Windows OS with signing certificates (optional)

For building Linux executables:
- Linux OS

## Installation

```bash
# Clone or navigate to the project
cd restclient-desktop

# Install dependencies
npm install

# Rebuild native modules for Electron
npx @electron/rebuild
```

## Running in Development

```bash
# Start the application in development mode
npm run dev

# Or directly with electron
npm start
```

The application will:
1. Initialize the SQLite database
2. Start the OAuth callback server on port 3456
3. Display the main window

## Building Executables

### Windows

```bash
npm run build
```

The executable: `dist/win-unpacked/RestClient Desktop.exe`

### Linux

```bash
npx electron-builder --linux --x64 --dir
```

The executable: `dist/linux-unpacked/restclient-desktop`

### Creating Shortcuts

#### Windows
1. Go to `dist/win-unpacked/`
2. Right-click `RestClient Desktop.exe`
3. Select "Create shortcut"
4. Move shortcut to desktop or Start Menu

#### Linux
```bash
# Create desktop entry
cat > ~/.local/share/applications/restclient.desktop << 'EOF'
[Desktop Entry]
Name=RestClient Desktop
Exec=/path/to/restclient-desktop/dist/linux-unpacked/restclient-desktop
Type=Application
EOF

# Or create a launcher script
echo '#!/bin/bash
exec /path/to/restclient-desktop/dist/linux-unpacked/restclient-desktop "$@"' > restclient.sh
chmod +x restclient.sh
```

### Linux

```bash
# Update package.json for Linux target
# Edit build section to include:
# "linux": { "target": "AppImage" }

# Build for Linux
npm run build
```

## Usage Guide

### Sending a Request

1. Select HTTP method from dropdown
2. Enter URL in the address bar
3. Add query parameters in Params tab (optional)
4. Add headers in Headers tab (optional)
5. Add body in Body tab (optional)
6. Click "Send" or press Enter

### Using OAuth2.0

#### Keycloak Configuration

1. Go to OAuth > Configure Keycloak
2. Enter configuration details:
   - Auth URL: `https://keycloak.example.com/realms/{realm}/protocol/openid-connect/auth`
   - Token URL: `https://keycloak.example.com/realms/{realm}/protocol/openid-connect/token`
   - Client ID: Your client ID
   - Client Secret: Your client secret
   - Realm: Your Keycloak realm
3. Click "Save"

#### EntraID/ADFS Configuration

1. Go to OAuth > Configure EntraID
2. Enter configuration details:
   - Authority: `https://login.microsoftonline.com/{tenant-id}/v2.0`
   - Client ID: Your Azure AD client ID
   - Client Secret: Your client secret
3. Click "Save"

#### Using OAuth in Requests

1. In the Auth tab, select "OAuth 2.0"
2. Choose your OAuth configuration
3. Click "Get New Access Token"
4. The browser will open for authentication
5. After success, the token is automatically applied

### Managing Collections

1. Click the "+" icon in the Collections sidebar
2. Enter a name for the collection
3. Right-click on collection to add requests
4. Save requests to collections using File > Save

### Viewing History

1. Click "History" in the sidebar
2. Search using the search bar
3. Click any entry to reload it
4. Click "Send" to replay the request

## Configuration Files

### Database Location

- **Windows**: `%APPDATA%/restclient-desktop/restclient.db`
- **Linux**: `~/.config/restclient-desktop/restclient.db`
- **macOS**: `~/Library/Application Support/restclient-desktop/restclient.db`

### Logs

- **Windows**: `%APPDATA%/restclient-desktop/logs/`
- **Linux**: `~/.config/restclient-desktop/logs/`
- **macOS**: `~/Library/Logs/restclient-desktop/`

### OAuth Callback Server

Default port: `3456`
Endpoint: `http://127.0.0.1:3456/oauth/callback`

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+N` | New Request |
| `Ctrl+Shift+N` | New Collection |
| `Ctrl+Enter` | Send Request |
| `Ctrl+S` | Save Request |
| `Ctrl+,` | Settings |

## Troubleshooting

### SQLite Module Issues (sql.js)

If you see Node.js version errors:

```bash
npx @electron/rebuild
```

### OAuth Callback Not Working

Ensure port 3456 is available:
```bash
# Check if port is in use
lsof -i :3456  # Linux
netstat -an | findstr 3456  # Windows
```

### Database Locked

Close any other instances of the application and try again.

### SSL Certificate Errors

The application uses system certificate store. On Windows, ensure certificates are properly installed.

## License

MIT

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Acknowledgments

- [Electron](https://electronjs.org/) - Desktop app framework
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) - SQLite binding
- [electron-log](https://github.com/megahertz/electron-log) - Logging
- [electron-builder](https://www.electron.build/) - Build tool